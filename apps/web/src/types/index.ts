// Define the types for our data models

/**
 * Represents a Course in the platform.
 */
export interface Course {
  /** Unique identifier for the course. */
  id: string;
  /** Title of the course. */
  title: string;
  /** Description of the course content. */
  description: string;
  /** Category of the course (e.g., Development, Design). */
  category: string;
  /** Duration of the course. */
  duration: string;
  /** Grade of the course. */
  grade?: string | null;
  /** Name of the instructor. */
  instructor: string;
  /** URL to the course thumbnail image. */
  thumbnail?: string;
  /** Price of the course in IRR. */
  price?: number;
  /** Display currency. */
  currency?: string;
  /** Foreign key to Product. */
  productId?: string;
  /** ISO timestamp of creation. */
  createdAt: string;
  /** ISO timestamp of last update. */
  updatedAt: string;
}

/**
 * Represents a User in the system.
 */
export interface User {
  /** Unique identifier for the user. */
  id: string;
  /** Mobile number of the user. */
  mobile?: string;
  /** Email address of the user. */
  email?: string;
  /** Full name of the user. */
  name?: string;
  /** Role of the user. */
  role: string;
  /** ISO timestamp of creation. */
  createdAt: string;
  /** ISO timestamp of last update. */
  updatedAt: string;
}

/**
 * Represents a Contact message from a user.
 */
export interface Contact {
  /** Unique identifier for the message. */
  id: string;
  /** Name of the sender. */
  name: string;
  /** Email of the sender. */
  email?: string | null;
  /** Phone of the sender. */
  phone?: string;
  /** Subject of the message. */
  subject: string;
  /** Content of the message. */
  message: string;
  /** ISO timestamp of creation. */
  createdAt: string;
  /** ISO timestamp of last update. */
  updatedAt: string;
}

/**
 * Represents a Testimonial from a user.
 */
export interface Testimonial {
  /** Unique identifier for the testimonial. */
  id: string;
  /** Name of the person giving the testimonial. */
  name: string;
  /** Role or title of the person. */
  role: string;
  /** The content/body of the testimonial. */
  content: string;
  /** URL to the person's avatar image. */
  avatar?: string;
  /** Status for moderation. */
  status?: "PENDING" | "APPROVED" | "REJECTED";
  /** Whether to show this item on the landing page as a student testimonial. */
  showOnLanding?: boolean;
  /** Origin entity type. */
  type?: string;
  /** Origin entity ID / course ID. */
  connectId?: string;
  /** Rating score. */
  rating?: number | null;
  /** User details if linked to comment */
  user?: {
    id?: string;
    name?: string | null;
    avatar?: string | null;
    role?: string | null;
    mobile?: string | null;
  };
  /** ISO timestamp of creation. */
  createdAt: string;
  /** ISO timestamp of last update. */
  updatedAt: string;
}

/**
 * Represents a shared content category for courses, books, podcasts, and products.
 */
export interface ContentCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
}

/**
 * Represents a ProductTag.
 */
export interface ProductTag {
  id: string;
  name: string;
  slug: string;
}


/**
 * Represents a generic Product.
 */
export interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  thumbnail: string;
  type: "COURSE" | "BOOK" | "PODCAST" | "BUNDLE";
  popularity: number;
  createdAt: string;
  updatedAt: string;
  categories?: ContentCategory[];
  tags?: ProductTag[];
}

/**
 * Represents a Book subtype.
 */
export interface Book {
  id: string;
  author?: string | null;
  pages?: number | null;
  productId: string;
  product?: Product;
}

/**
 * Represents a Podcast subtype.
 */
export interface Podcast {
  id: string;
  host?: string | null;
  episodes?: number | null;
  productId: string;
  product?: Product;
}
