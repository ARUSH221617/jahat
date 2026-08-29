import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CustomPlannerClient } from "./CustomPlannerClient";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function CustomPlannerPage() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user || (role !== "admin" && role !== "ADMIN")) {
    redirect("/login");
  }

  return <CustomPlannerClient />;
}
