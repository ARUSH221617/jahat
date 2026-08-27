import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import { MediaRequestsClient } from "./MediaRequestsClient";

export const dynamic = "force-dynamic";

export default async function MediaRequestsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const role = session.user.role?.toUpperCase() || "";
  const canAccess =
    role === "ADMIN" ||
    (await hasPermission(role, "media.access")) ||
    (await hasPermission(role, "media.requestApproval")) ||
    (await hasPermission(role, "media.approveActions"));

  if (!canAccess) {
    redirect("/admin");
  }

  const canApprove = role === "ADMIN" || (await hasPermission(role, "media.approveActions"));

  return (
    <MediaRequestsClient
      currentUserId={session.user.id}
      currentUserRole={role}
      canApprove={canApprove}
    />
  );
}
