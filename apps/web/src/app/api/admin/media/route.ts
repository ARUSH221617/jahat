import { NextRequest, NextResponse } from "next/server";
import { s3List, s3Delete } from "@/lib/s3-storage";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export interface MediaRelation {
  entityType:
    | "post"
    | "post_action"
    | "course"
    | "lesson"
    | "product"
    | "book"
    | "podcast"
    | "user"
    | "notification"
    | "testimonial"
    | "setting"
    | "comment"
    | "chat"
    | "encoding";
  entityId: string;
  entityTitle: string;
  field: string;
  adminUrl?: string;
  isDirectMatch: boolean;
}

export interface HlsAssetDetails {
  assetId: string;
  masterUrl: string;
  thumbnailUrl?: string;
  resolutions: string[];
  segmentsCount: number;
  durationSec?: number;
  status?: string;
  lessonTitle?: string;
  courseTitle?: string;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    let userId = session?.user?.id;
    let userRole = session?.user?.role?.toUpperCase() || "";

    if (!userId) {
      const headerUserId = request.headers.get("x-user-id");
      const headerRole = request.headers.get("x-user-role");
      if (headerUserId) {
        userId = headerUserId;
        userRole = (headerRole || "").toUpperCase();
      }
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [canViewAll, canDeleteDirect, canEditDirect, canRequestApproval, canApproveActions] =
      await Promise.all([
        userRole === "ADMIN" || hasPermission(userRole, "media.viewAll"),
        userRole === "ADMIN" || hasPermission(userRole, "media.deleteDirect"),
        userRole === "ADMIN" || hasPermission(userRole, "media.editDirect"),
        userRole === "ADMIN" || hasPermission(userRole, "media.requestApproval"),
        userRole === "ADMIN" || hasPermission(userRole, "media.approveActions"),
      ]);

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get("limit") || "60");
    const cursor = searchParams.get("cursor") || undefined;
    const search = searchParams.get("search") || undefined;
    const showHlsChunks = searchParams.get("showHlsChunks") === "true";

    // If user cannot view all, prefix with user ID so only their uploaded files are fetched
    let prefix = search;
    if (!canViewAll) {
      prefix = search ? `${userId}/${search}` : `${userId}/`;
    }

    // 1. List raw blobs from S3 storage with resilient error handling
    let rawBlobs: Array<{
      url: string;
      pathname: string;
      size: number;
      uploadedAt: string;
    }> = [];
    let hasMore = false;
    let nextCursor: string | undefined = undefined;
    let s3Error: string | null = null;

    try {
      const s3Res = await s3List({
        limit: showHlsChunks ? limit : Math.max(limit, 100),
        cursor,
        prefix,
      });
      rawBlobs = s3Res?.blobs || [];
      hasMore = Boolean(s3Res?.hasMore);
      nextCursor = s3Res?.nextCursor;
    } catch (err: any) {
      console.warn("S3 list operation failed in /api/admin/media:", err?.message || err);
      s3Error = err?.message || "سرویس S3 در دسترس نیست";
    }

    const scopedBlobs = canViewAll
      ? rawBlobs
      : rawBlobs.filter((b) => b.pathname && b.pathname.startsWith(`${userId}/`));

    // 2. Fetch comprehensive database models for deep relation detection
    const [
      rawCourses,
      books,
      testimonials,
      posts,
      postActions,
      podcasts,
      users,
      notifications,
      lessons,
      products,
      rawMediaAssets,
      settings,
      comments,
    ] = await Promise.all([
      db.course.findMany({
        select: {
          id: true,
          videoUrl: true,
          gallery: true,
          features: true,
          product: {
            select: {
              id: true,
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
              id: true,
              title: true,
              thumbnail: true,
              description: true,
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
      db.post.findMany({
        select: {
          id: true,
          title: true,
          slug: true,
          featuredImage: true,
          content: true,
        },
      }),
      db.postAction.findMany({
        select: {
          id: true,
          action: true,
          status: true,
          data: true,
          postId: true,
        },
      }),
      db.podcast.findMany({
        select: {
          id: true,
          audioUrl: true,
          product: {
            select: {
              id: true,
              title: true,
              thumbnail: true,
              description: true,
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
          attachmentUrl: true,
          description: true,
          chapter: {
            select: {
              id: true,
              title: true,
              course: {
                select: {
                  id: true,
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
          fileSize: true,
          resolutions: true,
          status: true,
          encodingProgress: true,
          errorMessage: true,
          createdAt: true,
          lesson: {
            select: {
              id: true,
              title: true,
              chapter: {
                select: {
                  id: true,
                  title: true,
                  course: {
                    select: {
                      id: true,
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
      db.setting.findMany({
        select: {
          key: true,
          value: true,
        },
      }),
      db.comment.findMany({
        select: {
          id: true,
          content: true,
          type: true,
          connectId: true,
        },
      }),
    ]);

    const courses = (rawCourses || []).map((c) => ({
      id: c.id,
      title: c.product?.title || "دوره آموزشی",
      thumbnail: c.product?.thumbnail || "",
      description: c.product?.description || "",
      videoUrl: c.videoUrl || "",
      gallery: Array.isArray(c.gallery) ? (c.gallery as string[]) : [],
      features: c.features,
    }));

    const mediaAssets = (rawMediaAssets || []).map((asset) => ({
      ...asset,
      fileSize: asset.fileSize ? Number(asset.fileSize) : 0,
    }));

    // 3. Helper to detect matching references across content strings and structured fields
    const scanRelationsForBlob = (
      blobUrl: string,
      blobPath: string,
      matchedAsset?: any
    ): { count: number; locations: string[]; relations: MediaRelation[] } => {
      const relations: MediaRelation[] = [];
      const locations: string[] = [];

      const cleanPath = (blobPath || "").replace(/\\/g, "/");
      const filename = cleanPath.split("/").pop() || "";
      const decodedPath = decodeURIComponent(cleanPath);

      const matchesText = (content?: string | null): boolean => {
        if (!content || typeof content !== "string") return false;
        return (
          Boolean(blobUrl && blobUrl.length > 3 && content.includes(blobUrl)) ||
          Boolean(cleanPath && cleanPath.length > 3 && content.includes(cleanPath)) ||
          Boolean(decodedPath && decodedPath.length > 3 && content.includes(decodedPath)) ||
          Boolean(cleanPath.length > 8 && content.includes(encodeURI(cleanPath)))
        );
      };

      // 3.1 Check Blog Posts (Featured image and embedded content)
      posts.forEach((post) => {
        if (post.featuredImage === blobUrl || post.featuredImage === cleanPath) {
          locations.push(`تصویر شاخص مقاله: ${post.title}`);
          relations.push({
            entityType: "post",
            entityId: post.id,
            entityTitle: post.title,
            field: "تصویر شاخص مقاله",
            adminUrl: `/admin/blog/edit/${post.id}`,
            isDirectMatch: true,
          });
        }
        if (matchesText(post.content)) {
          locations.push(`محتوای متنی مقاله: ${post.title}`);
          relations.push({
            entityType: "post",
            entityId: post.id,
            entityTitle: post.title,
            field: "محتوای متنی مقاله",
            adminUrl: `/admin/blog/edit/${post.id}`,
            isDirectMatch: false,
          });
        }
      });

      // 3.2 Check Post Actions (Review drafts)
      postActions.forEach((action) => {
        const actionData = (action.data as any) || {};
        if (actionData.featuredImage === blobUrl || actionData.featuredImage === cleanPath) {
          locations.push(`پیش‌نویس بازبینی مقاله: ${actionData.title || action.id}`);
          relations.push({
            entityType: "post_action",
            entityId: action.id,
            entityTitle: actionData.title || `بازبینی #${action.id.slice(-5)}`,
            field: "تصویر شاخص بازبینی",
            adminUrl: `/admin/blog/actions/${action.id}/review`,
            isDirectMatch: true,
          });
        }
        if (matchesText(actionData.content)) {
          locations.push(`محتوای پیش‌نویس مقاله: ${actionData.title || action.id}`);
          relations.push({
            entityType: "post_action",
            entityId: action.id,
            entityTitle: actionData.title || `بازبینی #${action.id.slice(-5)}`,
            field: "محتوای متنی پیش‌نویس",
            adminUrl: `/admin/blog/actions/${action.id}/review`,
            isDirectMatch: false,
          });
        }
      });

      // 3.3 Check Courses
      courses.forEach((course) => {
        if (course.thumbnail === blobUrl || course.thumbnail === cleanPath) {
          locations.push(`تصویر شاخص دوره: ${course.title}`);
          relations.push({
            entityType: "course",
            entityId: course.id,
            entityTitle: course.title,
            field: "تصویر شاخص دوره",
            adminUrl: `/admin/courses/${course.id}`,
            isDirectMatch: true,
          });
        }
        if (course.videoUrl === blobUrl || course.videoUrl === cleanPath) {
          locations.push(`ویدیوی معرفی دوره: ${course.title}`);
          relations.push({
            entityType: "course",
            entityId: course.id,
            entityTitle: course.title,
            field: "ویدیوی معرفی دوره",
            adminUrl: `/admin/courses/${course.id}`,
            isDirectMatch: true,
          });
        }
        if (course.gallery.some((g) => g === blobUrl || g === cleanPath)) {
          locations.push(`گالری تصاویر دوره: ${course.title}`);
          relations.push({
            entityType: "course",
            entityId: course.id,
            entityTitle: course.title,
            field: "گالری تصاویر دوره",
            adminUrl: `/admin/courses/${course.id}`,
            isDirectMatch: true,
          });
        }
        if (matchesText(course.description)) {
          locations.push(`توضیحات دوره: ${course.title}`);
          relations.push({
            entityType: "course",
            entityId: course.id,
            entityTitle: course.title,
            field: "توضیحات دوره",
            adminUrl: `/admin/courses/${course.id}`,
            isDirectMatch: false,
          });
        }
      });

      // 3.4 Check Course Lessons
      lessons.forEach((lesson) => {
        const courseName = lesson.chapter?.course?.product?.title || "";
        const courseId = lesson.chapter?.course?.id;
        if (lesson.thumbnailImage === blobUrl || lesson.thumbnailImage === cleanPath) {
          locations.push(`تصویر درس: ${courseName} > ${lesson.title}`);
          relations.push({
            entityType: "lesson",
            entityId: lesson.id,
            entityTitle: `${courseName} > ${lesson.title}`,
            field: "تصویر شاخص درس",
            adminUrl: courseId ? `/admin/courses/${courseId}` : undefined,
            isDirectMatch: true,
          });
        }
        if (lesson.videoUrl === blobUrl || lesson.videoUrl === cleanPath) {
          locations.push(`ویدیوی جلسه: ${courseName} > ${lesson.title}`);
          relations.push({
            entityType: "lesson",
            entityId: lesson.id,
            entityTitle: `${courseName} > ${lesson.title}`,
            field: "ویدیوی درس",
            adminUrl: courseId ? `/admin/courses/${courseId}` : undefined,
            isDirectMatch: true,
          });
        }
        if (lesson.attachmentUrl === blobUrl || lesson.attachmentUrl === cleanPath) {
          locations.push(`فایل پیوست درس: ${courseName} > ${lesson.title}`);
          relations.push({
            entityType: "lesson",
            entityId: lesson.id,
            entityTitle: `${courseName} > ${lesson.title}`,
            field: "فایل پیوست درس",
            adminUrl: courseId ? `/admin/courses/${courseId}` : undefined,
            isDirectMatch: true,
          });
        }
        if (matchesText(lesson.description)) {
          locations.push(`توضیحات درس: ${courseName} > ${lesson.title}`);
          relations.push({
            entityType: "lesson",
            entityId: lesson.id,
            entityTitle: `${courseName} > ${lesson.title}`,
            field: "توضیحات درس",
            adminUrl: courseId ? `/admin/courses/${courseId}` : undefined,
            isDirectMatch: false,
          });
        }
      });

      // 3.5 Check MediaAsset Encodings
      const matchingAssets = mediaAssets.filter(
        (a) =>
          (matchedAsset && a.id === matchedAsset.id) ||
          (blobUrl && a.hlsMasterUrl && (a.hlsMasterUrl === blobUrl || blobUrl.includes(a.hlsMasterUrl))) ||
          (cleanPath && a.rawS3Key && cleanPath === a.rawS3Key) ||
          (cleanPath && a.hlsMasterUrl && cleanPath.includes(a.id))
      );

      matchingAssets.forEach((assetItem) => {
        const lessonTitle = assetItem.lesson?.title;
        const courseTitle = assetItem.lesson?.chapter?.course?.product?.title;
        const title = assetItem.title || assetItem.originalFilename || "ویدیوی انکودشده";
        locations.push(`ویدیوی انکودشده HLS: ${lessonTitle ? `${courseTitle} > ${lessonTitle}` : title}`);
        relations.push({
          entityType: "encoding",
          entityId: assetItem.id,
          entityTitle: lessonTitle ? `${courseTitle} > ${lessonTitle}` : title,
          field: "پکیج استریم HLS",
          adminUrl: "/admin/media/encoding",
          isDirectMatch: true,
        });
      });

      // 3.6 Check Products
      products.forEach((product) => {
        const isAlreadyCourse = courses.some((c) => c.id === product.id || c.title === product.title);
        if (!isAlreadyCourse) {
          if (product.thumbnail === blobUrl || product.thumbnail === cleanPath) {
            locations.push(`تصویر محصول: ${product.title}`);
            relations.push({
              entityType: "product",
              entityId: product.id,
              entityTitle: product.title,
              field: "تصویر محصول",
              adminUrl: `/admin/products`,
              isDirectMatch: true,
            });
          }
          if (matchesText(product.description)) {
            locations.push(`توضیحات محصول: ${product.title}`);
            relations.push({
              entityType: "product",
              entityId: product.id,
              entityTitle: product.title,
              field: "توضیحات محصول",
              adminUrl: `/admin/products`,
              isDirectMatch: false,
            });
          }
        }
      });

      // 3.7 Check Books
      books.forEach((book) => {
        const bookTitle = book.product?.title || "کتاب";
        if (book.pdfUrl === blobUrl || book.pdfUrl === cleanPath) {
          locations.push(`فایل PDF کتاب: ${bookTitle}`);
          relations.push({
            entityType: "book",
            entityId: book.id,
            entityTitle: bookTitle,
            field: "فایل PDF کتاب",
            adminUrl: `/admin/products`,
            isDirectMatch: true,
          });
        }
      });

      // 3.8 Check Podcasts
      podcasts.forEach((podcast) => {
        const podcastTitle = podcast.product?.title || "پادکست";
        if (podcast.audioUrl === blobUrl || podcast.audioUrl === cleanPath) {
          locations.push(`فایل صوتی پادکست: ${podcastTitle}`);
          relations.push({
            entityType: "podcast",
            entityId: podcast.id,
            entityTitle: podcastTitle,
            field: "فایل صوتی پادکست",
            adminUrl: `/admin/products`,
            isDirectMatch: true,
          });
        }
      });

      // 3.9 Check Users (Avatars)
      users.forEach((user) => {
        if (user.avatar === blobUrl || user.avatar === cleanPath) {
          locations.push(`آواتار کاربر: ${user.name || user.mobile}`);
          relations.push({
            entityType: "user",
            entityId: user.id,
            entityTitle: user.name || user.mobile,
            field: "تصویر پروفایل کاربر",
            adminUrl: `/admin/users`,
            isDirectMatch: true,
          });
        }
      });

      // 3.10 Check Notifications
      notifications.forEach((notif) => {
        if (notif.image === blobUrl || notif.image === cleanPath) {
          locations.push(`تصویر اعلان: ${notif.title}`);
          relations.push({
            entityType: "notification",
            entityId: notif.id,
            entityTitle: notif.title,
            field: "تصویر اعلان",
            adminUrl: `/admin/notifications`,
            isDirectMatch: true,
          });
        }
      });

      // 3.11 Check Testimonials
      testimonials.forEach((testi) => {
        if (testi.avatar === blobUrl || testi.avatar === cleanPath) {
          locations.push(`آواتار دیدگاه: ${testi.name}`);
          relations.push({
            entityType: "testimonial",
            entityId: testi.id,
            entityTitle: testi.name,
            field: "آواتار دیدگاه رضایت‌مندی",
            adminUrl: `/admin/settings`,
            isDirectMatch: true,
          });
        }
        if (matchesText(testi.content)) {
          locations.push(`متن دیدگاه: ${testi.name}`);
          relations.push({
            entityType: "testimonial",
            entityId: testi.id,
            entityTitle: testi.name,
            field: "متن دیدگاه",
            adminUrl: `/admin/settings`,
            isDirectMatch: false,
          });
        }
      });

      // 3.12 Check Site Settings
      settings.forEach((st) => {
        if (matchesText(st.value)) {
          locations.push(`تنظیمات سایت: ${st.key}`);
          relations.push({
            entityType: "setting",
            entityId: st.key,
            entityTitle: `کلید ${st.key}`,
            field: "تنظیمات عمومی سایت",
            adminUrl: `/admin/settings`,
            isDirectMatch: true,
          });
        }
      });

      // 3.13 Check Comments
      comments.forEach((cm) => {
        if (matchesText(cm.content)) {
          locations.push(`دیدگاه ثبت شده (#${cm.id.slice(-4)})`);
          relations.push({
            entityType: "comment",
            entityId: cm.id,
            entityTitle: `دیدگاه کاربر`,
            field: "متن دیدگاه",
            adminUrl: `/admin/comments`,
            isDirectMatch: false,
          });
        }
      });

      // Deduplicate relations
      const uniqueRelations: MediaRelation[] = [];
      const seenRelKeys = new Set<string>();
      for (const rel of relations) {
        const relKey = `${rel.entityType}:${rel.entityId}:${rel.field}`;
        if (!seenRelKeys.has(relKey)) {
          seenRelKeys.add(relKey);
          uniqueRelations.push(rel);
        }
      }

      return {
        count: uniqueRelations.length,
        locations: Array.from(new Set(locations)),
        relations: uniqueRelations,
      };
    };

    // 4. Group HLS video pieces into single master video cards
    interface HlsGroup {
      assetId: string;
      prefix: string;
      masterBlob?: any;
      thumbnailBlob?: any;
      allBlobs: any[];
      totalSize: number;
      resolutions: Set<string>;
      segmentCount: number;
      newestUploadedAt: string;
      matchedAsset?: any;
    }

    const hlsGroups = new Map<string, HlsGroup>();
    const standaloneBlobs: any[] = [];

    // Helper regex to detect HLS directories: e.g. "hls/clxyz123/master.m3u8" or "hls/clxyz123/720p/segment_000.ts"
    const hlsRegex = /^(?:.*\/)?hls\/([a-zA-Z0-9_-]+)\/(.+)$/;

    for (const blob of scopedBlobs) {
      if (!blob || !blob.pathname) continue;
      const match = blob.pathname.match(hlsRegex);
      const isTsFile = blob.pathname.endsWith(".ts");
      const isHlsManifest = blob.pathname.endsWith(".m3u8");

      if (match) {
        const assetId = match[1];
        const subPath = match[2];

        if (!hlsGroups.has(assetId)) {
          // Find matching MediaAsset in DB
          const matched = mediaAssets.find(
            (a) =>
              a.id === assetId ||
              (a.hlsMasterUrl && a.hlsMasterUrl.includes(assetId)) ||
              (a.rawS3Key && a.rawS3Key.includes(assetId))
          );

          hlsGroups.set(assetId, {
            assetId,
            prefix: blob.pathname.substring(0, blob.pathname.indexOf(subPath)),
            allBlobs: [],
            totalSize: 0,
            resolutions: new Set<string>(),
            segmentCount: 0,
            newestUploadedAt: blob.uploadedAt || new Date().toISOString(),
            matchedAsset: matched,
          });
        }

        const group = hlsGroups.get(assetId)!;
        group.allBlobs.push(blob);
        group.totalSize += blob.size || 0;

        if (blob.uploadedAt && (!group.newestUploadedAt || new Date(blob.uploadedAt) > new Date(group.newestUploadedAt))) {
          group.newestUploadedAt = blob.uploadedAt;
        }

        if (subPath.endsWith("master.m3u8") || (isHlsManifest && !group.masterBlob)) {
          group.masterBlob = blob;
        } else if (subPath.endsWith("thumbnail.jpg") || subPath.endsWith("poster.jpg")) {
          group.thumbnailBlob = blob;
        }

        if (isTsFile) {
          group.segmentCount++;
        }

        // Extract resolution from folder (e.g. 1080p, 720p, 480p, 360p)
        const resMatch = subPath.match(/^(\d{3,4}p)\//);
        if (resMatch) {
          group.resolutions.add(resMatch[1]);
        }
      } else if (isTsFile && !showHlsChunks) {
        // Standalone or unclassified .ts chunk - skip from main view to keep library clean
        continue;
      } else {
        standaloneBlobs.push(blob);
      }
    }

    // 5. Build final consolidated list
    const consolidatedList: any[] = [];

    // Add HLS Groups as single consolidated video cards
    for (const [assetId, group] of hlsGroups.entries()) {
      const masterBlob = group.masterBlob || group.allBlobs.find((b) => b.pathname.endsWith(".m3u8")) || group.allBlobs[0];
      const masterUrl = masterBlob ? masterBlob.url : group.matchedAsset?.hlsMasterUrl || "";
      const masterPath = `${group.prefix}master.m3u8`;

      const matchedAsset =
        group.matchedAsset ||
        mediaAssets.find(
          (a) =>
            a.id === assetId ||
            (a.hlsMasterUrl && a.hlsMasterUrl.includes(assetId))
        );

      const resolutionsArray =
        group.resolutions.size > 0
          ? Array.from(group.resolutions).sort()
          : matchedAsset?.resolutions || ["720p", "480p", "360p"];

      const thumbnailUrl =
        group.thumbnailBlob?.url ||
        matchedAsset?.thumbnailUrl ||
        (masterBlob ? masterBlob.url.replace(/master\.m3u8$/, "thumbnail.jpg") : undefined);

      const usage = scanRelationsForBlob(masterUrl, masterPath, matchedAsset);

      const hlsDetails: HlsAssetDetails = {
        assetId,
        masterUrl,
        thumbnailUrl,
        resolutions: resolutionsArray,
        segmentsCount: group.segmentCount,
        durationSec: matchedAsset?.durationSec || 0,
        status: matchedAsset?.status || "READY",
        lessonTitle: matchedAsset?.lesson?.title,
        courseTitle: matchedAsset?.lesson?.chapter?.course?.product?.title,
      };

      consolidatedList.push({
        url: masterUrl,
        pathname: masterPath,
        size: group.totalSize || Number(matchedAsset?.fileSize || 0),
        uploadedAt: group.newestUploadedAt,
        isHls: true,
        hlsDetails,
        usage,
        mediaAsset: matchedAsset || null,
      });
    }

    // Add standalone non-HLS blobs
    for (const blob of standaloneBlobs) {
      if (!blob) continue;
      const matchedAsset = mediaAssets.find(
        (a) =>
          (blob.pathname && a.rawS3Key === blob.pathname) ||
          (a.hlsMasterUrl && blob.pathname && a.hlsMasterUrl.includes(blob.pathname)) ||
          (a.thumbnailUrl && blob.pathname && a.thumbnailUrl.includes(blob.pathname))
      );

      const isHlsSingle = typeof blob.pathname === "string" && blob.pathname.endsWith(".m3u8");
      const usage = scanRelationsForBlob(blob.url || "", blob.pathname || "", matchedAsset);

      consolidatedList.push({
        ...blob,
        isHls: isHlsSingle,
        usage,
        mediaAsset: matchedAsset || null,
      });
    }

    // Include registered media assets from DB that are not already present in consolidatedList
    if (mediaAssets.length > 0) {
      for (const asset of mediaAssets) {
        const isHls = Boolean(asset.hlsMasterUrl);
        const url = asset.hlsMasterUrl || (asset.rawS3Key ? `/api/media/${asset.rawS3Key}` : "");
        const derivedPath =
          asset.rawS3Key ||
          (asset.hlsMasterUrl
            ? asset.hlsMasterUrl.replace(/^.*?\/api\/media\//, "")
            : (isHls ? `hls/${asset.id}/master.m3u8` : ""));
        const pathname = derivedPath;
        if (!url && !pathname) continue;

        // Enforce user scoping if cannot view all
        if (!canViewAll && !pathname.startsWith(`${userId}/`)) {
          continue;
        }

        const alreadyInList = consolidatedList.some(
          (c) =>
            (url && c.url === url) ||
            (pathname && c.pathname === pathname) ||
            (c.hlsDetails && c.hlsDetails.assetId === asset.id) ||
            c.mediaAsset?.id === asset.id ||
            (asset.rawS3Key && c.pathname === asset.rawS3Key)
        );

        if (!alreadyInList) {
          const usage = scanRelationsForBlob(url, pathname, asset);
          const hlsMatch = pathname.match(hlsRegex);
          const assetFolderId = hlsMatch ? hlsMatch[1] : asset.id;

          consolidatedList.push({
            url,
            pathname,
            size: Number(asset.fileSize || 0),
            uploadedAt: asset.createdAt ? new Date(asset.createdAt).toISOString() : new Date().toISOString(),
            isHls,
            hlsDetails: isHls
              ? {
                  assetId: assetFolderId,
                  masterUrl: url,
                  thumbnailUrl: asset.thumbnailUrl || undefined,
                  resolutions: asset.resolutions || [],
                  segmentsCount: 0,
                  durationSec: asset.durationSec || 0,
                  status: asset.status || "READY",
                  lessonTitle: asset.lesson?.title,
                  courseTitle: asset.lesson?.chapter?.course?.product?.title,
                }
              : undefined,
            usage,
            mediaAsset: asset,
          });
        }
      }
    }

    // 6. Guarantee deduplication of consolidatedList by unique url or pathname
    const seenBlobKeys = new Set<string>();
    const uniqueConsolidatedList: any[] = [];
    for (const item of consolidatedList) {
      const primaryKey = item.url || item.pathname;
      if (!primaryKey || seenBlobKeys.has(primaryKey)) {
        continue;
      }
      seenBlobKeys.add(primaryKey);
      uniqueConsolidatedList.push(item);
    }

    // Compute library statistics
    const totalCount = uniqueConsolidatedList.length;
    const totalSize = uniqueConsolidatedList.reduce((acc, item) => acc + (Number(item.size) || 0), 0);
    const hlsCount = uniqueConsolidatedList.filter((item) => item.isHls).length;
    const webpCount = uniqueConsolidatedList.filter(
      (item) => typeof item.pathname === "string" && item.pathname.toLowerCase().endsWith(".webp")
    ).length;
    const webpPercentage = totalCount > 0 ? Math.round((webpCount / totalCount) * 100) : 0;
    const unusedCount = uniqueConsolidatedList.filter((item) => !item.usage || item.usage.count === 0).length;

    const stats = {
      totalCount,
      totalSize,
      hlsCount,
      webpPercentage,
      unusedCount,
    };

    return NextResponse.json({
      blobs: uniqueConsolidatedList,
      hasMore,
      nextCursor,
      mediaAssets,
      stats,
      s3Error: s3Error || undefined,
      permissions: {
        canViewAll,
        canDeleteDirect,
        canEditDirect,
        canRequestApproval,
        canApproveActions,
      },
      currentUserId: userId,
      currentUserRole: userRole,
    });
  } catch (error: any) {
    console.error("Error fetching media in /api/admin/media:", error);
    return NextResponse.json(
      { error: error?.message || "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    let userId = session?.user?.id;
    let userRole = session?.user?.role?.toUpperCase() || "";

    if (!userId) {
      const headerUserId = request.headers.get("x-user-id");
      const headerRole = request.headers.get("x-user-role");
      if (headerUserId) {
        userId = headerUserId;
        userRole = (headerRole || "").toUpperCase();
      }
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const canDeleteDirect =
      userRole === "ADMIN" || (await hasPermission(userRole, "media.deleteDirect"));

    if (!canDeleteDirect) {
      return NextResponse.json(
        {
          error: "شما دسترسی حذف مستقیم رسانه را ندارید. لطفاً درخواست حذف ثبت کنید.",
          requiresApproval: true,
        },
        { status: 403 }
      );
    }

    const { url, urls } = await request.json();

    if (Array.isArray(urls) && urls.length > 0) {
      for (const u of urls) {
        try {
          await s3Delete(u);
        } catch (delErr) {
          console.warn(`Failed to delete blob: ${u}`, delErr);
        }
      }
      return NextResponse.json({ success: true, count: urls.length });
    }

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    await s3Delete(url);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting media:", error);
    return NextResponse.json(
      { error: error?.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
