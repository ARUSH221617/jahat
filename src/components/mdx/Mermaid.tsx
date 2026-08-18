'use client';

import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';

// Initialize mermaid.
// Using default theme, and startOnLoad: false since we'll run it manually.
mermaid.initialize({
  startOnLoad: false,
  theme: 'default',
  securityLevel: 'loose',
});

interface MermaidProps {
  chart?: string;
  children?: string;
}

export const Mermaid: React.FC<MermaidProps> = ({ chart, children }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const rawCode = (chart || children || '').trim();

  useEffect(() => {
    if (!rawCode) return;

    let isMounted = true;
    const id = `mermaid-${Math.floor(Math.random() * 1000000)}`;

    const renderDiagram = async () => {
      try {
        if (isMounted) setError(null);
        
        // mermaid.render renders the chart and returns SVG code
        const { svg } = await mermaid.render(id, rawCode);
        
        if (isMounted) {
          setSvgContent(svg);
        }
      } catch (err: any) {
        console.error('Mermaid rendering error:', err);
        if (isMounted) {
          setError(err?.message || String(err));
        }
      }
    };

    renderDiagram();

    return () => {
      isMounted = false;
      // Clean up the temporary rendering containers created by mermaid
      const dummy = document.getElementById(id);
      if (dummy) {
        dummy.remove();
      }
      const bindElement = document.getElementById(`d${id}`);
      if (bindElement) {
        bindElement.remove();
      }
    };
  }, [rawCode]);

  if (error) {
    return (
      <div className="p-4 border border-red-200 bg-red-50 text-red-700 rounded-md my-4 font-mono text-sm overflow-auto">
        <p className="font-semibold mb-1">Mermaid Render Error:</p>
        <pre className="whitespace-pre-wrap">{error}</pre>
        <pre className="mt-2 text-xs opacity-75 whitespace-pre-wrap">{rawCode}</pre>
      </div>
    );
  }

  if (!svgContent) {
    return (
      <pre className="p-4 bg-muted rounded-md my-4 overflow-auto font-mono text-sm">
        <code>{rawCode}</code>
      </pre>
    );
  }

  return (
    <div
      ref={containerRef}
      className="mermaid-diagram flex justify-center my-6 overflow-x-auto max-w-full min-w-0"
      dangerouslySetInnerHTML={{ __html: svgContent }}
    />
  );
};

export default Mermaid;
