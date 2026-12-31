import { z } from 'zod';

// User Schema
export const userSchema = z.object({
  name: z.string().optional(),
  mobile: z.string().min(1, 'Mobile is required'),
  role: z.string().default('USER'),
});

export const userUpdateSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  mobile: z.string().min(1, 'Mobile is required').optional(),
  role: z.string().optional(),
});

export const loginSchema = z.object({
  mobile: z.string().min(1, 'Mobile is required'),
  otp: z.string().min(6, 'OTP is required'),
});

// Course Schema
export const courseSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  categoryId: z.string().min(1, "Category is required"),
  duration: z.string().min(1, "Duration is required"),
  gradeId: z.string().optional().nullable().or(z.literal("")),
  thumbnail: z.string().optional().or(z.literal("")),
  price: z.coerce.number().min(0).default(0),
  discountPercent: z.coerce.number().min(0).max(100).optional().nullable(),
  discountPrice: z.coerce.number().min(0).optional().nullable(),
  instructorId: z.string().min(1, "Instructor is required").optional().nullable().or(z.literal("")),
  targetAudience: z.string().optional().nullable(),
  features: z.any().optional(),
  videoUrl: z.string().optional().nullable(),
  gallery: z.any().optional(),
  selectedComments: z.any().optional(),
  ratingMode: z.string().optional().default("approved_comments"),
  manualRating: z.coerce.number().optional().default(5.0),
  tags: z.array(z.union([z.string(), z.object({ id: z.string() })])).optional(),
  chapters: z.array(z.object({
    id: z.string().optional(),
    title: z.string().min(1, "Chapter title is required"),
    description: z.string().optional().nullable(),
    order: z.coerce.number().default(0),
    lessons: z.array(z.object({
      id: z.string().optional(),
      title: z.string().min(1, "Lesson title is required"),
      description: z.string().optional().nullable(),
      thumbnailImage: z.string().optional().nullable(),
      videoUrl: z.string().optional().nullable(),
      duration: z.coerce.number().default(0),
      order: z.coerce.number().default(0),
    })).default([]),
  })).optional(),
});

export const courseUpdateSchema = courseSchema.partial().extend({
  id: z.string(),
});

// Product Schema
export const productSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  price: z.coerce.number().min(0).default(0),
  thumbnail: z.string().optional().or(z.literal("")),
  type: z.enum(["COURSE", "BOOK", "PODCAST", "BUNDLE"]).default("BOOK"),
  categoryIds: z.array(z.string()).default([]),
  tags: z.string().optional(),
  // Subtype specific fields
  courseId: z.string().optional().nullable(),
  author: z.string().optional().nullable(),
  pages: z.coerce.number().optional().nullable(),
  host: z.string().optional().nullable(),
  episodes: z.coerce.number().optional().nullable(),
  // Bundle items
  courseIds: z.array(z.string()).optional(),
  bookIds: z.array(z.string()).optional(),
  podcastIds: z.array(z.string()).optional(),
});

export const productUpdateSchema = productSchema.partial().extend({
  id: z.string().optional(),
});

// Certificate Schema
export const certificateSchema = z.object({
  userId: z.string().min(1),
  courseId: z.string().min(1),
  status: z.string().default('valid'),
});

export const certificateUpdateSchema = z.object({
  id: z.string(),
  status: z.string().optional(),
});

// Testimonial Schema
export const testimonialSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  content: z.string().min(1),
  avatar: z.string().optional().or(z.literal("")), // Relaxed url() validation
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  showOnLanding: z.boolean().optional(),
});

export const testimonialUpdateSchema = testimonialSchema.partial().extend({
  id: z.string(),
});

export const commentSchema = z.object({
  content: z.string().min(1, "Content is required"),
  userId: z.string().optional(),
  type: z.string().default("course"),
  connectId: z.string().min(1, "ConnectId is required"),
  parentId: z.string().optional().nullable(),
  rating: z.coerce.number().min(1).max(5).optional().nullable(),
  status: z.string().default("PENDING"),
  showOnLanding: z.boolean().optional(),
});

export const commentUpdateSchema = z.object({
  id: z.string(),
  status: z.string().optional(),
  content: z.string().optional(),
  showOnLanding: z.boolean().optional(),
});


/**
 * Normalizes a user role string to uppercase for the database.
 */
export function normalizeUserRole(role: string): string {
  return role.toUpperCase();
}

// Contact Schema
export const contactSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  message: z.string().min(1),
  subject: z.string().optional(),
});

// Book Schema
export const bookSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  categoryId: z.string().min(1, "Category is required"),
  author: z.string().optional().or(z.literal("")),
  pages: z.coerce.number().min(0).default(0),
  pdfUrl: z.string().optional().or(z.literal("")),
  thumbnail: z.string().optional().or(z.literal("")),
  price: z.coerce.number().min(0).default(0),
});

export const bookUpdateSchema = bookSchema.partial().extend({
  id: z.string(),
});

// Podcast Schema
export const podcastSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: z.string().optional().or(z.literal("")),
  description: z.string().min(1, "Description is required"),
  categoryId: z.string().min(1, "Category is required"),
  host: z.string().optional().or(z.literal("")),
  episodes: z.coerce.number().min(0).default(0),
  audioUrl: z.string().optional().or(z.literal("")),
  thumbnail: z.string().optional().or(z.literal("")),
  price: z.coerce.number().min(0).default(0),
});

export const podcastUpdateSchema = podcastSchema.partial().extend({
  id: z.string(),
});
