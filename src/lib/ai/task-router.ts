import OpenAI from 'openai';

export const nineRouter = new OpenAI({
  baseURL: process.env.NINEROUTER_BASE_URL || 'https://9router.ai/v1',
  apiKey: process.env.NINEROUTER_API_KEY || 'dummy',
});

export type TaskType =
  | 'agentic_planner'
  | 'lightweight_outline'
  | 'content_expansion'
  | 'seo_audit'
  | 'image_gen';

const TASK_MODEL_MAP: Record<TaskType, string> = {
  agentic_planner: '9router/gemini-3.6-flash',
  lightweight_outline: '9router/deepseek-v4-flash',
  content_expansion: '9router/gemini-3.1-pro',
  seo_audit: '9router/gemini-3.6-flash',
  image_gen: '9router/gemini-3.1-flash-image',
};

export async function runBlogTask(task: TaskType, prompt: string, systemPrompt?: string) {
  const selectedModel = TASK_MODEL_MAP[task];

  if (task === 'image_gen') {
    const imageResponse = await nineRouter.images.generate({
      model: selectedModel,
      prompt: prompt,
      n: 1,
      size: '1024x1024',
    });
    return imageResponse.data[0].url;
  }

  const completion = await nineRouter.chat.completions.create({
    model: selectedModel,
    messages: [
      ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
      { role: 'user', content: prompt }
    ],
    temperature: task === 'agentic_planner' || task === 'seo_audit' ? 0.2 : 0.7,
  });

  return completion.choices[0].message?.content;
}
