import { NextRequest, NextResponse } from "next/server";
import { s3List } from "@/lib/s3-storage";
import { db } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get("limit") || "50");
    const cursor = searchParams.get("cursor") || undefined;
    const search = searchParams.get("search") || undefined;

    // 1. List blobs with pagination and prefix search
    const {
      blobs,
      hasMore,
      nextCursor,
    } = await s3List({
      limit,
      cursor,
      prefix: search,
    });

    // 2. Fetch all DB data relevant to media usage across all models
    const [
      rawCourses,
      books,
      testimonials,
      contacts,
      posts,
      podcasts,
      users,
      notifications,
      lessons,
      products,
    ] = await Promise.all([
      db.course.findMany({
        select: {
          id: true,
          videoUrl: true,
          gallery: true,
          product: {
            select: {
              title: true,
              thumbnail: true,
              description: true,
            },
          },
        },
      }),
      db.book.findMany({
        select: {
          id: true,
          pdfUrl: true,
          product: {
            select: {
              title: true,
            },
          },
        },
      }),
      db.testimonial.findMany({
        select: {
          id: true,
          name: true,
          avatar: true,
          content: true,
        },
      }),
      db.contact.findMany({
        select: {
          id: true,
          message: true,
        },
      }),
      db.post.findMany({
        select: {
          id: true,
          title: true,
          featuredImage: true,
          content: true,
        },
      }),
      db.podcast.findMany({
        select: {
          id: true,
          audioUrl: true,
          product: {
            select: {
              title: true,
            },
          },
        },
      }),
      db.user.findMany({
        select: {
          id: true,
          name: true,
          mobile: true,
          avatar: true,
        },
      }),
      db.notification.findMany({
        select: {
          id: true,
          title: true,
          image: true,
        },
      }),
      db.courseLesson.findMany({
        select: {
          id: true,
          title: true,
          thumbnailImage: true,
          videoUrl: true,
        },
      }),
      db.product.findMany({
        select: {
          id: true,
          title: true,
          thumbnail: true,
          description: true,
        },
      }),
    ]);

    const courses = rawCourses.map((c) => ({
      id: c.id,
      title: c.product.title,
      thumbnail: c.product.thumbnail,
      description: c.product.description,
      videoUrl: c.videoUrl,
      gallery: Array.isArray(c.gallery) ? (c.gallery as string[]) : [],
    }));

    // 3. Check usage for each blob
    const blobsWithUsage = blobs.map((blob) => {
      const usage: { count: number; locations: string[] } = {
        count: 0,
        locations: [],
      };

      const blobUrl = blob.url;

      // Check Courses
      courses.forEach((course) => {
        if (course.thumbnail === blobUrl) {
          usage.count++;
          usage.locations.push(`Course Thumbnail: ${course.title}`);
        }
        if (course.description?.includes(blobUrl)) {
          usage.count++;
          usage.locations.push(`Course Description: ${course.title}`);
        }
        if (course.videoUrl === blobUrl) {
          usage.count++;
          usage.locations.push(`Course Hero Video: ${course.title}`);
        }
        if (course.gallery.includes(blobUrl)) {
          usage.count++;
          usage.locations.push(`Course Gallery: ${course.title}`);
        }
      });

      // Check Products (standalone or courses/books)
      products.forEach((product) => {
        if (product.thumbnail === blobUrl) {
          // Avoid duplicate count if already reported under Course
          const alreadyCourse = courses.some(
            (c) => c.title === product.title && c.thumbnail === blobUrl
          );
          if (!alreadyCourse) {
            usage.count++;
            usage.locations.push(`Product Thumbnail: ${product.title}`);
          }
        }
        if (product.description?.includes(blobUrl)) {
          const alreadyCourse = courses.some(
            (c) => c.title === product.title && c.description?.includes(blobUrl)
          );
          if (!alreadyCourse) {
            usage.count++;
            usage.locations.push(`Product Description: ${product.title}`);
          }
        }
      });

      // Check Books
      books.forEach((book) => {
        if (book.pdfUrl === blobUrl) {
          usage.count++;
          usage.locations.push(`Book PDF: ${book.product.title}`);
        }
      });

      // Check Posts (Blog)
      posts.forEach((post) => {
        if (post.featuredImage === blobUrl) {
          usage.count++;
          usage.locations.push(`Blog Featured Image: ${post.title}`);
        }
        if (post.content?.includes(blobUrl)) {
          usage.count++;
          usage.locations.push(`Blog Content: ${post.title}`);
        }
      });

      // Check Podcasts
      podcasts.forEach((podcast) => {
        if (podcast.audioUrl === blobUrl) {
          usage.count++;
          usage.locations.push(`Podcast Audio: ${podcast.product.title}`);
        }
      });

      // Check Users
      users.forEach((user) => {
        if (user.avatar === blobUrl) {
          usage.count++;
          usage.locations.push(`User Avatar: ${user.name || user.mobile}`);
        }
      });

      // Check Notifications
      notifications.forEach((notif) => {
        if (notif.image === blobUrl) {
          usage.count++;
          usage.locations.push(`Notification Image: ${notif.title}`);
        }
      });

      // Check Course Lessons
      lessons.forEach((lesson) => {
        if (lesson.thumbnailImage === blobUrl) {
          usage.count++;
          usage.locations.push(`Lesson Thumbnail: ${lesson.title}`);
        }
        if (lesson.videoUrl === blobUrl) {
          usage.count++;
          usage.locations.push(`Lesson Video: ${lesson.title}`);
        }
      });

      // Check Testimonials
      testimonials.forEach((testimonial) => {
        if (testimonial.avatar === blobUrl) {
          usage.count++;
          usage.locations.push(`Testimonial Avatar: ${testimonial.name}`);
        }
        if (testimonial.content?.includes(blobUrl)) {
          usage.count++;
          usage.locations.push(`Testimonial Content: ${testimonial.name}`);
        }
      });

      // Check Contacts
      contacts.forEach((contact) => {
        if (contact.message?.includes(blobUrl)) {
          usage.count++;
          usage.locations.push(`Contact Message: ${contact.id}`);
        }
      });

      return {
        ...blob,
        usage,
      };
    });

    return NextResponse.json({
      blobs: blobsWithUsage,
      hasMore,
      nextCursor,
    });
  } catch (error) {
    console.error("Error fetching media:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
