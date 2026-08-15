import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import SettingsClient from "./settings-client";

export default async function SettingsPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/login");
  }

  // Load user data directly from the DB on the server
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      mobile: true,
      avatar: true,
    },
  });

  const initialData = {
    name: user?.name || "",
    mobile: user?.mobile || "",
    avatar: user?.avatar || "",
  };

  return (
    <>
      <title>تنظیمات پروفایل | جهت</title>
      <SettingsClient initialData={initialData} />
    </>
  );
}
