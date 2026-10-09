export interface LessonStreamResult {
    lessonId: string;
    streamUrl: string;
    savedPositionSeconds: number;
    isCompleted: boolean;
    transcriptUrl?: string | null;
    durationSeconds: number;
    title: string;
}
export declare function getLessonStream(lessonId: string, userId?: string): Promise<LessonStreamResult>;
export declare function saveProgressPing(userId: string, lessonId: string, timestampSeconds: number, completed?: boolean): Promise<{
    saved: boolean;
}>;
