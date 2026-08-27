import { redirect } from "next/navigation";

export default function MediaApprovalsRedirectPage() {
  redirect("/admin/media/requests");
}
