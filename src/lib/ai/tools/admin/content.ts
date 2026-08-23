import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tool } from "ai";
import { generateImage } from "@/lib/ai/generate-image";

const checkAdmin = async () => {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "admin") {
    throw new Error("Unauthorized: Admin access required");
  }
  return session as typeof session & { user: NonNullable<(typeof session)["user"]> & { id: string } };
};

// Post (Blog)
export const createPost = tool({
  description: "Create a new blog post. Requires admin privileges.",
  inputSchema: z.object({
    title: z.string(),
    slug: z.string(),
    content: z.string(),
    excerpt: z.string().optional(),
    featuredImagePrompt: z.string().optional(),
    featuredImageUrl: z.string().optional(),
    status: z.enum(["DRAFT", "PREVIEW", "PUBLISHED"]).default("DRAFT"),
  }),
  execute: async ({ title, slug, content, excerpt, featuredImagePrompt, featuredImageUrl, status }) => {
    const session = await checkAdmin();

    let featuredImage = featuredImageUrl || null;
    if (!featuredImage && featuredImagePrompt) {
        try {
            featuredImage = await generateImage(featuredImagePrompt);
        } catch (e) {
            console.error("Failed to generate featured image", e);
        }
    }

    const isPublished = status === "PUBLISHED";

    try {
        const post = await db.post.create({
            data: {
                title,
                slug,
                content,
                excerpt,
                featuredImage,
                status,
                authorId: session.user.id,
                publishedAt: isPublished ? new Date() : null,
            }
        });
        return { success: true, post };
    } catch (e: any) {
        return { error: `Failed to create post: ${e.message}` };
    }
  }
});

export const updatePost = tool({
    description: "Update a blog post. Requires admin privileges.",
    inputSchema: z.object({
      id: z.string(),
      title: z.string().optional(),
      content: z.string().optional(),
      excerpt: z.string().optional(),
      status: z.enum(["DRAFT", "PREVIEW", "PUBLISHED"]).optional(),
      featuredImagePrompt: z.string().optional(),
      featuredImageUrl: z.string().optional(),
    }),
    execute: async ({ id, title, content, excerpt, status, featuredImagePrompt, featuredImageUrl }) => {
      await checkAdmin();
      const data: any = {};
      if (title) data.title = title;
      if (content) data.content = content;
      if (excerpt) data.excerpt = excerpt;
      if (status !== undefined) {
          data.status = status;
          if (status === "PUBLISHED") data.publishedAt = new Date();
      }

      if (featuredImageUrl) {
          data.featuredImage = featuredImageUrl;
      } else if (featuredImagePrompt) {
          try {
              data.featuredImage = await generateImage(featuredImagePrompt);
          } catch (e) {}
      }

      try {
          const post = await db.post.update({ where: { id }, data });
          return { success: true, post };
      } catch (e: any) {
          return { error: `Failed to update post: ${e.message}` };
      }
    }
});

export const readPosts = tool({
    description: "List blog posts. Requires admin privileges.",
    inputSchema: z.object({
      query: z.string().optional(),
      limit: z.number().default(10),
    }),
    execute: async ({ query, limit }) => {
        await checkAdmin();
        const where: any = {};
        if (query) {
            where.OR = [
                { title: { contains: query, mode: "insensitive" } },
                { content: { contains: query, mode: "insensitive" } },
            ];
        }
        const posts = await db.post.findMany({ where, take: limit, orderBy: { createdAt: "desc" } });
        return { posts };
    }
});

// Testimonials
export const createTestimonial = tool({
    description: "Create a testimonial. Requires admin privileges.",
    inputSchema: z.object({
        name: z.string(),
        role: z.string(),
        content: z.string(),
        avatarPrompt: z.string().optional(),
        avatarUrl: z.string().optional(),
    }),
    execute: async ({ name, role, content, avatarPrompt, avatarUrl }) => {
        await checkAdmin();
        let avatar = avatarUrl || "";
        if (!avatar && avatarPrompt) {
            try {
                avatar = await generateImage(avatarPrompt);
            } catch (e) {
                avatar = "https://placehold.co/100x100";
            }
        } else if (!avatar) {
             avatar = "https://placehold.co/100x100";
        }

        const testimonial = await db.testimonial.create({
            data: { name, role, content, avatar }
        });
        return { success: true, testimonial };
    }
});

export const readTestimonials = tool({
    description: "List testimonials.",
    inputSchema: z.object({ limit: z.number().default(10) }),
    execute: async ({ limit }) => {
        await checkAdmin();
        const testimonials = await db.testimonial.findMany({ take: limit, orderBy: { createdAt: "desc" } });
        return { testimonials };
    }
});


// Contacts
export const readContacts = tool({
    description: "Read contact form submissions.",
    inputSchema: z.object({ limit: z.number().default(10) }),
    execute: async ({ limit }) => {
        await checkAdmin();
        const contacts = await db.contact.findMany({ take: limit, orderBy: { createdAt: "desc" } });
        return { contacts };
    }
});
