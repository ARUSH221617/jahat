import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { emitWorkflowEvent } from "./events";
import { calculateRunProgress, STEP_ORDER_MAP } from "./weights";

export interface CreateRunOptions {
  type?: "SCHEDULED" | "MANUAL" | "REBUILD" | "REFRESH";
  triggerSource?: string;
  scheduledPostId?: string;
  postId?: string;
  topic?: string;
  title?: string;
  metadata?: Record<string, any>;
}

export class HumanTouchPauseSignal extends Error {
  stepKey: string;
  output: any;

  constructor(stepKey: string, output: any) {
    super(`Workflow paused at step ${stepKey} for Human-Touch review.`);
    this.name = "HumanTouchPauseSignal";
    this.stepKey = stepKey;
    this.output = output;
  }
}

export async function createGenerationRun(options: CreateRunOptions) {
  const run = await db.generationRun.create({
    data: {
      type: options.type || "SCHEDULED",
      triggerSource: options.triggerSource || "cron",
      status: "RUNNING",
      scheduledPostId: options.scheduledPostId,
      postId: options.postId,
      topic: options.topic,
      title: options.title,
      startedAt: new Date(),
      metadata: options.metadata || {},
    },
  });

  await emitWorkflowEvent({
    runId: run.id,
    type: "RUN_STARTED",
    message: `شروع پردازش هوشمند مقاله: ${options.title || options.topic || "بدون عنوان"}`,
    progress: 0,
  });

  return run;
}

export async function startStep(
  runId: string,
  stepKey: string,
  initialMessage?: string,
  input?: any
) {
  const meta = STEP_ORDER_MAP[stepKey] || { order: 99, name: stepKey, nameFa: stepKey };

  // Upsert step record
  const step = await db.generationStep.upsert({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    create: {
      runId,
      key: stepKey,
      name: meta.nameFa,
      order: meta.order,
      status: "RUNNING",
      startedAt: new Date(),
      progressPercent: 0,
      progressMessage: initialMessage || `شروع گام ${meta.nameFa}...`,
    },
    update: {
      status: "RUNNING",
      startedAt: new Date(),
      completedAt: null,
      errorCode: null,
      errorMessage: null,
      progressPercent: 0,
      progressMessage: initialMessage || `شروع گام ${meta.nameFa}...`,
      retryCount: { increment: 0 },
    },
  });

  // Update currentStepKey on run
  const allSteps = await db.generationStep.findMany({ where: { runId } });
  const progressPercent = calculateRunProgress(allSteps);

  await db.generationRun.update({
    where: { id: runId },
    data: {
      currentStepKey: stepKey,
      progressPercent,
    },
  });

  await emitWorkflowEvent({
    runId,
    stepKey,
    type: "STEP_STARTED",
    message: initialMessage || `گام ${meta.nameFa} شروع شد.`,
    progress: progressPercent,
    metadata: input !== undefined ? { input } : undefined,
  });

  return step;
}

export async function updateStepProgress(
  runId: string,
  stepKey: string,
  progress: number,
  message: string
) {
  await db.generationStep.update({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    data: {
      progressPercent: progress,
      progressMessage: message,
    },
  });

  const allSteps = await db.generationStep.findMany({ where: { runId } });
  const totalProgress = calculateRunProgress(allSteps);

  await db.generationRun.update({
    where: { id: runId },
    data: { progressPercent: totalProgress },
  });

  await emitWorkflowEvent({
    runId,
    stepKey,
    type: "STEP_PROGRESS",
    message,
    progress: totalProgress,
  });
}

export async function completeStep(
  runId: string,
  stepKey: string,
  output?: any,
  metrics?: {
    model?: string;
    promptPresetId?: string;
    promptVersion?: number;
    inputTokens?: number;
    outputTokens?: number;
    cost?: number;
  }
) {
  const step = await db.generationStep.update({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    data: {
      status: "SUCCEEDED",
      progressPercent: 100,
      completedAt: new Date(),
      output: output !== undefined ? (output as Prisma.InputJsonValue) : Prisma.DbNull,
      model: metrics?.model,
      promptPresetId: metrics?.promptPresetId,
      promptVersion: metrics?.promptVersion,
      inputTokens: metrics?.inputTokens || 0,
      outputTokens: metrics?.outputTokens || 0,
      cost: metrics?.cost ? new Prisma.Decimal(metrics.cost) : new Prisma.Decimal(0),
    },
  });

  // Accumulate tokens and cost to run
  if (metrics?.inputTokens || metrics?.outputTokens || metrics?.cost) {
    await db.generationRun.update({
      where: { id: runId },
      data: {
        inputTokens: { increment: metrics.inputTokens || 0 },
        outputTokens: { increment: metrics.outputTokens || 0 },
        totalCost: metrics.cost ? { increment: new Prisma.Decimal(metrics.cost) } : undefined,
      },
    });
  }

  const allSteps = await db.generationStep.findMany({ where: { runId } });
  const totalProgress = calculateRunProgress(allSteps);

  await db.generationRun.update({
    where: { id: runId },
    data: { progressPercent: totalProgress },
  });

  const meta = STEP_ORDER_MAP[stepKey] || { nameFa: stepKey };
  await emitWorkflowEvent({
    runId,
    stepKey,
    type: "STEP_COMPLETED",
    message: `گام ${meta.nameFa} با موفقیت به پایان رسید.`,
    progress: totalProgress,
    metadata: {
      tokens: (metrics?.inputTokens || 0) + (metrics?.outputTokens || 0),
      cost: metrics?.cost,
      model: metrics?.model,
    },
  });

  return step;
}

export async function completeStepForReview(
  runId: string,
  stepKey: string,
  output?: any,
  metrics?: {
    model?: string;
    promptPresetId?: string;
    promptVersion?: number;
    inputTokens?: number;
    outputTokens?: number;
    cost?: number;
  }
) {
  const meta = STEP_ORDER_MAP[stepKey] || { nameFa: stepKey };

  const step = await db.generationStep.update({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    data: {
      status: "WAITING_REVIEW",
      progressPercent: 100,
      progressMessage: `خروجی گام ${meta.nameFa} آماده بررسی و تایید مدیر است.`,
      completedAt: new Date(),
      output: output !== undefined ? (output as Prisma.InputJsonValue) : Prisma.DbNull,
      model: metrics?.model,
      promptPresetId: metrics?.promptPresetId,
      promptVersion: metrics?.promptVersion,
      inputTokens: metrics?.inputTokens || 0,
      outputTokens: metrics?.outputTokens || 0,
      cost: metrics?.cost ? new Prisma.Decimal(metrics.cost) : new Prisma.Decimal(0),
    },
  });

  // Accumulate tokens and cost to run
  if (metrics?.inputTokens || metrics?.outputTokens || metrics?.cost) {
    await db.generationRun.update({
      where: { id: runId },
      data: {
        inputTokens: { increment: metrics.inputTokens || 0 },
        outputTokens: { increment: metrics.outputTokens || 0 },
        totalCost: metrics.cost ? { increment: new Prisma.Decimal(metrics.cost) } : undefined,
      },
    });
  }

  const allSteps = await db.generationStep.findMany({ where: { runId } });
  const totalProgress = calculateRunProgress(allSteps);

  await db.generationRun.update({
    where: { id: runId },
    data: {
      status: "WAITING_REVIEW",
      currentStepKey: stepKey,
      progressPercent: totalProgress,
    },
  });

  await emitWorkflowEvent({
    runId,
    stepKey,
    type: "STEP_PROGRESS",
    message: `گام ${meta.nameFa} تکمیل شد و در انتظار بازبینی مدیر (Accept/Deny/Replay) قرار گرفت.`,
    progress: totalProgress,
    metadata: {
      status: "WAITING_REVIEW",
      tokens: (metrics?.inputTokens || 0) + (metrics?.outputTokens || 0),
      cost: metrics?.cost,
      model: metrics?.model,
    },
  });

  return step;
}

export async function acceptStep(
  runId: string,
  stepKey: string,
  modifiedOutput?: any,
  autoApproveRemaining = false
) {
  const meta = STEP_ORDER_MAP[stepKey] || { nameFa: stepKey };

  const updateData: any = {
    status: "SUCCEEDED",
    progressPercent: 100,
    progressMessage: `گام ${meta.nameFa} توسط مدیر تایید شد.`,
    completedAt: new Date(),
  };

  if (modifiedOutput !== undefined) {
    updateData.output = modifiedOutput as Prisma.InputJsonValue;
  }

  const step = await db.generationStep.update({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    data: updateData,
  });

  // Update run status and metadata
  const currentRun = await db.generationRun.findUnique({ where: { id: runId } });
  const metaObj = ((currentRun?.metadata as any) || {}) as Record<string, any>;

  if (autoApproveRemaining) {
    metaObj.humanTouch = false;
    metaObj.autoApprovedRemaining = true;
  }

  // Also if outline was modified in outline step, store in customOutline
  if (stepKey === "outline" && modifiedOutput) {
    metaObj.customOutline = typeof modifiedOutput === "string" ? modifiedOutput : JSON.stringify(modifiedOutput);
  }

  const allSteps = await db.generationStep.findMany({ where: { runId } });
  const totalProgress = calculateRunProgress(allSteps);

  await db.generationRun.update({
    where: { id: runId },
    data: {
      status: "RUNNING",
      metadata: metaObj,
      progressPercent: totalProgress,
    },
  });

  await emitWorkflowEvent({
    runId,
    stepKey,
    type: "STEP_COMPLETED",
    message: `گام ${meta.nameFa} تایید گردید. مرحله بعد آغاز می‌شود...`,
    progress: totalProgress,
    metadata: {
      approved: true,
      autoApproveRemaining,
    },
  });

  return step;
}

export async function failStep(
  runId: string,
  stepKey: string,
  errorCode: string,
  errorMessage: string
) {
  const step = await db.generationStep.update({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    data: {
      status: "FAILED",
      completedAt: new Date(),
      errorCode,
      errorMessage,
    },
  });

  await emitWorkflowEvent({
    runId,
    stepKey,
    type: "STEP_FAILED",
    message: `خطا در گام ${STEP_ORDER_MAP[stepKey]?.nameFa || stepKey}: ${errorMessage}`,
  });

  return step;
}

export async function cancelStep(
  runId: string,
  stepKey: string,
  reason = "توسط مدیر لغو شد"
) {
  const step = await db.generationStep.update({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    data: {
      status: "CANCELLED",
      completedAt: new Date(),
      errorMessage: reason,
    },
  });

  const meta = STEP_ORDER_MAP[stepKey] || { nameFa: stepKey };
  await emitWorkflowEvent({
    runId,
    stepKey,
    type: "STEP_FAILED",
    message: `گام ${meta.nameFa} متوقف شد: ${reason}`,
  });

  return step;
}

export async function resetStepForRerun(runId: string, stepKey: string) {
  const targetStep = await db.generationStep.findUnique({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
  });

  if (!targetStep) {
    throw new Error(`Step ${stepKey} not found in run ${runId}`);
  }

  // Reset this step and any downstream steps with order >= targetStep.order
  await db.generationStep.updateMany({
    where: {
      runId,
      order: { gte: targetStep.order },
    },
    data: {
      status: "PENDING",
      output: Prisma.DbNull,
      errorCode: null,
      errorMessage: null,
      completedAt: null,
      progressPercent: 0,
      progressMessage: "در صف اجرای مجدد...",
    },
  });

  // Increment retry count on the target step
  await db.generationStep.update({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    data: {
      retryCount: { increment: 1 },
    },
  });

  // Set run status to RUNNING
  await db.generationRun.update({
    where: { id: runId },
    data: {
      status: "RUNNING",
      errorCode: null,
      errorMessage: null,
      currentStepKey: stepKey,
    },
  });

  const meta = STEP_ORDER_MAP[stepKey] || { nameFa: stepKey };
  await emitWorkflowEvent({
    runId,
    stepKey,
    type: "STEP_PROGRESS",
    message: `اجرای مجدد گام ${meta.nameFa} آغاز شد...`,
  });

  return targetStep;
}

export async function skipStep(runId: string, stepKey: string, reason?: string) {
  return await db.generationStep.upsert({
    where: {
      runId_key: {
        runId,
        key: stepKey,
      },
    },
    create: {
      runId,
      key: stepKey,
      name: STEP_ORDER_MAP[stepKey]?.nameFa || stepKey,
      order: STEP_ORDER_MAP[stepKey]?.order || 99,
      status: "SKIPPED",
      progressPercent: 100,
      progressMessage: reason || "رد شد (نیازی به اجرا نبود)",
      completedAt: new Date(),
    },
    update: {
      status: "SKIPPED",
      progressPercent: 100,
      progressMessage: reason || "رد شد (نیازی به اجرا نبود)",
      completedAt: new Date(),
    },
  });
}

export async function completeRun(
  runId: string,
  finalStatus: "WAITING_REVIEW" | "SUCCEEDED" = "WAITING_REVIEW",
  extraData?: {
    postActionId?: string;
    postId?: string;
    title?: string;
    conflictReason?: string;
    conflictingTitle?: string;
    suggestedAlternativeTitle?: string;
    requiresTitleApproval?: boolean;
    metadata?: Record<string, any>;
  }
) {
  const metadataUpdate =
    extraData?.conflictReason ||
    extraData?.conflictingTitle ||
    extraData?.suggestedAlternativeTitle ||
    extraData?.requiresTitleApproval !== undefined ||
    extraData?.metadata
      ? {
          ...(extraData.metadata || {}),
          ...(extraData.conflictReason ? { conflictReason: extraData.conflictReason } : {}),
          ...(extraData.conflictingTitle ? { conflictingTitle: extraData.conflictingTitle } : {}),
          ...(extraData.suggestedAlternativeTitle ? { suggestedAlternativeTitle: extraData.suggestedAlternativeTitle } : {}),
          ...(extraData.requiresTitleApproval !== undefined ? { requiresTitleApproval: extraData.requiresTitleApproval } : {}),
        }
      : undefined;

  const run = await db.generationRun.update({
    where: { id: runId },
    data: {
      status: finalStatus,
      progressPercent: 100,
      completedAt: new Date(),
      postActionId: extraData?.postActionId,
      postId: extraData?.postId,
      title: extraData?.title,
      ...(metadataUpdate ? { metadata: metadataUpdate } : {}),
    },
  });

  await emitWorkflowEvent({
    runId,
    type: "RUN_COMPLETED",
    message:
      finalStatus === "WAITING_REVIEW"
        ? "تولید مقاله تکمیل شد و در انتظار بررسی و تایید تحریریه قرار گرفت."
        : "تولید و انتشار مقاله با موفقیت انجام شد.",
    progress: 100,
  });

  return run;
}

export async function failRun(runId: string, error: any) {
  const message = typeof error === "string" ? error : error?.message || "خطای ناشناخته در اجرای فرایند";
  const code = error?.code || "WORKFLOW_FAILED";

  const run = await db.generationRun.update({
    where: { id: runId },
    data: {
      status: "FAILED",
      completedAt: new Date(),
      errorCode: code,
      errorMessage: message,
    },
  });

  await emitWorkflowEvent({
    runId,
    type: "RUN_FAILED",
    message: `فرایند هوشمند با خطا متوقف شد: ${message}`,
  });

  return run;
}

export async function cancelRun(runId: string, reason = "توسط کاربر لغو شد") {
  const run = await db.generationRun.update({
    where: { id: runId },
    data: {
      status: "CANCELLED",
      completedAt: new Date(),
      errorMessage: reason,
    },
  });

  await db.generationStep.updateMany({
    where: { runId, status: { in: ["PENDING", "RUNNING", "RETRYING"] } },
    data: { status: "CANCELLED" },
  });

  await emitWorkflowEvent({
    runId,
    type: "RUN_CANCELLED",
    message: `فرایند لغو شد: ${reason}`,
  });

  return run;
}
