// Authoritative Domain Types for Jahat Monorepo

export type UserRole = "USER" | "WRITER" | "SUPER_WRITER" | "ADMIN" | "AGENT";

export interface UserSummary {
  id: string;
  phoneNumber?: string | null;
  name?: string | null;
  displayName?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedData<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type PaginatedResponse<T> = ApiResponse<PaginatedData<T>>;

// -------------------------------------------------------------
// Course & Lesson Hierarchy
// -------------------------------------------------------------

export type VideoStatus = "PENDING" | "TRANSCODING" | "READY" | "FAILED";

export interface VideoAsset {
  id: string;
  originalFileName: string;
  storagePath: string;
  hlsPlaylistUrl?: string | null;
  durationSeconds: number;
  status: VideoStatus;
  createdAt: string;
}

export interface Lesson {
  id: string;
  chapterId: string;
  title: string;
  orderIndex: number;
  durationSeconds: number;
  videoAssetId?: string | null;
  videoAsset?: VideoAsset | null;
  isFreePreview: boolean;
  transcript?: string | null;
  createdAt?: string;
}

export interface Chapter {
  id: string;
  courseId: string;
  title: string;
  orderIndex: number;
  lessons: Lesson[];
  createdAt?: string;
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  price: number;
  published: boolean;
  gradeLevel: number;
  thumbnailUrl?: string | null;
  chapters?: Chapter[];
  createdAt?: string;
  updatedAt?: string;
}

export type EnrollmentStatus = "ACTIVE" | "EXPIRED" | "CANCELLED";

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  status: EnrollmentStatus;
  enrolledAt: string;
}

export interface LessonProgress {
  id: string;
  userId: string;
  lessonId: string;
  playbackPosition: number;
  isCompleted: boolean;
  completedAt?: string | null;
}

export interface CourseProgress {
  id: string;
  userId: string;
  courseId: string;
  percentage: number;
  lastLessonId?: string | null;
  updatedAt: string;
}

// -------------------------------------------------------------
// Visual Roadmap & Curriculum Graph
// -------------------------------------------------------------

export type NodeType = "VIDEO_LESSON" | "READING" | "QUIZ" | "BOSS_BATTLE" | "FINAL_EXAM";
export type NodeProgressStatus = "LOCKED" | "AVAILABLE" | "COMPLETED" | "MASTERED";

export interface RoadmapNode {
  id: string;
  courseId: string;
  lessonId?: string | null;
  title: string;
  type: NodeType;
  posX: number;
  posY: number;
  status?: NodeProgressStatus;
}

export interface RoadmapEdge {
  id: string;
  courseId: string;
  sourceNodeId: string;
  targetNodeId: string;
}

export interface RoadmapGraph {
  nodes: RoadmapNode[];
  edges: RoadmapEdge[];
}

export interface RoadmapProgress {
  id: string;
  userId: string;
  nodeId: string;
  status: NodeProgressStatus;
  stars: number;
}

// -------------------------------------------------------------
// Gamification & Pet Mascot
// -------------------------------------------------------------

export interface PetState {
  id: string;
  userId: string;
  name: string;
  level: number;
  currentXp: number;
  xpToNextLevel?: number;
  gems: number;
  streakDays: number;
  unlockedSkills?: string[];
  lastActiveDate?: string | null;
}

export interface BossBattleResult {
  bossDefeated: boolean;
  damageDealt: number;
  earnedXp: number;
  earnedGems: number;
  petLeveledUp: boolean;
  newPetLevel: number;
}

// -------------------------------------------------------------
// Exams, Questions & Grading
// -------------------------------------------------------------

export type QuestionType = "MULTIPLE_CHOICE" | "NUMERIC" | "HANDWRITTEN_SCAN";
export type SubmissionStatus = "PENDING_REVIEW" | "GRADED";

export interface Question {
  id: string;
  examId: string;
  type: QuestionType;
  prompt: string;
  options?: string[] | Record<string, string> | null;
  answerKey?: string | null;
  points: number;
}

export interface Exam {
  id: string;
  title: string;
  durationMinutes: number;
  passingScore: number;
  questions?: Question[];
}

export interface ExamSubmission {
  id: string;
  userId: string;
  examId: string;
  score?: number | null;
  status: SubmissionStatus;
  answers: unknown;
  feedback?: string | null;
  submittedAt: string;
}

// -------------------------------------------------------------
// Interactive Video & Study Stage
// -------------------------------------------------------------

export interface LessonNote {
  id: string;
  userId: string;
  courseId: string;
  lessonId: string;
  timestampSec: number;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLessonNoteInput {
  courseId: string;
  lessonId: string;
  timestampSec: number;
  content: string;
}

export interface InteractiveCheckpoint {
  id: string;
  lessonId: string;
  timestampSec: number;
  title: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  isRequired: boolean;
}

// -------------------------------------------------------------
// Certificates & Verification
// -------------------------------------------------------------

export interface Certificate {
  id: string;
  userId: string;
  courseId: string;
  certificateNo: string;
  verificationHash: string;
  recipientName: string;
  courseTitle: string;
  issueDate: string;
}

// -------------------------------------------------------------
// Orders, Coupons & Commerce
// -------------------------------------------------------------

export type OrderStatus = "PENDING" | "SUCCESS" | "PAID" | "FAILED" | "EXPIRED";

export interface OrderItem {
  id: string;
  orderId?: string;
  productId: string;
  productTitle?: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  userId: string;
  authority?: string | null;
  totalPrice: number;
  discountAmount: number;
  priceAfterDiscount: number;
  currency: "IRT" | "IRR" | string;
  couponCode?: string | null;
  status: OrderStatus;
  items?: OrderItem[];
  createdAt: string;
  updatedAt?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercent?: number | null;
  discountAmount?: number | null;
  maxUses?: number | null;
  uses: number;
  expiresAt?: string | null;
  isActive: boolean;
  createdAt?: string;
}

// -------------------------------------------------------------
// Content Governance & Media Actions
// -------------------------------------------------------------

export type PostStatus = "DRAFT" | "PENDING_REVIEW" | "PUBLISHED";
export type ActionType = "CREATE" | "EDIT" | "DELETE" | "PUBLISH";
export type MediaActionType = "DELETE" | "RENAME" | "MOVE";
export type ActionStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface PostAction {
  id: string;
  postId: string;
  type: ActionType;
  status: ActionStatus;
  requestedBy: string;
  reviewedBy?: string | null;
  reviewNote?: string | null;
  createdAt: string;
}

export interface MediaAction {
  id: string;
  type: MediaActionType;
  fileKey: string;
  status: ActionStatus;
  requestedBy: string;
  reviewedBy?: string | null;
  createdAt: string;
}

// -------------------------------------------------------------
// Backup, DR & Custom Advanced Check System
// -------------------------------------------------------------
export * from './backups.js';


