import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const certificates = await db.certificate.findMany({
      where: {
        userId: session.user.id,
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

    return NextResponse.json(formattedCertificates);
  } catch (error) {
    console.error("Error fetching user certificates:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
