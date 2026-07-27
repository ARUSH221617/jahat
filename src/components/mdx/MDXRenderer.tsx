import React from 'react';
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import Mermaid from './Mermaid';

interface MDXRendererProps {
  content: string;
}

const components = {
  pre: ({ children, ...props }: any) => {
    if (React.isValidElement(children)) {
      const childProps = children.props as any;
      if (childProps && childProps.className === 'language-mermaid') {
        const chart = String(childProps.children || '').trim();
        return <Mermaid chart={chart} />;
      }
    }
    return <pre {...props}>{children}</pre>;
  },
  code: ({ className, children, ...props }: any) => {
    if (className === 'language-mermaid') {
      const chart = String(children || '').trim();
      return <Mermaid chart={chart} />;
    }
    return <code className={className} {...props}>{children}</code>;
  },
};

export function MDXRenderer({ content }: MDXRendererProps) {
  return (
    <MDXRemote
      source={content}
      components={components}
      options={{
        mdxOptions: {
          remarkPlugins: [remarkMath],
          rehypePlugins: [rehypeKatex],
        },
      }}
    />
  );
}

export default MDXRenderer;
