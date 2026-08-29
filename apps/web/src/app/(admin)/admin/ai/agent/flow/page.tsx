import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AgentFlowClient } from "./AgentFlowClient";

export const dynamic = "force-dynamic";

export default async function AgentFlowPage() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user || (role !== "admin" && role !== "ADMIN")) {
    redirect("/login");
  }

  return <AgentFlowClient />;
}
