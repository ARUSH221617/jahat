'use client';

import '@mdxeditor/editor/style.css';
import { type FC } from 'react';
import dynamic from 'next/dynamic';
import { Sigma } from 'lucide-react';

const MDXEditor = dynamic(
  () => import('@mdxeditor/editor').then((mod) => mod.MDXEditor),
  { ssr: false }
);

import {
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  markdownShortcutPlugin,
  toolbarPlugin,
  UndoRedo,
  BoldItalicUnderlineToggles,
  BlockTypeSelect,
  CodeToggle,
  ListsToggle,
  CreateLink,
  InsertTable,
  tablePlugin,
  linkPlugin,
  linkDialogPlugin,
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  InsertCodeBlock,
  DiffSourceToggleWrapper,
  Button,
  usePublisher,
  insertMarkdown$,
  type CodeBlockEditorProps,
  useCodeBlockEditorContext
} from '@mdxeditor/editor';

import Mermaid from '@/components/mdx/Mermaid';
import MathBlockEditor from '@/components/admin/MathBlockEditor';

// Custom Mermaid editor component inside MDXEditor
const MermaidEditor: FC<CodeBlockEditorProps> = ({ code }) => {
  const { setCode } = useCodeBlockEditorContext();

  return (
    <div className="border border-neutral-300 dark:border-neutral-700 rounded-md p-4 bg-neutral-50 dark:bg-neutral-900 my-4 space-y-4">
      <div className="flex justify-between items-center border-b pb-2 mb-2">
        <span className="font-semibold text-sm text-neutral-600 dark:text-neutral-300 flex items-center gap-2">
          📊 نمودار Mermaid
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-neutral-500 mb-1">کد نمودار:</label>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full h-64 font-mono text-sm p-3 border rounded bg-white dark:bg-black text-black dark:text-white outline-none focus:ring-2 focus:ring-primary"
            placeholder="graph TD..."
            dir="ltr"
          />
        </div>
        <div className="border rounded p-3 bg-white dark:bg-neutral-950 flex flex-col justify-center items-center overflow-auto h-64">
          <label className="self-start text-xs font-semibold text-neutral-500 mb-1 border-b pb-1 w-full">پیش‌نمایش:</label>
          <div className="flex-1 w-full flex justify-center items-center overflow-auto">
            {code.trim() ? (
              <Mermaid chart={code} />
            ) : (
              <span className="text-muted-foreground text-xs">کدی وارد نشده است</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Toolbar button to insert a LaTeX math block
const InsertMathBlock: FC = () => {
  const insertMarkdown = usePublisher(insertMarkdown$);

  return (
    <Button
      onClick={() => {
        insertMarkdown('\n```math\nE = mc^2\n```\n');
      }}
      title="درج فرمول ریاضی (LaTeX)"
    >
      <span className="flex items-center gap-1 font-sans text-xs">
        <Sigma className="h-4 w-4" />
        <span>فرمول</span>
      </span>
    </Button>
  );
};

interface EditorProps {
  value: string;
  onChange: (value: string) => void;
}

const Editor: FC<EditorProps> = ({ value, onChange }) => {
  return (
    <div className="border border-gray-300 rounded-md prose max-w-none">
      <MDXEditor
        markdown={value}
        onChange={onChange}
        plugins={[
          headingsPlugin(),
          listsPlugin(),
          quotePlugin(),
          thematicBreakPlugin(),
          markdownShortcutPlugin(),
          tablePlugin(),
          linkPlugin(),
          linkDialogPlugin(),
          codeBlockPlugin({
            codeBlockEditorDescriptors: [
              {
                priority: 100,
                match: (language) => language === 'mermaid',
                Editor: MermaidEditor,
              },
              {
                priority: 100,
                match: (language) => language === 'math' || language === 'latex',
                Editor: MathBlockEditor,
              }
            ]
          }),
          codeMirrorPlugin({
            codeBlockLanguages: {
              js: 'JavaScript',
              ts: 'TypeScript',
              tsx: 'React TypeScript',
              python: 'Python',
              css: 'CSS',
              html: 'HTML',
              mermaid: 'Mermaid',
              math: 'Math (LaTeX)',
              latex: 'LaTeX',
            }
          }),
          diffSourcePlugin({
            diffMarkdown: value,
            viewMode: 'rich-text'
          }),
          toolbarPlugin({
            toolbarContents: () => (
              <DiffSourceToggleWrapper>
                <UndoRedo />
                <BlockTypeSelect />
                <BoldItalicUnderlineToggles />
                <ListsToggle />
                <CreateLink />
                <InsertTable />
                <CodeToggle />
                <InsertCodeBlock />
                <InsertMathBlock />
              </DiffSourceToggleWrapper>
            )
          })
        ]}
        contentEditableClassName="min-h-[200px] outline-none p-4"
      />
    </div>
  );
};

export default Editor;
