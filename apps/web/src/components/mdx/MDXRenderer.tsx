"use client";

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import katex from 'katex';
import sanitizeHtml from 'sanitize-html';
import Mermaid from './Mermaid';
import AdmonitionCallout from './AdmonitionCallout';
import { normalizeMarkdown } from '@/lib/markdown/normalize-markdown';
import { normalizeMathDigits, remarkNormalizeMathDigits } from '@/lib/markdown/normalize-math';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import {
  oneDark,
} from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check } from 'lucide-react';

interface MDXRendererProps {
  content: string;
}

function CodeHighlightBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative my-6 rounded-2xl overflow-hidden border border-neutral-800 bg-[#1e1e1e] shadow-md font-mono text-xs" dir="ltr">
      <div className="flex items-center justify-between px-4 py-2 bg-neutral-900/90 border-b border-neutral-800 text-neutral-400 text-[11px]">
        <span className="uppercase font-bold tracking-wider text-neutral-300">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-800/80 hover:bg-neutral-700 text-neutral-300 transition text-[11px] font-sans"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>کپی شد</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>کپی</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto">
        <SyntaxHighlighter
          language={language || 'text'}
          style={oneDark}
          customStyle={{
            margin: 0,
            padding: '1.25rem',
            fontSize: '0.85rem',
            background: 'transparent',
            lineHeight: '1.6',
          }}
          codeTagProps={{
            style: {
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
            },
          }}
        >
          {code}
        </SyntaxHighlighter>
      </div>
    </div>
  );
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
    const html = katex.renderToString(normalizeMathDigits(code), { displayMode: !inline, throwOnError: false });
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

function extractTextFromChildren(children: any): string {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  if (Array.isArray(children)) {
    return children.map(extractTextFromChildren).join('');
  }
  if (React.isValidElement(children)) {
    return extractTextFromChildren((children.props as any)?.children);
  }
  return '';
}

function detectCodeLanguage(className?: string, text?: string): string {
  const match = /language-(\w+)/.exec(className || '');
  if (match) return match[1];

  if (!text) return 'text';
  const trimmed = text.trim();
  if (trimmed.startsWith('git ') || trimmed.startsWith('npm ') || trimmed.startsWith('pnpm ') || trimmed.startsWith('pip ') || trimmed.startsWith('docker ') || trimmed.startsWith('curl ') || trimmed.startsWith('cd ') || trimmed.startsWith('python') || trimmed.startsWith('node ')) {
    return 'bash';
  }
  if (trimmed.startsWith('import ') || trimmed.startsWith('def ') || trimmed.startsWith('class ') || trimmed.includes('print(')) {
    return 'python';
  }
  if (trimmed.startsWith('const ') || trimmed.startsWith('let ') || trimmed.startsWith('function ') || trimmed.includes('=>')) {
    return 'javascript';
  }
  return 'text';
}

const markdownComponents = {
  pre: ({ children, className, ...props }: any) => {
    if (React.isValidElement(children)) {
      const childProps = children.props as any;
      const childClassName = childProps?.className || '';
      if (childClassName.includes('language-mermaid') || childClassName.includes('language-math') || childClassName.includes('language-latex')) {
        return <>{children}</>;
      }
    }

    const rawText = extractTextFromChildren(children).replace(/^`+|`+$/g, '').trim();
    if (rawText) {
      const lang = detectCodeLanguage(className, rawText);
      return <CodeHighlightBlock language={lang} code={rawText} />;
    }

    return (
      <pre
        dir="ltr"
        className={`text-left font-mono my-4 overflow-x-auto p-4 rounded-xl bg-neutral-900 text-neutral-100 ${className || ''}`}
        {...props}
      >
        {children}
      </pre>
    );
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
      return (
        <CodeHighlightBlock
          language={match[1]}
          code={String(children).replace(/\n$/, '')}
        />
      );
    }
    const isMultiLine = typeof children === 'string' && children.includes('\n');
    if (isMultiLine) {
      return (
        <CodeHighlightBlock
          language={detectCodeLanguage(className, String(children))}
          code={String(children).replace(/\n$/, '')}
        />
      );
    }
    return (
      <code
        dir="ltr"
        className="font-mono text-left inline-block px-1.5 py-0.5 rounded-md bg-muted text-[0.875em] text-foreground"
        {...props}
      >
        {children}
      </code>
    );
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
    // Only bypass ReactMarkdown if the entire content is an explicit full HTML document, sanitized for safety
    if (
      (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) &&
      trimmed.endsWith('</html>')
    ) {
      const cleanHtml = sanitizeHtml(content, {
        allowedTags: sanitizeHtml.defaults.allowedTags.concat([
          'html', 'head', 'body', 'style', 'img', 'svg', 'path', 'div', 'span', 'bdi',
        ]),
        allowedAttributes: {
          ...sanitizeHtml.defaults.allowedAttributes,
          '*': ['class', 'style', 'dir', 'id', 'title'],
          img: ['src', 'alt', 'width', 'height', 'loading'],
          svg: ['viewBox', 'width', 'height', 'fill', 'stroke', 'xmlns'],
          path: ['d', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'],
          a: ['href', 'target', 'rel'],
        },
        allowedSchemes: ['http', 'https', 'mailto', 'tel'],
        allowedSchemesByTag: {
          img: ['http', 'https', 'data'],
        },
      });
      return <div dangerouslySetInnerHTML={{ __html: cleanHtml }} />;
    }

    // Normalize markdown to heal bare diagrams, unescape syntax and format admonitions
    const normalizedContent = normalizeMarkdown(content, { transformAdmonitions: true });

    return (
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm, remarkNormalizeMathDigits]}
        rehypePlugins={[rehypeKatex, rehypeRaw]}
        components={markdownComponents}
      >
        {normalizedContent}
      </ReactMarkdown>
    );
  } catch {
    const fallbackClean = sanitizeHtml(content, {
      allowedTags: sanitizeHtml.defaults.allowedTags.concat(['div', 'span', 'bdi']),
      allowedAttributes: {
        '*': ['class', 'dir'],
        a: ['href', 'target', 'rel'],
      },
      allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    });
    return <div dangerouslySetInnerHTML={{ __html: fallbackClean }} />;
  }
}

export default MDXRenderer;
