import { auth } from "@/lib/auth";
import { getPermissions, getDefaultPermissions } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { RolesMatrixClient } from "./RolesMatrixClient";

export const dynamic = "force-dynamic";

export default async function RolesSettingsPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase();

  if (!session?.user || role !== "ADMIN") {
    redirect("/login");
  }

  const permissions = await getPermissions();
  const defaultPermissions = getDefaultPermissions();

  return (
    <RolesMatrixClient
      initialPermissions={permissions}
      defaultPermissions={defaultPermissions}
    />
  );
}
