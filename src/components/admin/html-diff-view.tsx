"use client";

import OrderedMap from "orderedmap";
import {
  DOMParser as ProsemirrorDOMParser,
  type MarkSpec,
  type Node as ProsemirrorNode,
  Schema,
} from "prosemirror-model";
import { schema } from "prosemirror-schema-basic";
import { addListNodes } from "prosemirror-schema-list";
import { EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { useEffect, useRef } from "react";

import { DiffType, diffEditor } from "@/lib/editor/diff";

const diffSchema = new Schema({
  nodes: addListNodes(schema.spec.nodes, "paragraph block*", "block"),
  marks: OrderedMap.from({
    ...schema.spec.marks.toObject(),
    diffMark: {
      attrs: { type: { default: "" } },
      toDOM(mark) {
        let className = "";

        switch (mark.attrs.type) {
          case DiffType.Inserted:
            className =
              "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 px-0.5 rounded";
            break;
          case DiffType.Deleted:
            className =
              "bg-rose-100 line-through text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 px-0.5 rounded";
            break;
          default:
            className = "";
        }
        return ["span", { class: className }, 0];
      },
    } as MarkSpec,
  }),
});

function computeDiff(oldDoc: ProsemirrorNode, newDoc: ProsemirrorNode) {
  return diffEditor(diffSchema, oldDoc.toJSON(), newDoc.toJSON());
}

type HTMLDiffViewProps = {
  oldHtml: string;
  newHtml: string;
};

export const HTMLDiffView = ({ oldHtml, newHtml }: HTMLDiffViewProps) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);

  useEffect(() => {
    if (editorRef.current && !viewRef.current) {
      const parser = ProsemirrorDOMParser.fromSchema(diffSchema);

      const oldContainer = document.createElement("div");
      oldContainer.innerHTML = oldHtml || "<p></p>";

      const newContainer = document.createElement("div");
      newContainer.innerHTML = newHtml || "<p></p>";

      const oldDoc = parser.parse(oldContainer);
      const newDoc = parser.parse(newContainer);

      const diffedDoc = computeDiff(oldDoc, newDoc);

      const state = EditorState.create({
        doc: diffedDoc,
        plugins: [],
      });

      viewRef.current = new EditorView(editorRef.current, {
        state,
        editable: () => false,
      });
    }

    return () => {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
    };
  }, [oldHtml, newHtml]);

  return <div className="html-diff-view prose prose-sm dark:prose-invert max-w-none" ref={editorRef} />;
};
