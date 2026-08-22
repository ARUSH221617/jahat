import type { Metadata } from "next";
import "@/app/globals.css";
import { Toaster } from "@/components/ui/toaster";
import Navigation from "@/components/navigation";
import Footer from "@/components/footer";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "https://jahatedu.ir"),
  title: "ثبت‌نام | مؤسسه آموزشی جهت",
  description: "عضویت و ایجاد حساب کاربری در مؤسسه آموزشی جهت",
  keywords: [
    "جهت",
    "ثبت نام در جهت",
    "مؤسسه آموزشی جهت",
    "آموزش ریاضی متوسطه اول",
    "سیستم مطالعه مفهومی",
  ],
  alternates: {
    canonical: "/register",
  },
  authors: [{ name: "مؤسسه آموزشی جهت" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "ثبت‌نام در مؤسسه آموزشی جهت",
    description:
      "عضویت و ایجاد حساب کاربری در مؤسسه آموزشی جهت، شتاب‌دهنده یادگیری و آموزش مفهومی ریاضی.",
    type: "website",
    siteName: "مؤسسه آموزشی جهت",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: "ثبت‌نام در مؤسسه آموزشی جهت",
    description:
      "عضویت و ایجاد حساب کاربری در مؤسسه آموزشی جهت، شتاب‌دهنده یادگیری و آموزش مفهومی ریاضی.",
  },
};

export default function RegisterLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "مؤسسه آموزشی جهت",
    url: "https://jahatedu.ir",
    logo: "https://jahatedu.ir/images/logo-icon-jahat.png",
    description: "Official online platform for Jahat Educational Institute.",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Khorramshahr",
      addressRegion: "Khuzestan",
      addressCountry: "IR",
    },
    sameAs: [
      "https://facebook.com/jahat",
      "https://twitter.com/jahat",
      "https://instagram.com/jahat",
    ],
  };

  return (
    <html
      lang="fa"
      dir="rtl"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        className={`antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        <Navigation />
        <main className="flex-1">{children}</main>
        <Footer />
        <Toaster />
      </body>
    </html>
  );
}
