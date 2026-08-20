import { NextRequest, NextResponse } from "next/server";
import { s3List } from "@/lib/s3-storage";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = session.user.role?.toUpperCase() || "";
    const [canViewAll, canDeleteDirect, canEditDirect, canRequestApproval, canApproveActions] =
      await Promise.all([
        userRole === "ADMIN" || hasPermission(userRole, "media.viewAll"),
        userRole === "ADMIN" || hasPermission(userRole, "media.deleteDirect"),
        userRole === "ADMIN" || hasPermission(userRole, "media.editDirect"),
        userRole === "ADMIN" || hasPermission(userRole, "media.requestApproval"),
        userRole === "ADMIN" || hasPermission(userRole, "media.approveActions"),
      ]);

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get("limit") || "50");
    const cursor = searchParams.get("cursor") || undefined;
    const search = searchParams.get("search") || undefined;
    const type = searchParams.get("type") || undefined; // "video", "image", etc.

    // If user cannot view all, prefix with user ID so only their uploaded files are fetched
    let prefix = search;
    if (!canViewAll) {
      prefix = search ? `${session.user.id}/${search}` : `${session.user.id}/`;
    }

    // 1. List blobs with pagination and prefix search
    const {
      blobs: rawBlobs,
      hasMore,
      nextCursor,
    } = await s3List({
      limit,
      cursor,
      prefix,
    });

    const blobs = canViewAll
      ? rawBlobs
      : rawBlobs.filter((b) => b.pathname.startsWith(`${session.user.id}/`));

    // 2. Fetch all DB data relevant to media usage across all models and MediaAssets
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
      mediaAssets,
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
      db.mediaAsset.findMany({
        select: {
          id: true,
          title: true,
          originalFilename: true,
          rawS3Key: true,
          hlsMasterUrl: true,
          thumbnailUrl: true,
          durationSec: true,
          resolutions: true,
          status: true,
          encodingProgress: true,
          errorMessage: true,
          lesson: {
            select: {
              id: true,
              title: true,
              chapter: {
                select: {
                  title: true,
                  course: {
                    select: {
                      product: {
                        select: {
                          title: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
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

    // 3. Check usage and link MediaAsset info for each blob
    const blobsWithUsage = blobs.map((blob) => {
      const usage: { count: number; locations: string[] } = {
        count: 0,
        locations: [],
      };

      const blobUrl = blob.url;
      const blobPath = blob.pathname;

      // Find matching media asset if this is a video
      const matchedAsset = mediaAssets.find(
        (a) =>
          a.rawS3Key === blobPath ||
          (a.hlsMasterUrl && a.hlsMasterUrl.includes(blobPath)) ||
          (a.thumbnailUrl && a.thumbnailUrl.includes(blobPath))
      );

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

      // Check Products
      products.forEach((product) => {
        if (product.thumbnail === blobUrl) {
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

      // Check MediaAsset link
      if (matchedAsset?.lesson?.title) {
        const courseTitle = matchedAsset.lesson.chapter.course.product.title;
        usage.count++;
        usage.locations.push(`Course Lesson: ${courseTitle} > ${matchedAsset.lesson.title}`);
      }

      return {
        ...blob,
        usage,
        mediaAsset: matchedAsset || null,
      };
    });

    return NextResponse.json({
      blobs: blobsWithUsage,
      hasMore,
      nextCursor,
      mediaAssets,
      permissions: {
        canViewAll,
        canDeleteDirect,
        canEditDirect,
        canRequestApproval,
        canApproveActions,
      },
      currentUserId: session.user.id,
      currentUserRole: userRole,
    });
  } catch (error) {
    console.error("Error fetching media:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
