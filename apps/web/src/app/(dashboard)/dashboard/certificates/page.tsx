import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import CertificatesClient from "./certificates-client";

export default async function CertificatesPage() {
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
    },
  });

  const userName = user?.name || "کاربر جهت";

  // Load certificates directly from DB on the server
  const certificates = await db.certificate.findMany({
    where: {
      userId,
      status: "valid",
    },
    include: {
      course: {
        include: {
          product: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const formattedCertificates = certificates.map((cert) => {
    const dateObj = new Date(cert.createdAt);
    const faDate = dateObj.toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    return {
      id: cert.id,
      courseTitle: cert.course.product.title,
      date: faDate,
      grade: "عالی",
      code: cert.certificateNo,
    };
  });

  return (
    <>
      <title>مدارک و گواهی‌نامه‌ها | جهت</title>
      <CertificatesClient certificates={formattedCertificates} userName={userName} />
    </>
  );
}
