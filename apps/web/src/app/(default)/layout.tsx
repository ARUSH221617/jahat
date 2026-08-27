import type { Metadata } from "next";
import "@/app/globals.css";
import { Toaster } from "@/components/ui/toaster";
import Navigation from "@/components/navigation";
import Footer from "@/components/footer";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://jahatedu.ir'),
  title: {
    default: "مؤسسه آموزشی جهت | شتاب‌دهنده یادگیری و آموزش مفهومی ریاضی",
    template: "%s | مؤسسه آموزشی جهت",
  },
  description:
    "مؤسسه آموزشی جهت؛ شتاب‌دهنده قدرتمند یادگیری بهتر و رشد دانش‌آموز. آموزش مفهومی و ریشه‌ای ریاضی متوسطه اول (هفتم، هشتم، نهم) و سیستم مطالعه مفهومی برای دانش‌آموزان و همراهی والدین.",
  keywords: [
    "مؤسسه آموزشی جهت",
    "جهت",
    "آموزش ریاضی متوسطه اول",
    "آموزش ریاضی هفتم",
    "آموزش ریاضی هشتم",
    "آموزش ریاضی نهم",
    "سیستم مطالعه مفهومی",
    "یادگیری مفهومی",
    "آموزش انیمیشنی ریاضی",
    "روش مطالعه درست",
    "شتاب دهنده تحصیلی",
    "مشاوره تحصیلی دانش‌آموز",
    "راهنمای والدین تحصیلی",
  ],
  alternates: {
    canonical: '/',
  },
  authors: [{ name: "مؤسسه آموزشی جهت" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "مؤسسه آموزشی جهت | شتاب‌دهنده یادگیری و رشد دانش‌آموز",
    description:
      "یادگیری در جهت یعنی فهمیدن، نه حفظ کردن. آموزش مفهومی ریاضی پایه‌های هفتم، هشتم و نهم و سیستم مطالعه هدفمند.",
    type: "website",
    siteName: "مؤسسه آموزشی جهت",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: "مؤسسه آموزشی جهت | مسیر درست یادگیری",
    description:
      "شتاب‌دهنده آموزش مفهومی ریاضی متوسطه اول و سیستم مطالعه مفهومی دانش‌آموزان.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "name": "مؤسسه آموزشی جهت",
    "alternateName": "Jahat Educational Institute",
    "url": "https://jahatedu.ir",
    "logo": "https://jahatedu.ir/images/logo-icon-jahat.png",
    "description": "شتاب‌دهنده قدرتمند آموزشی برای یادگیری بهتر و رشد دانش‌آموزان متوسطه اول، آموزش مفهومی ریاضی و سیستم مطالعه.",
    "slogan": "با جهت، برای موفقیت جهت بگیر",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Khorramshahr",
      "addressRegion": "Khuzestan",
      "addressCountry": "IR"
    },
    "sameAs": [
      "https://facebook.com/jahat",
      "https://twitter.com/jahat",
      "https://instagram.com/jahat"
    ]
  };

  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning data-scroll-behavior="smooth">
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
