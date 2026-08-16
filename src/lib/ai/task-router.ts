import OpenAI from 'openai';
import { db } from '@/lib/db';
import { generateImage } from './generate-image';

export type TaskType =
  | 'agentic_planner'
  | 'lightweight_outline'
  | 'content_expansion'
  | 'seo_audit'
  | 'content_visual_enhancer'
  | 'image_gen';

const DEFAULT_TASK_MODEL_MAP: Record<TaskType, string> = {
  agentic_planner: 'ag/gemini-3.6-flash',
  lightweight_outline: 'ag/deepseek-v4-flash',
  content_expansion: 'ag/gemini-3.1-pro',
  seo_audit: 'ag/gemini-3.6-flash',
  content_visual_enhancer: 'ag/gemini-3.6-flash',
  image_gen: 'ag/gemini-3.1-flash-image',
};

export async function getClientAndModel(task: TaskType) {
  // Fetch routing config from DB
  const routingConfig = await db.modelRoutingConfig.findUnique({
    where: { taskName: task },
  });

  const primaryModel = routingConfig?.primaryModelName || DEFAULT_TASK_MODEL_MAP[task];
  const fallbackModels = routingConfig?.fallbackModels || [];
  const modelCandidates = [primaryModel, ...fallbackModels];

  // Parse config JSON if present (effort, enableThinking, etc.)
  let extraConfig: any = {};
  if (routingConfig?.config) {
    try {
      extraConfig = typeof routingConfig.config === 'string'
        ? JSON.parse(routingConfig.config)
        : routingConfig.config;
    } catch (e) {}
  }

  // Fetch active AI provider from DB
  const providers = await db.aIProvider.findMany({ where: { isActive: true } });
  const activeProvider = providers.find((p) => p.name.toLowerCase().includes('9router')) || providers[0];

  const baseURL = activeProvider?.baseUrl
    ? activeProvider.baseUrl.replace(/\/+$/, '')
    : process.env.NINEROUTER_BASE_URL || 'http://ai-router.jahatedu.ir/v1';

  const apiKey = activeProvider?.apiKey || process.env.NINEROUTER_API_KEY || 'dummy';

  const client = new OpenAI({ baseURL, apiKey });

  return { client, modelCandidates, extraConfig };
}

export async function runBlogTask(task: TaskType, prompt: string, systemPrompt?: string) {
  if (task === 'image_gen') {
    return await generateImage({
      prompt,
      n: 1,
      size: 'auto',
      quality: 'auto',
      background: 'auto',
      imageDetail: 'high',
      outputFormat: 'png',
    });
  }

  const { client, modelCandidates, extraConfig } = await getClientAndModel(task);

  let lastError: any = null;

  for (const model of modelCandidates) {
    try {
      const extraBody: Record<string, any> = {};
      if (extraConfig?.effort) extraBody.reasoning_effort = extraConfig.effort;
      if (extraConfig?.enableThinking !== undefined) extraBody.enable_thinking = extraConfig.enableThinking;

      const completion = await client.chat.completions.create({
        model,
        messages: [
          ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
          { role: 'user', content: prompt },
        ],
        temperature: task === 'agentic_planner' || task === 'seo_audit' ? 0.2 : 0.7,
        ...extraBody,
      });

      return completion.choices[0]?.message?.content;
    } catch (err: any) {
      console.warn(`[runBlogTask] Task '${task}' model '${model}' failed:`, err.message);
      lastError = err;
    }
  }

  throw new Error(`All models failed for task '${task}': ${lastError?.message || 'Unknown error'}`);
}
