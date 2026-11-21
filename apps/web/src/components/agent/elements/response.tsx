"use client";

import {
  type ComponentProps,
  type ReactNode,
  isValidElement,
  memo,
  useEffect,
  useRef,
  useMemo,
} from "react";
import { Streamdown } from "streamdown";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import { cn, getTextDirection } from "@/lib/utils";
import { SvgViewer } from "./svg-viewer";
import { ChartViewer } from "./chart-viewer";
import { MathRenderer } from "./math-renderer";
import { remarkNormalizeMathDigits } from "@/lib/markdown/normalize-math";

const defaultRemarkPlugins = [
  remarkGfm,
  [remarkMath, { singleDollarTextMath: true }],
  remarkNormalizeMathDigits,
];
const defaultMathRehypePlugins = [
  [
    rehypeKatex,
    {
      output: "htmlAndMathml",
      throwOnError: false,
    },
  ],
];

/**
 * Normalizes LaTeX math expressions and Markdown table blocks into standard formats:
 * 1. Fenced ```math or ```latex code blocks -> $$ ... $$
 * 2. LaTeX display math \[ ... \] -> $$ ... $$
 * 3. LaTeX inline math \( ... \) -> $ ... $
 * 4. Ensures Markdown tables directly adjacent to preceding text have a blank line separator
 *    so GFM parser recognizes them as block tables.
 * Leaves non-math fenced code blocks untouched.
 */
export function normalizeLatex(text: string): string {
  if (!text) return "";

  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part) => {
      if (/^```(?:math|latex)\s*\n/i.test(part)) {
        const math = part
          .replace(/^```(?:math|latex)\s*\n/i, "")
          .replace(/\n?```$/g, "");
        return `\n\n$$\n${math.trim()}\n$$\n\n`;
      }

      if (part.startsWith("```")) {
        return part;
      }

      let res = part;
      res = res.replace(
        /\\\[([\s\S]*?)\\\]/g,
        (_, math) => `\n\n$$\n${math.trim()}\n$$\n\n`
      );
      res = res.replace(
        /\\\(([\s\S]*?)\\\)/g,
        (_, math) => `$${math.trim()}$`
      );
      // Ensure tables preceded by text have an empty line before them so GFM parses them as block tables
      res = res.replace(/([^\n])\n(\|[^\n]+\|\r?\n\|[\s:-|-]+\|)/g, "$1\n\n$2");
      return res;
    })
    .join("");
}

type ResponseProps = ComponentProps<typeof Streamdown>;

function getChildrenText(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number") {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(getChildrenText).join("");
  }
  if (isValidElement(children) && (children.props as any)?.children) {
    return getChildrenText((children.props as any).children);
  }
  return "";
}

const bidiComponents: ComponentProps<typeof Streamdown>["components"] = {
  p: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <p
        dir={dir}
        className={cn(
          "my-2 leading-relaxed [unicode-bidi:plaintext]",
          dir === "rtl" ? "text-right" : "text-left",
          className
        )}
        {...props}
      >
        {children}
      </p>
    );
  },
  h1: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <h1
        dir={dir}
        className={cn(
          "font-bold text-2xl my-3 [unicode-bidi:plaintext]",
          dir === "rtl" ? "text-right" : "text-left",
          className
        )}
        {...props}
      >
        {children}
      </h1>
    );
  },
  h2: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <h2
        dir={dir}
        className={cn(
          "font-bold text-xl my-3 [unicode-bidi:plaintext]",
          dir === "rtl" ? "text-right" : "text-left",
          className
        )}
        {...props}
      >
        {children}
      </h2>
    );
  },
  h3: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <h3
        dir={dir}
        className={cn(
          "font-semibold text-lg my-2.5 [unicode-bidi:plaintext]",
          dir === "rtl" ? "text-right" : "text-left",
          className
        )}
        {...props}
      >
        {children}
      </h3>
    );
  },
  h4: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <h4
        dir={dir}
        className={cn(
          "font-semibold text-base my-2 [unicode-bidi:plaintext]",
          dir === "rtl" ? "text-right" : "text-left",
          className
        )}
        {...props}
      >
        {children}
      </h4>
    );
  },
  h5: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <h5
        dir={dir}
        className={cn(
          "font-semibold text-base my-2 [unicode-bidi:plaintext]",
          dir === "rtl" ? "text-right" : "text-left",
          className
        )}
        {...props}
      >
        {children}
      </h5>
    );
  },
  h6: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <h6
        dir={dir}
        className={cn(
          "font-medium text-sm my-1.5 [unicode-bidi:plaintext]",
          dir === "rtl" ? "text-right" : "text-left",
          className
        )}
        {...props}
      >
        {children}
      </h6>
    );
  },
  ul: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <ul
        dir={dir}
        className={cn(
          "list-disc my-2",
          dir === "rtl" ? "text-right pr-6 pl-0" : "text-left pl-6 pr-0",
          className
        )}
        {...props}
      >
        {children}
      </ul>
    );
  },
  ol: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <ol
        dir={dir}
        className={cn(
          "list-decimal my-2",
          dir === "rtl" ? "text-right pr-6 pl-0" : "text-left pl-6 pr-0",
          className
        )}
        {...props}
      >
        {children}
      </ol>
    );
  },
  li: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <li
        dir={dir}
        className={cn(
          "my-1 [unicode-bidi:plaintext]",
          dir === "rtl" ? "text-right" : "text-left",
          className
        )}
        {...props}
      >
        {children}
      </li>
    );
  },
  blockquote: ({ children, className, ...props }: any) => {
    const text = getChildrenText(children);
    const dir = getTextDirection(text);
    return (
      <blockquote
        dir={dir}
        className={cn(
          "my-2 text-muted-foreground italic [unicode-bidi:plaintext]",
          dir === "rtl"
            ? "text-right border-r-4 border-muted-foreground/30 pr-3.5 pl-0"
            : "text-left border-l-4 border-muted-foreground/30 pl-3.5 pr-0",
          className
        )}
        {...props}
      >
        {children}
      </blockquote>
    );
  },
  pre: ({ children, className, ...props }: any) => {
    if (isValidElement(children)) {
      const codeProps = children.props as any;
      const match = /language-(\w+)/.exec(codeProps?.className || "");
      const lang = match ? match[1].toLowerCase() : "";
      const rawText = getChildrenText(codeProps?.children || "").trim();

      if (
        lang === "mermaid" ||
        lang === "math" ||
        lang === "latex" ||
        lang === "svg" ||
        (lang === "xml" && rawText.startsWith("<svg"))
      ) {
        return <>{children}</>;
      }
    }

    return (
      <pre
        dir="ltr"
        className={cn(
          "my-3 overflow-x-auto rounded-lg border border-border bg-muted/50 p-3 text-left font-mono text-xs",
          className
        )}
        {...props}
      >
        {children}
      </pre>
    );
  },
  code: ({ node, inline, className, children, ...props }: any) => {
    const match = /language-(\w+)/.exec(className || "");
    const language = match ? match[1].toLowerCase() : "";
    const codeContent = getChildrenText(children).replace(/\n$/, "");

    if (!inline && language === "mermaid") {
      return <ChartViewer code={codeContent} />;
    }

    if (!inline && (language === "math" || language === "latex")) {
      return <MathRenderer code={codeContent} />;
    }

    if (
      !inline &&
      (language === "svg" || (language === "xml" && codeContent.trim().startsWith("<svg")))
    ) {
      return <SvgViewer svg={codeContent} />;
    }

    if (inline && (language === "math" || language === "latex")) {
      return <MathRenderer code={codeContent} inline={true} />;
    }

    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  table: ({ children, className, ...props }: any) => (
    <div className="my-4 overflow-x-auto rounded-xl border border-border bg-card shadow-xs">
      <table className={cn("w-full text-sm border-collapse text-start", className)} {...props}>
        {children}
      </table>
    </div>
  ),
  thead: ({ children, className, ...props }: any) => (
    <thead className={cn("bg-muted/60", className)} {...props}>
      {children}
    </thead>
  ),
  tbody: ({ children, className, ...props }: any) => (
    <tbody className={cn("divide-y divide-border/40", className)} {...props}>
      {children}
    </tbody>
  ),
  tr: ({ children, className, ...props }: any) => (
    <tr className={cn("border-b border-border/40 transition-colors hover:bg-muted/30", className)} {...props}>
      {children}
    </tr>
  ),
  th: ({ children, className, ...props }: any) => (
    <th
      className={cn(
        "border-b border-border bg-muted/60 px-4 py-2.5 text-start font-semibold text-foreground whitespace-nowrap",
        className
      )}
      {...props}
    >
      {children}
    </th>
  ),
  td: ({ children, className, ...props }: any) => (
    <td
      className={cn("border-b border-border/40 px-4 py-2.5 text-start", className)}
      {...props}
    >
      {children}
    </td>
  ),
};

export const Response = memo(
  ({ className, components, children, ...props }: ResponseProps) => {
    const containerRef = useRef<HTMLDivElement>(null);

    const normalizedContent = useMemo(() => {
      if (typeof children === "string") {
        return normalizeLatex(children);
      }
      return children;
    }, [children]);

    const mergedRemarkPlugins = useMemo(() => {
      return [
        ...defaultRemarkPlugins,
        ...((props.remarkPlugins as any[]) || []),
      ];
    }, [props.remarkPlugins]);

    const mergedRehypePlugins = useMemo(() => {
      return [
        ...defaultMathRehypePlugins,
        ...((props.rehypePlugins as any[]) || []),
      ];
    }, [props.rehypePlugins]);

    // Auto-detect direction on all block elements during streaming / DOM updates
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const blocks = el.querySelectorAll<HTMLElement>(
        "p, h1, h2, h3, h4, h5, h6, li, blockquote"
      );
      blocks.forEach((item) => {
        if (
          item.closest("pre") ||
          item.closest(".katex") ||
          item.closest(".katex-display")
        )
          return;
        const dir = getTextDirection(item.textContent || "");
        item.setAttribute("dir", dir);
        if (dir === "ltr") {
          item.style.direction = "ltr";
          item.style.textAlign = "left";
        } else {
          item.style.direction = "rtl";
          item.style.textAlign = "right";
        }
      });

      const lists = el.querySelectorAll<HTMLElement>("ul, ol");
      lists.forEach((list) => {
        if (
          list.closest("pre") ||
          list.closest(".katex") ||
          list.closest(".katex-display")
        )
          return;
        const dir = getTextDirection(list.textContent || "");
        list.setAttribute("dir", dir);
        if (dir === "ltr") {
          list.style.direction = "ltr";
          list.style.textAlign = "left";
          list.style.paddingLeft = "1.5rem";
          list.style.paddingRight = "0";
        } else {
          list.style.direction = "rtl";
          list.style.textAlign = "right";
          list.style.paddingRight = "1.5rem";
          list.style.paddingLeft = "0";
        }
      });
    }, [normalizedContent]);

    const mergedComponents = useMemo(
      () => ({
        ...bidiComponents,
        ...components,
      }),
      [components]
    );

    return (
      <div ref={containerRef} className="size-full" dir="auto">
        <Streamdown
          className={cn(
            "size-full text-start leading-relaxed bidi-auto [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_code]:whitespace-pre-wrap [&_code]:wrap-break-word [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:text-left [&_pre]:[direction:ltr] [&_p]:my-2",
            className
          )}
          components={mergedComponents}
          remarkPlugins={mergedRemarkPlugins}
          rehypePlugins={mergedRehypePlugins}
          {...props}
        >
          {normalizedContent}
        </Streamdown>
      </div>
    );
  },
  (prevProps, nextProps) => prevProps.children === nextProps.children
);

Response.displayName = "Response";
