import "@/app/(blog)/blog.css";
import { AdPixTag } from "@/components/AdPixTag";
import "katex/dist/katex.min.css";
import BlogHeader from "@/components/blog/blog-header";
import BlogFooter from "@/components/blog/blog-footer";
import { ThemeProvider } from "@/components/agent/theme-provider";

export default function BlogLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <AdPixTag />
      <BlogHeader />
      <main className="flex-1 min-w-0 w-full overflow-x-hidden">{children}</main>
      <BlogFooter />
    </ThemeProvider>
  );
}
