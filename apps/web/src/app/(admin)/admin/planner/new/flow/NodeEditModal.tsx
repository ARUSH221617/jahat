"use client";

import React, { useState, useEffect } from "react";
import { ArrowDown, ArrowUp, Check, Edit3, Link2, Plus, Tag, Trash2, X } from "lucide-react";
import { FlowPostNode, SiteEntityLink } from "./types";
import { toast } from "sonner";

interface NodeEditModalProps {
  node: FlowPostNode | null;
  allNodes: FlowPostNode[];
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: FlowPostNode) => void;
  availableSiteEntities: SiteEntityLink[];
}

export function NodeEditModal({
  node,
  allNodes,
  isOpen,
  onClose,
  onSave,
  availableSiteEntities,
}: NodeEditModalProps) {
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [primaryKeyword, setPrimaryKeyword] = useState("");
  const [secondaryKeywords, setSecondaryKeywords] = useState("");
  const [outline, setOutline] = useState("");
  const [prevNodeId, setPrevNodeId] = useState<string>("");
  const [nextNodeId, setNextNodeId] = useState<string>("");
  const [selectedSiteLinks, setSelectedSiteLinks] = useState<SiteEntityLink[]>([]);

  useEffect(() => {
    if (node) {
      setTitle(node.title || "");
      setTopic(node.topic || "");
      setPrimaryKeyword(node.primaryKeyword || "");
      setSecondaryKeywords((node.secondaryKeywords || []).join("، "));
      setOutline(node.outline || "");
      setPrevNodeId(node.prevNodeId || "");
      setNextNodeId(node.nextNodeId || "");
      setSelectedSiteLinks(node.siteContentLinks || []);
    }
  }, [node]);

  if (!isOpen || !node) return null;

  const candidateNodes = allNodes.filter((n) => n.id !== node.id);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !primaryKeyword.trim()) {
      toast.error("عنوان مقاله و کلیدواژه اصلی الزامی هستند.");
      return;
    }

    const updatedNode: FlowPostNode = {
      ...node,
      title: title.trim(),
      topic: topic.trim(),
      primaryKeyword: primaryKeyword.trim(),
      secondaryKeywords: secondaryKeywords
        .split(/[,،]+/)
        .map((s) => s.trim())
        .filter(Boolean),
      outline: outline.trim(),
      prevNodeId: prevNodeId || null,
      nextNodeId: nextNodeId || null,
      siteContentLinks: selectedSiteLinks,
    };

    onSave(updatedNode);
    toast.success("تغییرات مقاله با موفقیت ذخیره شد.");
    onClose();
  };

  const toggleSiteLink = (entity: SiteEntityLink) => {
    if (selectedSiteLinks.some((l) => l.id === entity.id)) {
      setSelectedSiteLinks(selectedSiteLinks.filter((l) => l.id !== entity.id));
    } else {
      setSelectedSiteLinks([...selectedSiteLinks, entity]);
    }
  };

  return (
    <div className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in-50">
      <div
        className="w-full max-w-2xl rounded-[28px] bg-card border border-border/80 shadow-2xl p-6 sm:p-8 space-y-6 text-right font-sans max-h-[90vh] overflow-y-auto"
        dir="rtl"
      >
        <div className="flex items-center justify-between pb-4 border-b border-border/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[16px] bg-[#7122fa]/15 text-[#7122fa]">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                ویرایش مشخصات و ارتباطات مقاله #{node.order}
              </h3>
              <p className="text-[11px] text-muted-foreground">تنظیم عنوان، کلمات کلیدی، اتصالات زنجیره (قبلی/بعدی) و پیوندهای دوره</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-[14px] hover:bg-muted text-muted-foreground transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">عنوان مقاله (Title)</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان مقاله سئومحور"
              className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs font-medium outline-none focus:border-[#7122fa]"
            />
          </div>

          {/* Prev / Next Selectors */}
          <div className="p-4 rounded-[20px] bg-muted/20 border border-border/70 space-y-3">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-[#7122fa]" />
              <span>اتصالات تقدم و تاخر در زنجیره محتوایی (Sequential Chain):</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Prev Node Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-muted-foreground block">
                  مقاله قبلی (پیش‌نیاز / Previous Post):
                </label>
                <select
                  value={prevNodeId}
                  onChange={(e) => setPrevNodeId(e.target.value)}
                  className="w-full p-2.5 rounded-[14px] bg-card border border-border/70 text-xs font-medium outline-none focus:border-[#7122fa]"
                >
                  <option value="">— هیچ‌کدام (شروع زنجیره) —</option>
                  {candidateNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      #{n.order} {n.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Next Node Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-muted-foreground block">
                  مقاله بعدی (مکمل / Next Post):
                </label>
                <select
                  value={nextNodeId}
                  onChange={(e) => setNextNodeId(e.target.value)}
                  className="w-full p-2.5 rounded-[14px] bg-card border border-border/70 text-xs font-medium outline-none focus:border-[#7122fa]"
                >
                  <option value="">— هیچ‌کدام (پایان زنجیره) —</option>
                  {candidateNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      #{n.order} {n.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Topic */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">شرح موضوع و اهداف یادگیری (Topic)</label>
            <textarea
              rows={3}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="توضیح کامل زاویه دید مقاله و مفاهیمی که باید پوشش داده شوند"
              className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs outline-none focus:border-[#7122fa] resize-none leading-relaxed"
            />
          </div>

          {/* Keywords */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">کلیدواژه اصلی (Primary Keyword)</label>
              <input
                value={primaryKeyword}
                onChange={(e) => setPrimaryKeyword(e.target.value)}
                placeholder="مثال: آموزش سئو ۲۰۲۶"
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs outline-none focus:border-[#7122fa]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">کلمات کلیدی ثانویه و LSI</label>
              <input
                value={secondaryKeywords}
                onChange={(e) => setSecondaryKeywords(e.target.value)}
                placeholder="با ویرگول جدا کنید"
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs outline-none focus:border-[#7122fa]"
              />
            </div>
          </div>

          {/* Outline */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">پیش‌نویس سرفصل‌ها (Outline)</label>
            <textarea
              rows={4}
              value={outline}
              onChange={(e) => setOutline(e.target.value)}
              placeholder="## ۱. مقدمه&#10;## ۲. آموزش گام‌به‌گام&#10;## ۳. سوالات متداول"
              className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs font-mono outline-none focus:border-[#7122fa] resize-none leading-relaxed"
            />
          </div>

          {/* Site Entities Selection */}
          {availableSiteEntities.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-border/50">
              <span className="text-xs font-bold text-foreground block">
                پیوند به دوره‌ها و مقالات موجود سایت (جهت درج هوشمند لینک در متن):
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1">
                {availableSiteEntities.map((ent) => {
                  const isSelected = selectedSiteLinks.some((l) => l.id === ent.id);
                  return (
                    <button
                      key={ent.id}
                      type="button"
                      onClick={() => toggleSiteLink(ent)}
                      className={`px-3 py-1 rounded-[12px] text-[11px] font-medium transition flex items-center gap-1.5 border ${
                        isSelected
                          ? "bg-[#00c9a7] text-white border-[#00c9a7]"
                          : "bg-muted/40 text-muted-foreground hover:text-foreground border-border/60"
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                      <span>{ent.title}</span>
                      <span className="text-[9px] opacity-70">({ent.type === "course" ? "دوره" : "مقاله"})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-border/50">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-[16px] bg-muted text-xs font-bold text-foreground hover:bg-muted/80 transition"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-[16px] bg-[#7122fa] text-white text-xs font-bold shadow-xs hover:bg-[#5b17cf] transition"
            >
              ذخیره تغییرات مقاله
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
