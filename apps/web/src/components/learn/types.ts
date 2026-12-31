import type { CheckpointData } from "./InteractiveCheckpointOverlay";

export interface SerializedTranscriptChunk {
  id: string;
  text: string;
  startSecond: number;
  endSecond?: number | null;
}

export interface SerializedVideoChapter {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
}

export interface CourseTagItem {
  id: string;
  name: string;
  slug: string;
}

export interface SerializedLesson {
  id: string;
  title: string;
  description: string | null;
  duration: number;
  order: number;
  isFreePreview: boolean;
  videoUrl: string | null;
  thumbnailImage: string | null;
  attachmentUrl: string | null;
  completed: boolean;
  progress: number;
  currentTime: number;
  viewsCount?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  transcriptChunks?: SerializedTranscriptChunk[];
  videoChapters?: SerializedVideoChapter[];
  checkpoints?: CheckpointData[];
}

export interface SerializedChapter {
  id: string;
  title: string;
  description: string | null;
  order: number;
  lessons: SerializedLesson[];
}

export interface EnrolledCourseItem {
  id: string;
  title: string;
  slug: string;
  thumbnail: string;
  instructorName: string;
  duration: string;
}

export interface UserPersonalNote {
  id: string;
  lessonId: string;
  timestampSec: number;
  formattedTime: string;
  text: string;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  rating?: number | null;
  likes?: number;
  dislikes?: number;
  userVote?: "LIKE" | "DISLIKE" | null;
  user?: {
    id?: string;
    name?: string | null;
    avatar?: string | null;
    role?: string | null;
  };
  replies?: CommentItem[];
}
