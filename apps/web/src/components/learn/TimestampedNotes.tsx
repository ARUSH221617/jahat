"use client";

import React, { useState } from "react";
import { Plus, Clock, Trash2 } from "lucide-react";
import { UserPersonalNote } from "./types";

interface TimestampedNotesProps {
  lessonId: string;
  currentTime: number;
  notes: UserPersonalNote[];
  onSeek: (seconds: number) => void;
  onAddNote: (note: { text: string; timestampSec: number }) => void;
  onDeleteNote: (noteId: string) => void;
}

export function TimestampedNotes({
  currentTime,
  notes,
  onSeek,
  onAddNote,
  onDeleteNote,
}: TimestampedNotesProps) {
  const [noteText, setNoteText] = useState("");

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = Math.floor(secs % 60);
    return `${mins.toString().padStart(2, "0")}:${remainingSecs.toString().padStart(2, "0")}`;
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote({
      text: noteText.trim(),
      timestampSec: Math.floor(currentTime),
    });
    setNoteText("");
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className="flex gap-2">
        <div className="flex-1 relative">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`یادداشت روی زمان (${formatTime(currentTime)})...`}
            className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <button
          type="submit"
          disabled={!noteText.trim()}
          className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50 hover:opacity-90 transition flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>ثبت</span>
        </button>
      </form>

      <div className="space-y-2">
        {notes.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
            هنوز یادداشتی برای این درس ثبت نکرده‌اید. با کلیک بر روی ثبت، یادداشت شما با زمان ویدیو همگام می‌شود.
          </div>
        ) : (
          notes.map((note) => (
            <div
              key={note.id}
              className="p-3 rounded-xl bg-card border border-border flex items-start justify-between gap-3 text-xs group hover:border-primary/40 transition"
            >
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => onSeek(note.timestampSec)}
                  className="font-mono font-bold text-primary flex items-center gap-1 hover:underline"
                >
                  <Clock className="w-3 h-3" />
                  <span>{note.formattedTime || formatTime(note.timestampSec)}</span>
                </button>
                <p className="text-foreground leading-relaxed">{note.text}</p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteNote(note.id)}
                className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition p-1"
                title="حذف یادداشت"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
