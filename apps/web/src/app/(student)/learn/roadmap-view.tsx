"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowDown,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ClipboardList,
  Crown,
  List,
  LockKeyhole,
  Map as MapIcon,
  Play,
  RotateCcw,
  Star,
  X,
  Zap,
} from "lucide-react";

const numbers = new Intl.NumberFormat("fa-IR");
const num = (value: number) => numbers.format(value);

export type RoadmapViewNode = {
  id: string;
  title: string;
  description: string | null;
  chapterKey: string;
  chapterTitle: string | null;
  type: string;
  activityLabel: string;
  status: string | null;
  statusLabel: string;
  stars: number;
  xpReward: number;
  isBoss: boolean;
  isActive: boolean;
  canOpen: boolean;
  href: string | null;
  ctaLabel: string;
  lockHint: string | null;
};

type ViewMode = "map" | "list";

type ChapterGroup = {
  key: string;
  title: string | null;
  nodes: RoadmapViewNode[];
};

// Each bend shares its centered endpoint with the next bend.
function bendPosition(index: number, count: number) {
  const bend = Math.floor(index / 4);
  const step = index % 4;
  const length = Math.min(4, count - 1 - bend * 4);
  const side = bend % 2 === 0 ? "left" : "right";
  const offset = Math.min(step, length - step);
  return {
    side,
    offset,
    showHodhod: count <= 2 ? index === 0 : length >= 2 && step === Math.ceil(length / 2),
  };
}

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  return Boolean(document.querySelector('.student[data-motion="reduce"]'));
}

function NodeIcon({
  node,
  size,
}: {
  node: RoadmapViewNode;
  size: number;
}) {
  if (node.status === "LOCKED") {
    return <LockKeyhole aria-hidden="true" size={size} />;
  }
  if (node.status === "COMPLETED") {
    return <Check aria-hidden="true" size={size} />;
  }
  if (node.isBoss) {
    return <Crown aria-hidden="true" size={size} />;
  }
  if (node.status === "FAILED") {
    return <RotateCcw aria-hidden="true" size={size} />;
  }
  if (node.type === "VIDEO_LESSON") {
    return <Play aria-hidden="true" size={size} />;
  }
  if (node.type === "MINI_EXAM" || node.type === "FINAL_EXAM") {
    return <ClipboardList aria-hidden="true" size={size} />;
  }
  return <BookOpen aria-hidden="true" size={size} />;
}

export function RoadmapView({
  nodes,
  activeId,
}: {
  nodes: RoadmapViewNode[];
  activeId: string | null;
}) {
  const [view, setView] = useState<ViewMode>("map");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastTriggerIdRef = useRef<string | null>(null);
  const autoFocusedRef = useRef(false);

  const selectedNode = useMemo(
    () => (selectedId ? nodes.find((n) => n.id === selectedId) ?? null : null),
    [nodes, selectedId],
  );

  const chapters = useMemo<ChapterGroup[]>(() => {
    const groups: ChapterGroup[] = [];
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index];
      const last = groups[groups.length - 1];
      if (!last || last.key !== node.chapterKey) {
        groups.push({
          key: node.chapterKey || `chapter-${index}`,
          title: node.chapterTitle,
          nodes: [node],
        });
      } else {
        last.nodes.push(node);
      }
    }
    return groups;
  }, [nodes]);

  const setButtonRef = (id: string) => (el: HTMLButtonElement | null) => {
    if (el) buttonRefs.current.set(id, el);
    else buttonRefs.current.delete(id);
  };

  useEffect(() => {
    if (autoFocusedRef.current || !activeId) return;
    const target = buttonRefs.current.get(activeId);
    if (target) {
      target.focus({ preventScroll: true });
      autoFocusedRef.current = true;
    }
  }, [activeId]);

  useEffect(() => {
    if (!selectedNode) return;
    closeBtnRef.current?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setSelectedId(null);
      const returnId = lastTriggerIdRef.current;
      if (returnId) {
        requestAnimationFrame(() => {
          buttonRefs.current.get(returnId)?.focus({ preventScroll: true });
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedNode]);

  function openNode(id: string) {
    lastTriggerIdRef.current = id;
    setSelectedId(id);
  }

  function closeSheet() {
    setSelectedId(null);
    const returnId = lastTriggerIdRef.current;
    if (returnId) {
      requestAnimationFrame(() => {
        buttonRefs.current.get(returnId)?.focus({ preventScroll: true });
      });
    }
  }

  function jumpToActive() {
    if (!activeId) return;
    const el = document.getElementById(activeId);
    el?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "center",
    });
    buttonRefs.current.get(activeId)?.focus({ preventScroll: true });
  }

  return (
    <div className="roadmap-container">
      <div className="roadmap-toolbar">
        <div
          className="roadmap-view-toggle"
          role="group"
          aria-label="حالت نمایش نقشه راه"
        >
          <button
            type="button"
            className="roadmap-toggle-btn"
            aria-pressed={view === "map"}
            onClick={() => setView("map")}
          >
            <MapIcon aria-hidden="true" size={17} />
            نقشه مسیر
          </button>
          <button
            type="button"
            className="roadmap-toggle-btn"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            <List aria-hidden="true" size={17} />
            فهرست گام‌ها
          </button>
        </div>

        {activeId && (
          <button
            type="button"
            className="learning-road-jump roadmap-jump-btn"
            onClick={jumpToActive}
          >
            رفتن به گام بعدی
            <ArrowDown aria-hidden="true" size={16} />
          </button>
        )}
      </div>

      <div
        className="roadmap-workspace"
        data-panel-open={selectedNode ? "true" : "false"}
      >
        <div className="roadmap-canvas">
          {view === "map" ? (
            <div className="roadmap-map" aria-label="نقشه تصویری گام‌های مسیر">
              {chapters.map((chapter, chapterIndex) => (
                <section
                  className="roadmap-chapter"
                  key={chapter.key}
                  aria-label={chapter.title || "بخش‌های مسیر"}
                >
                  {chapter.title && (
                    <h2 className="roadmap-chapter-heading">
                      <span>بخش {num(chapterIndex + 1)}</span>
                      {chapter.title}
                    </h2>
                  )}
                  <ol className="roadmap-path-list">
                    {chapter.nodes.map((node, index) => {
                      const { side, offset, showHodhod } = bendPosition(
                        index,
                        chapter.nodes.length,
                      );
                      const finale =
                        index === chapter.nodes.length - 1 &&
                        node.status === "COMPLETED";
                      const isSelected = selectedId === node.id;
                      return (
                        <li
                          key={node.id}
                          id={node.id}
                          className="roadmap-stone-row"
                          data-side={side}
                          data-offset={offset}
                          data-state={node.status ?? undefined}
                          data-boss={node.isBoss || undefined}
                          data-selected={isSelected || undefined}
                          aria-current={node.isActive ? "step" : undefined}
                        >
                          {showHodhod && (
                            <Image
                              className="roadmap-stone-hodhod"
                              src="/images/hodhod-pointing.svg"
                              alt=""
                              width={152}
                              height={152}
                            />
                          )}
                          <button
                            ref={setButtonRef(node.id)}
                            type="button"
                            className="roadmap-stone"
                            title={node.title}
                            aria-label={`${node.title} — ${node.activityLabel} — ${node.statusLabel}${node.status === "COMPLETED" && node.stars > 0 ? ` — ${num(node.stars)} ستاره` : ""}`}
                            aria-expanded={isSelected}
                            onClick={() => openNode(node.id)}
                          >
                            <span className="roadmap-step-label" aria-hidden="true">
                              <strong>{node.title}</strong>
                              <small>{node.activityLabel} · {node.statusLabel}</small>
                            </span>
                            {finale ? (
                              <Star aria-hidden="true" size={32} fill="currentColor" />
                            ) : (
                              <NodeIcon node={node} size={30} />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
          ) : (
            <ol aria-label="گام‌های مسیر" className="learning-road-steps">
              {nodes.map((node, index) => {
                const previous = nodes[index - 1];
                const newChapter =
                  !previous || node.chapterKey !== previous.chapterKey;
                const isSelected = selectedId === node.id;

                return (
                  <li
                    key={node.id}
                    id={node.id}
                    className="learning-road-step"
                    data-state={node.status ?? undefined}
                    data-boss={node.isBoss || undefined}
                    data-selected={isSelected || undefined}
                    aria-current={node.isActive ? "step" : undefined}
                  >
                    {newChapter && node.chapterTitle && (
                      <h2 className="learning-chapter-label">
                        {node.chapterTitle}
                      </h2>
                    )}
                    <div className="learning-road-stop">
                      <div className="learning-road-rail" aria-hidden="true">
                        <span className="learning-road-marker">
                          <NodeIcon node={node} size={22} />
                        </span>
                      </div>
                      <button
                        ref={setButtonRef(node.id)}
                        type="button"
                        className="roadmap-list-row"
                        aria-expanded={isSelected}
                        onClick={() => openNode(node.id)}
                      >
                        <span className="learning-road-node-label">
                          <strong>{node.title}</strong>
                          <small>
                            {node.activityLabel} · {node.statusLabel}
                          </small>
                        </span>
                        {node.status === "COMPLETED" && node.stars > 0 && (
                          <span className="learning-earned-stars">
                            <Star
                              aria-hidden="true"
                              size={15}
                              fill="#FFCB00"
                              stroke="#b88600"
                            />
                            {num(node.stars)} ستاره
                          </span>
                        )}
                        <ChevronLeft
                          className="roadmap-list-chevron"
                          aria-hidden="true"
                          size={18}
                        />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {selectedNode && (
          <>
            <button
              type="button"
              className="roadmap-sheet-backdrop"
              aria-label="بستن جزئیات گام"
              onClick={closeSheet}
            />
            <aside
              className="roadmap-sheet"
              role="dialog"
              aria-labelledby="roadmap-sheet-title"
              data-state={selectedNode.status ?? undefined}
              data-boss={selectedNode.isBoss || undefined}
            >
              <span className="roadmap-sheet-handle" aria-hidden="true" />
              <div className="roadmap-sheet-header">
                <div className="roadmap-sheet-meta">
                  <span
                    className="roadmap-status-pill"
                    data-state={selectedNode.status ?? undefined}
                    data-boss={selectedNode.isBoss || undefined}
                  >
                    {selectedNode.statusLabel}
                  </span>
                  {selectedNode.chapterTitle && (
                    <span className="roadmap-sheet-chapter">
                      {selectedNode.chapterTitle}
                    </span>
                  )}
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  className="roadmap-sheet-close"
                  aria-label="بستن جزئیات گام"
                  onClick={closeSheet}
                >
                  <X aria-hidden="true" size={20} />
                </button>
              </div>

              <div className="roadmap-sheet-hero">
                <span
                  className="roadmap-sheet-icon"
                  data-state={selectedNode.status ?? undefined}
                  data-boss={selectedNode.isBoss || undefined}
                  aria-hidden="true"
                >
                  <NodeIcon node={selectedNode} size={26} />
                </span>
                <div>
                  <h3 id="roadmap-sheet-title">{selectedNode.title}</h3>
                  <p>{selectedNode.activityLabel}</p>
                </div>
              </div>

              {selectedNode.description && (
                <p className="roadmap-sheet-desc">{selectedNode.description}</p>
              )}

              {selectedNode.status === "LOCKED" && selectedNode.lockHint && (
                <div className="roadmap-sheet-lock">
                  <LockKeyhole aria-hidden="true" size={18} />
                  <span>{selectedNode.lockHint}</span>
                </div>
              )}

              {selectedNode.status === "COMPLETED" &&
                selectedNode.stars > 0 && (
                  <div className="roadmap-sheet-stars">
                    <span className="roadmap-stars-row" aria-hidden="true">
                      {[1, 2, 3].map((slot) => (
                        <Star
                          key={slot}
                          size={20}
                          fill={
                            slot <= selectedNode.stars ? "#FFCB00" : "none"
                          }
                          stroke={
                            slot <= selectedNode.stars
                              ? "#b88600"
                              : "currentColor"
                          }
                        />
                      ))}
                    </span>
                    <strong>{num(selectedNode.stars)} ستاره کسب شده</strong>
                  </div>
                )}

              {selectedNode.status !== "COMPLETED" &&
                selectedNode.xpReward > 0 && (
                  <div className="roadmap-sheet-reward">
                    <Zap
                      aria-hidden="true"
                      size={18}
                      fill="#FFCB00"
                      stroke="#b88600"
                    />
                    <span>
                      پاداش تکمیل گام: {num(selectedNode.xpReward)} تجربه
                    </span>
                  </div>
                )}

              <div className="roadmap-sheet-actions">
                {selectedNode.canOpen ? (
                  selectedNode.href ? (
                    <Link
                      className="cta roadmap-sheet-cta"
                      href={selectedNode.href}
                    >
                      {selectedNode.ctaLabel}
                      <ArrowLeft aria-hidden="true" size={16} />
                    </Link>
                  ) : (
                    <Link className="cta roadmap-sheet-cta" href="/learn/chat">
                      پیگیری با مربی
                      <ArrowLeft aria-hidden="true" size={16} />
                    </Link>
                  )
                ) : (
                  <p className="roadmap-sheet-disabled-note">
                    پس از تکمیل پیش‌نیاز بالا، این گام باز می‌شود.
                  </p>
                )}
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
