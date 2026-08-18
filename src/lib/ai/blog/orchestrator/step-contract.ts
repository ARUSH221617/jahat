import { WorkflowContext } from "./context";

export interface StepResult<TOutput> {
  output: TOutput;
  metrics?: {
    model?: string;
    promptPresetId?: string;
    promptVersion?: number;
    inputTokens?: number;
    outputTokens?: number;
    cost?: number;
  };
}

export interface WorkflowStep<TInput, TOutput> {
  key: string;
  name: string;
  nameFa: string;
  execute(context: WorkflowContext, input: TInput): Promise<StepResult<TOutput>>;
}
