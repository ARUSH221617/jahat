"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, CheckCircle, AlertCircle, XCircle } from "lucide-react";

interface SeoCritique {
  status: "good" | "warning" | "error";
  message: string;
}

interface BlogFormData {
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  featuredImage?: string | null;
  metaTitle?: string;
  metaDescription?: string;
}

interface BlogFormSeoPanelProps {
  formData: BlogFormData;
  onUpdateField: (field: string, value: any) => void;
}

export function BlogFormSeoPanel({ formData, onUpdateField }: BlogFormSeoPanelProps) {
  const [seoScore, setSeoScore] = useState<number>(0);
  const [seoCritiques, setSeoCritiques] = useState<SeoCritique[]>([]);
  const [analyzingSeo, setAnalyzingSeo] = useState(false);

  // Calculate SEO Score and Critiques
  useEffect(() => {
    if (!formData.title && !formData.content) {
      setSeoScore(0);
      setSeoCritiques([]);
      return;
    }
    
    analyzeSeo();
  }, [formData.title, formData.content, formData.metaTitle, formData.metaDescription, formData.excerpt]);

  const analyzeSeo = () => {
    setAnalyzingSeo(true);
    
    // Simulate SEO analysis (in production, this would call an AI endpoint)
    setTimeout(() => {
      const critiques: SeoCritique[] = [];
      let score = 100;

      // Title checks
      if (!formData.title) {
        critiques.push({ status: "error", message: "Title is missing" });
        score -= 20;
      } else if (formData.title.length < 30) {
        critiques.push({ status: "warning", message: "Title is too short (min 30 characters)" });
        score -= 10;
      } else if (formData.title.length > 60) {
        critiques.push({ status: "warning", message: "Title is too long (max 60 characters recommended)" });
        score -= 10;
      } else {
        critiques.push({ status: "good", message: `Title length is optimal (${formData.title.length} chars)` });
      }

      // Content checks
      if (!formData.content) {
        critiques.push({ status: "error", message: "Content is missing" });
        score -= 20;
      } else if (formData.content.length < 300) {
        critiques.push({ status: "warning", message: "Content is too short (min 300 words recommended)" });
        score -= 15;
      } else {
        critiques.push({ status: "good", message: "Content length is good" });
      }

      // Meta description checks
      if (!formData.metaDescription && !formData.excerpt) {
        critiques.push({ status: "warning", message: "Meta description is missing" });
        score -= 10;
      } else if ((formData.metaDescription || formData.excerpt || "").length > 160) {
        critiques.push({ status: "warning", message: "Meta description is too long (max 160 characters)" });
        score -= 5;
      } else {
        critiques.push({ status: "good", message: "Meta description is optimized" });
      }

      // Featured image check
      if (!formData.featuredImage) {
        critiques.push({ status: "warning", message: "Featured image is missing" });
        score -= 10;
      } else {
        critiques.push({ status: "good", message: "Featured image is set" });
      }

      // Slug check
      if (!formData.slug) {
        critiques.push({ status: "error", message: "Slug is missing" });
        score -= 10;
      } else {
        critiques.push({ status: "good", message: "Slug is set" });
      }

      setSeoScore(Math.max(0, score));
      setSeoCritiques(critiques);
      setAnalyzingSeo(false);
    }, 500);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "border-green-500 text-green-700 bg-green-50";
    if (score >= 60) return "border-yellow-500 text-yellow-700 bg-yellow-50";
    return "border-red-500 text-red-700 bg-red-50";
  };

  const getStatusIcon = (status: SeoCritique["status"]) => {
    switch (status) {
      case "good":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "warning":
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case "error":
        return <XCircle className="h-4 w-4 text-red-500" />;
    }
  };

  return (
    <div className="w-96 p-6 overflow-y-auto bg-gray-50 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">SEO Score</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center">
          <div className={`w-32 h-32 rounded-full border-8 flex items-center justify-center text-4xl font-bold ${getScoreColor(seoScore)}`}>
            {analyzingSeo ? <Loader2 className="h-12 w-12 animate-spin" /> : seoScore}
          </div>
          <Button 
            variant="outline" 
            className="mt-4 w-full"
            onClick={analyzeSeo}
            disabled={analyzingSeo}
          >
            {analyzingSeo ? "Analyzing..." : "Re-analyze SEO"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Critique Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {seoCritiques.map((critique, index) => (
            <div key={index} className="flex items-start gap-2">
              {getStatusIcon(critique.status)}
              <span className={
                critique.status === "good" ? "text-green-700" :
                critique.status === "warning" ? "text-yellow-700" :
                "text-red-700"
              }>
                {critique.message}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Metadata & Schema</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-500">Meta Title</label>
            <Input
              value={formData.metaTitle || ""}
              onChange={(e) => onUpdateField("metaTitle", e.target.value)}
              placeholder={formData.title || "Same as title"}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-500">Meta Description</label>
            <textarea
              value={formData.metaDescription || ""}
              onChange={(e) => onUpdateField("metaDescription", e.target.value)}
              className="w-full text-sm border rounded p-2 min-h-[80px]"
              placeholder={formData.excerpt || "Same as excerpt"}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex justify-between items-center">
            Featured Image
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs">🔄 Change</Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {formData.featuredImage ? (
            <img
              src={formData.featuredImage}
              alt="Featured"
              className="w-full rounded border"
            />
          ) : (
            <div className="bg-gray-200 w-full h-32 rounded flex items-center justify-center text-gray-500 text-sm">
              No image selected
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
