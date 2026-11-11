"use client";

import { diff_match_patch } from "diff-match-patch";
import React from "react";

type TextDiffProps = {
  oldText: string;
  newText: string;
  className?: string;
};

export const TextDiff = ({ oldText = "", newText = "", className = "" }: TextDiffProps) => {
  const dmp = new diff_match_patch();
  const diffs = dmp.diff_main(oldText, newText);
  dmp.diff_cleanupSemantic(diffs);

  return (
    <div className={`whitespace-pre-wrap leading-relaxed ${className}`}>
      {diffs.map(([type, text], index) => {
        if (type === 0) {
          return <span key={index}>{text}</span>;
        }
        if (type === 1) {
          return (
            <ins
              key={index}
              className="bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-350 no-underline px-0.5 rounded border-b border-emerald-300 dark:border-emerald-700"
            >
              {text}
            </ins>
          );
        }
        // type === -1
        return (
          <del
            key={index}
            className="bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-350 line-through px-0.5 rounded opacity-75 border-b border-rose-300 dark:border-rose-800"
          >
            {text}
          </del>
        );
      })}
    </div>
  );
};
