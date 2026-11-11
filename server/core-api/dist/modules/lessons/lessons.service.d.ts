export interface VideoChapterResult {
    id: string;
    lessonId: string;
    title: string;
    startSeconds: number;
    endSeconds: number;
    startTime: number;
    endTime: number;
    order: number;
    allowSkip: boolean;
    isSkippable: boolean;
}
export interface InVideoQuizResult {
    id: string;
    lessonId: string;
    timestampSeconds: number;
    timestampSec: number;
    questionText: string;
    question: string;
    type: string;
    options: string[];
    correctOptionIndex: number;
    explanation?: string | null;
    xpReward: number;
    isMandatory: boolean;
}
export interface LessonStreamResult {
    lessonId: string;
    streamUrl: string;
    savedPositionSeconds: number;
    isCompleted: boolean;
    transcriptUrl?: string | null;
    durationSeconds: number;
    title: string;
    chapters: VideoChapterResult[];
    quizzes: InVideoQuizResult[];
    resolutions?: string[];
}
export declare function getLessonStream(lessonId: string, userId?: string, role?: string): Promise<LessonStreamResult>;
export declare function saveProgressPing(userId: string, lessonId: string, timestampSeconds: number, completed?: boolean): Promise<{
    saved: boolean;
}>;
