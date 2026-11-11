"use client";

import dynamic from "next/dynamic";
import { forwardRef } from "react";
import type { MDXEditorMethods } from "@mdxeditor/editor";
import type { InitializedMDXEditorProps } from "./initialized-mdx-editor";

const InitializedMDXEditor = dynamic(
  () =>
    import("./initialized-mdx-editor").then((mod) => mod.InitializedMDXEditor),
  {
    ssr: false,
    loading: () => (
      <div className="border border-gray-300 dark:border-neutral-800 rounded-md h-62.5 bg-neutral-50 dark:bg-neutral-900 animate-pulse flex items-center justify-center text-xs text-muted-foreground font-sans">
        در حال بارگذاری ویرایشگر...
      </div>
    ),
  },
);

export type EditorProps = InitializedMDXEditorProps;

const Editor = forwardRef<MDXEditorMethods, EditorProps>((props, ref) => {
  return <InitializedMDXEditor {...props} ref={ref} />;
});

Editor.displayName = "Editor";

export default Editor;
