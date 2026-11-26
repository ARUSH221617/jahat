import "@/app/(blog)/blog.css";
import { AdPixTag } from "@/components/AdPixTag";
import "katex/dist/katex.min.css";
import BlogHeader from "@/components/blog/blog-header";
import BlogFooter from "@/components/blog/blog-footer";
import { BlogThemeProvider } from "@/components/blog/blog-theme-provider";

export default function BlogLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <BlogThemeProvider defaultTheme="system">
      <AdPixTag />
      <BlogHeader />
      <main className="flex-1 min-w-0 w-full overflow-x-hidden">{children}</main>
      <BlogFooter />
    </BlogThemeProvider>
  );
}
