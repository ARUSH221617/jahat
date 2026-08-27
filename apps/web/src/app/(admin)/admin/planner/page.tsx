import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { PlannerClient } from "./PlannerClient";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function PlannerPage() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user || (role !== "admin" && role !== "ADMIN")) {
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
        topic: post.topic,
        title: post.title,
        primaryKeyword: post.primaryKeyword,
        status: post.status,
        scheduledFor: post.scheduledFor.toISOString(),
      }))}
    />
  );
}
