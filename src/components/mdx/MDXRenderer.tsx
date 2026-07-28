import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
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

const markdownComponents = {
  pre: ({ children, ...props }: any) => {
    if (React.isValidElement(children)) {
      const childProps = children.props as any;
      const className = childProps?.className || '';
      if (className.includes('language-mermaid') || className.includes('language-math') || className.includes('language-latex')) {
        return <>{children}</>;
      }
    }
    return <pre {...props}>{children}</pre>;
  },
  code: ({ className, children, ...props }: any) => {
    const match = /language-(\w+)/.exec(className || '');
    if (match) {
      if (match[1] === 'mermaid') {
        return <Mermaid chart={String(children).trim()} />;
      }
      if (match[1] === 'math' || match[1] === 'latex') {
        return <MathRenderer code={String(children).trim()} />;
      }
    }
    return <code className={className} {...props}>{children}</code>;
  },
  ul: ({ children, ...props }: any) => (
    <ul className="list-disc list-outside ps-6 my-4 space-y-2 marker:text-primary/70" {...props}>
      {children}
    </ul>
  ),
  ol: ({ children, ...props }: any) => (
    <ol className="list-decimal list-outside ps-6 my-4 space-y-2 marker:text-primary/70" {...props}>
      {children}
    </ol>
  ),
  li: ({ className, children, ...props }: any) => {
    const isTask = className?.includes('task-list-item') || 
      (React.isValidElement(children) && (children as any).props?.type === 'checkbox') ||
      (Array.isArray(children) && children.some(c => React.isValidElement(c) && (c as any).props?.type === 'checkbox'));
    return (
      <li 
        className={isTask ? 'list-none -ms-4 my-1.5 flex items-center gap-2' : 'my-1.5 leading-relaxed'} 
        {...props}
      >
        {children}
      </li>
    );
  },
  input: ({ className, type, checked, disabled, ...props }: any) => {
    if (type === 'checkbox') {
      return (
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary accent-primary cursor-default"
          readOnly
          {...props}
        />
      );
    }
    return <input type={type} className={className} {...props} />;
  },
};

export function MDXRenderer({ content }: MDXRendererProps) {
  try {
    const trimmed = content.trim();
    if (trimmed.startsWith('<') && trimmed.endsWith('>')) {
      return <div dangerouslySetInnerHTML={{ __html: content }} />;
    }

    return (
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[rehypeKatex, rehypeRaw]}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    );
  } catch {
    return <div dangerouslySetInnerHTML={{ __html: content }} />;
  }
}

export default MDXRenderer;
