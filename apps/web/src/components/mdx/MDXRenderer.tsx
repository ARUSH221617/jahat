import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import katex from 'katex';
import Mermaid from './Mermaid';
import AdmonitionCallout from './AdmonitionCallout';
import { normalizeMarkdown } from '@/lib/markdown/normalize-markdown';

interface MDXRendererProps {
  content: string;
}

const parseMeta = (metaStr: string) => {
  const isInline = (metaStr || '').includes('inline');
  let align: 'left' | 'center' | 'right' = 'center';
  if ((metaStr || '').includes('align-left')) align = 'left';
  if ((metaStr || '').includes('align-right')) align = 'right';
  return { isInline, align };
};

const MathRenderer = ({ code, inline, align }: { code: string; inline?: boolean; align?: 'left' | 'center' | 'right' }) => {
  const cn = (...classes: any[]) => classes.filter(Boolean).join(' ');
  try {
    const html = katex.renderToString(code, { displayMode: !inline, throwOnError: false });
    if (inline) {
      const alignClass = align === 'left' ? 'text-left justify-start' : align === 'right' ? 'text-right justify-end' : 'text-center justify-center';
      return <span dir="ltr" dangerouslySetInnerHTML={{ __html: html }} className={cn("inline-flex items-center my-1 mx-1", alignClass)} />;
    }
    const alignClass = align === 'left' ? 'text-left justify-start' : align === 'right' ? 'text-right justify-end' : 'text-center justify-center';
    return <div dir="ltr" className={cn("my-6 overflow-auto w-full flex", alignClass)} dangerouslySetInnerHTML={{ __html: html }} />;
  } catch {
    return <pre dir="ltr" className="text-red-500">{code}</pre>;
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
  code: ({ className, children, node, ...props }: any) => {
    const match = /language-(\w+)/.exec(className || '');
    if (match) {
      if (match[1] === 'mermaid') {
        return <Mermaid chart={String(children).trim()} />;
      }
      if (match[1] === 'math' || match[1] === 'latex') {
        const metaStr = (node?.properties?.metastring as string) ||
                        (node?.properties?.meta as string) ||
                        (node?.data?.meta as string) ||
                        (node?.meta as string) ||
                        (props as any).metastring ||
                        (props as any).meta ||
                        '';
        const { isInline, align } = parseMeta(metaStr);
        return <MathRenderer code={String(children).trim()} inline={isInline} align={align} />;
      }
    }
    return <code className={className} {...props}>{children}</code>;
  },
  div: ({ className, children, ...props }: any) => {
    if (
      className === 'admonition-callout' ||
      (props['data-type'] && ['tip', 'note', 'info', 'warning', 'danger', 'caution'].includes(String(props['data-type']).toLowerCase()))
    ) {
      return (
        <AdmonitionCallout type={props['data-type']} title={props['data-title']}>
          {children}
        </AdmonitionCallout>
      );
    }
    return <div className={className} {...props}>{children}</div>;
  },
  a: ({ href, children, ...props }: any) => {
    const isInternal = href && (href.startsWith('/') || href.startsWith('#'));
    return (
      <a
        href={href}
        className="text-primary font-semibold underline underline-offset-4 hover:opacity-80 transition-opacity"
        {...(!isInternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        {...props}
      >
        {children}
      </a>
    );
  },
  table: ({ children, ...props }: any) => (
    <div className="overflow-x-auto my-6 rounded-lg border border-neutral-200 dark:border-neutral-800 shadow-xs">
      <table className="w-full text-sm text-right border-collapse" {...props}>
        {children}
      </table>
    </div>
  ),
  thead: ({ children, ...props }: any) => (
    <thead className="bg-neutral-100/80 dark:bg-neutral-800/80 text-foreground font-semibold border-b border-neutral-200 dark:border-neutral-700" {...props}>
      {children}
    </thead>
  ),
  th: ({ children, ...props }: any) => (
    <th className="px-4 py-3 font-bold border-x first:border-r-0 last:border-l-0 border-neutral-200/60 dark:border-neutral-700/60" {...props}>
      {children}
    </th>
  ),
  td: ({ children, ...props }: any) => (
    <td className="px-4 py-2.5 border-t border-x first:border-r-0 last:border-l-0 border-neutral-200/60 dark:border-neutral-700/60 text-foreground/90" {...props}>
      {children}
    </td>
  ),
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
  img: ({ src, alt, ...props }: any) => {
    if (!src) return null;

    let align = 'center';
    let border = 'none';
    let rounded = 'none';
    let shadow = 'none';
    let inline = false;

    try {
      const url = new URL(src, 'http://dummy.com');
      align = url.searchParams.get('align') || 'center';
      border = url.searchParams.get('border') || 'none';
      rounded = url.searchParams.get('rounded') || 'none';
      shadow = url.searchParams.get('shadow') || 'none';
      inline = url.searchParams.get('inline') === 'true';
    } catch (e) {
      // Fallback
    }

    const borderClasses: Record<string, string> = {
      none: '',
      thin: 'border border-gray-200 dark:border-neutral-800',
      medium: 'border-2 border-gray-300 dark:border-neutral-700',
      thick: 'border-4 border-gray-400 dark:border-neutral-600',
    };

    const roundedClasses: Record<string, string> = {
      none: '',
      sm: 'rounded-sm',
      md: 'rounded-md',
      lg: 'rounded-lg',
      full: 'rounded-full',
    };

    const shadowClasses: Record<string, string> = {
      none: '',
      sm: 'shadow-xs',
      md: 'shadow-sm',
      lg: 'shadow-md',
      xl: 'shadow-lg',
    };

    const alignContainerClasses: Record<string, string> = {
      left: 'justify-start',
      center: 'justify-center',
      right: 'justify-end',
    };

    const imgClass = [
      borderClasses[border] || '',
      roundedClasses[rounded] || '',
      shadowClasses[shadow] || '',
      inline ? 'inline-block my-0 mx-1' : 'block my-4',
    ].filter(Boolean).join(' ');

    const imageElement = (
      <img
        src={src}
        alt={alt || ''}
        className={imgClass}
        style={{ maxWidth: '100%', height: 'auto' }}
        {...props}
      />
    );

    if (inline) {
      return imageElement;
    }

    const containerClass = `flex w-full ${alignContainerClasses[align] || 'justify-center'} my-4`;
    return <div className={containerClass} dir="ltr" style={{ display: 'flex' }}>{imageElement}</div>;
  },
};

export function MDXRenderer({ content }: MDXRendererProps) {
  try {
    if (!content || typeof content !== 'string') {
      return null;
    }

    const trimmed = content.trim();
    // Only bypass ReactMarkdown if the entire content is an explicit full HTML document
    if (
      (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) &&
      trimmed.endsWith('</html>')
    ) {
      return <div dangerouslySetInnerHTML={{ __html: content }} />;
    }

    // Normalize markdown to heal bare diagrams, unescape syntax and format admonitions
    const normalizedContent = normalizeMarkdown(content, { transformAdmonitions: true });

    return (
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[rehypeKatex, rehypeRaw]}
        components={markdownComponents}
      >
        {normalizedContent}
      </ReactMarkdown>
    );
  } catch {
    return <div dangerouslySetInnerHTML={{ __html: content }} />;
  }
}

export default MDXRenderer;
