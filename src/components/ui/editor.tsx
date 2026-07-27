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
} from '@mdxeditor/editor';

import MathBlockEditor from '@/components/admin/MathBlockEditor';
import MermaidBlockEditor from '@/components/admin/MermaidBlockEditor';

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
                Editor: MermaidBlockEditor,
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
