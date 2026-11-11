import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AgentFlowClient } from "./AgentFlowClient";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function AgentFlowPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";
  const canAccess = await hasPermission(role, "ai.access");
  if (!session?.user || !canAccess) {
    redirect("/login");
  }

  return <AgentFlowClient />;
}
