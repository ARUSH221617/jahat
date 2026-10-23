"use client";

import {
  type ComponentProps,
  type ReactNode,
  isValidElement,
  memo,
  useEffect,
  useRef,
} from "react";
import { Streamdown } from "streamdown";
import { cn, getTextDirection } from "@/lib/utils";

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
};

export const Response = memo(
  ({ className, components, children, ...props }: ResponseProps) => {
    const containerRef = useRef<HTMLDivElement>(null);

    // Auto-detect direction on all block elements during streaming / DOM updates
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const blocks = el.querySelectorAll<HTMLElement>(
        "p, h1, h2, h3, h4, h5, h6, li, blockquote"
      );
      blocks.forEach((item) => {
        if (item.closest("pre") || item.closest(".katex")) return;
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
        if (list.closest("pre") || list.closest(".katex")) return;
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
    }, [children]);

    return (
      <div ref={containerRef} className="size-full">
        <Streamdown
          className={cn(
            "size-full text-start leading-relaxed bidi-auto [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_code]:whitespace-pre-wrap [&_code]:wrap-break-word [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:text-left [&_pre]:[direction:ltr] [&_p]:my-2",
            className
          )}
          components={{
            ...bidiComponents,
            ...components,
          }}
          dir="auto"
          {...props}
        >
          {children}
        </Streamdown>
      </div>
    );
  },
  (prevProps, nextProps) => prevProps.children === nextProps.children
);

Response.displayName = "Response";
