export interface StreamChatOptions {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  courseId?: string;
  lessonId?: string;
  onChunk?: (chunk: string) => void;
  signal?: AbortSignal;
}

export interface GenerateQuizOptions {
  topic?: string;
  courseId?: string;
  lessonId?: string;
  numQuestions?: number;
  difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
}

export interface QuizQuestion {
  id: string;
  text: string;
  options: Array<{ id: string; text: string }>;
  correctOptionId: string;
  explanation: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
}

export interface QuizResponse {
  title: string;
  description: string;
  questions: QuizQuestion[];
}

export interface AnalyzeExamOptions {
  examId: string;
  locale?: 'fa-IR';
  studentAnswers: Array<{
    questionId: string;
    questionText: string;
    topic?: string;
    selectedOptionId: string;
    correctOptionId: string;
    isCorrect: boolean;
  }>;
  examDetails?: {
    title: string;
    courseTitle?: string;
    passingScore?: number;
  };
}

export interface ExamAnalysisResponse {
  overallScore: number;
  grade: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  topicBreakdown: Array<{
    topic: string;
    correctCount: number;
    totalCount: number;
    masteryPercentage: number;
  }>;
  recommendedStudyTopics: Array<{
    topic: string;
    reason: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
    suggestedReviewActions: string;
  }>;
}

export class AIClient {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || process.env.NEXT_PUBLIC_AI_SERVICE_URL || 'http://localhost:3002';
  }

  /**
   * Stream response from AI Tutor
   */
  public async *streamChat(options: StreamChatOptions): AsyncGenerator<string, void, unknown> {
    const response = await fetch(`${this.baseUrl}/ai/v1/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: options.messages,
        courseId: options.courseId,
        lessonId: options.lessonId,
      }),
      signal: options.signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI Chat Stream failed (${response.status}): ${errorText}`);
    }

    if (!response.body) {
      throw new Error('Response body is null');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (options.onChunk) {
          options.onChunk(chunk);
        }
        yield chunk;
      }
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * Generate structured quiz
   */
  public async generateQuiz(options: GenerateQuizOptions): Promise<QuizResponse> {
    const response = await fetch(`${this.baseUrl}/ai/v1/quiz/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(options),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI Quiz Generation failed (${response.status}): ${errorText}`);
    }

    const result = await response.json();
    return result.data as QuizResponse;
  }

  /**
   * Diagnostic exam analysis
   */
  public async analyzeExam(options: AnalyzeExamOptions, signal?: AbortSignal): Promise<ExamAnalysisResponse> {
    const response = await fetch(`${this.baseUrl.replace(/\/+$/, '')}/ai/v1/exam/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(options),
      signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI Exam Analysis failed (${response.status}): ${errorText}`);
    }

    const result = await response.json();
    return result.data as ExamAnalysisResponse;
  }

  /**
   * Check AI service readiness and circuits
   */
  public async checkHealth(): Promise<{ status: string; circuits?: any[] }> {
    const response = await fetch(`${this.baseUrl}/ai/v1/health/ready`);
    return await response.json();
  }
}

export const aiClient = new AIClient();
