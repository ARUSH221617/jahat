import Navigation from "@/components/navigation";
import Footer from "@/components/footer";
import { JsonLd } from "@/components/seo/JsonLd";

export default function DefaultLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <JsonLd />
      <Navigation />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
