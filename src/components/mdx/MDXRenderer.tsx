import React from 'react';
import { compileMDX } from 'next-mdx-remote/rsc';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import katex from 'katex';
import Mermaid from './Mermaid';

interface MDXRendererProps {
  content: string;
}

const MathRenderer = ({ code }: { code: string }) => {
  try {
    const html = katex.renderToString(code, { displayMode: true, throwOnError: false });
    return <div dangerouslySetInnerHTML={{ __html: html }} className="my-6 overflow-auto text-center" />;
  } catch {
    return <pre className="text-red-500">{code}</pre>;
  }
};

const mdxComponents = {
  pre: ({ children, ...props }: any) => {
    if (React.isValidElement(children)) {
      const childProps = children.props as any;
      if (childProps) {
        if (childProps.className === 'language-mermaid') {
          const chart = String(childProps.children || '').trim();
          return <Mermaid chart={chart} />;
        }
        if (childProps.className === 'language-math' || childProps.className === 'language-latex') {
          const code = String(childProps.children || '').trim();
          return <MathRenderer code={code} />;
        }
      }
    }
    return <pre {...props}>{children}</pre>;
  },
  code: ({ className, children, ...props }: any) => {
    if (className === 'language-mermaid') {
      const chart = String(children || '').trim();
      return <Mermaid chart={chart} />;
    }
    if (className === 'language-math' || className === 'language-latex') {
      const code = String(children || '').trim();
      return <MathRenderer code={code} />;
    }
    return <code className={className} {...props}>{children}</code>;
  },
};

/**
 * Renders blog content with LaTeX and Mermaid support.
 * Uses compileMDX to catch parse errors at compile time.
 * Falls back to raw HTML rendering for legacy content that
 * was stored as HTML and cannot be compiled as MDX.
 */
export async function MDXRenderer({ content }: MDXRendererProps) {
  try {
    const { content: compiled } = await compileMDX({
      source: content,
      components: mdxComponents,
      options: {
        mdxOptions: {
          remarkPlugins: [remarkMath],
          rehypePlugins: [rehypeKatex],
        },
      },
    });
    return <>{compiled}</>;
  } catch {
    // Content could not be parsed as MDX (likely legacy HTML), render as-is
    return <div dangerouslySetInnerHTML={{ __html: content }} />;
  }
}

export default MDXRenderer;
