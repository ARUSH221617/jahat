import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { RoadmapBuilderClient } from "./RoadmapBuilderClient";

export const dynamic = "force-dynamic";

interface CourseRoadmapPageProps {
  params: Promise<{ id: string }>;
}

export default async function CourseRoadmapPage({ params }: CourseRoadmapPageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userRole = session.user.role || "USER";
  const allowed = await hasPermission(userRole, "courses.access");
  if (!allowed) {
    redirect("/admin");
  }

  const { id: courseId } = await params;

  const course = await db.course.findUnique({
    where: { id: courseId },
    include: {
      product: true,
      chapters: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              title: true,
              duration: true,
            },
          },
        },
      },
      exams: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          title: true,
          type: true,
          xpReward: true,
        },
      },
      roadmap: {
        include: {
          nodes: {
            orderBy: { order: "asc" },
          },
        },
      },
    },
  });

  if (!course) {
    notFound();
  }

  const initialCourse = {
    id: course.id,
    title: course.product.title,
    description: course.product.description,
    chapters: course.chapters,
    exams: course.exams,
  };

  const initialRoadmap = course.roadmap
    ? {
        id: course.roadmap.id,
        title: course.roadmap.title,
        description: course.roadmap.description,
        isPublished: course.roadmap.isPublished,
        canvasConfig: course.roadmap.canvasConfig,
        nodes: course.roadmap.nodes.map((node) => ({
          id: node.id,
          title: node.title,
          description: node.description,
          type: node.type,
          order: node.order,
          positionX: node.positionX,
          positionY: node.positionY,
          xpReward: node.xpReward,
          gemsReward: node.gemsReward,
          isRequired: node.isRequired,
          unlockType: node.unlockType,
          unlockScore: node.unlockScore,
          requiredNodeId: node.requiredNodeId,
          chapterId: node.chapterId,
          lessonId: node.lessonId,
          examId: node.examId,
          config: node.config,
        })),
      }
    : null;

  return (
    <RoadmapBuilderClient
      courseId={course.id}
      initialCourse={initialCourse}
      initialRoadmap={initialRoadmap}
    />
  );
}
