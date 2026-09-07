import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { PlannerClient } from "./PlannerClient";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function PlannerPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";
  const canAccess = await hasPermission(role, "planner.access");
  if (!session?.user || !canAccess) {
    redirect("/login");
  }

  const posts = await db.scheduledPost.findMany({
    orderBy: { scheduledFor: "asc" },
    take: 200,
  });

  return (
    <PlannerClient
      currentDate={new Date().toISOString()}
      posts={posts.map((post) => ({
        id: post.id,
        title: post.title,
        topic: post.topic,
        primaryKeyword: post.primaryKeyword,
        scheduledFor: post.scheduledFor.toISOString(),
        status: post.status,
      }))}
    />
  );
}
