import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CustomPlannerClient } from "./CustomPlannerClient";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function CustomPlannerPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";
  const canAccess = await hasPermission(role, "planner.access");
  if (!session?.user || !canAccess) {
    redirect("/login");
  }

  return <CustomPlannerClient />;
}
