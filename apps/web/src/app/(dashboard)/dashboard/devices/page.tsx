import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { DevicesClient } from "./devices-client";

export const dynamic = "force-dynamic";

export default async function DevicesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return <DevicesClient userId={session.user.id} />;
}
