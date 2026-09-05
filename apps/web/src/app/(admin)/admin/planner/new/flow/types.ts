export type FlowMode = "ASK" | "MINIMAL" | "AGENT";

export type SourceType = "pdf" | "audio" | "video" | "url" | "text";

export interface FlowSource {
  id: string;
  name: string;
  type: SourceType;
  url?: string;
  size?: number;
  extractedText?: string;
  chunkCount: number;
  status: "pending" | "processing" | "ready" | "error";
  errorMessage?: string;
  createdAt: string;
}

export interface SiteEntityLink {
  type: "course" | "post" | "product";
  id: string;
  title: string;
  slug: string;
  anchorSuggestion: string;
  relevanceScore?: number;
}

export interface FlowPostNode {
  id: string;
  title: string;
  topic: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  outline?: string;
  order: number;
  estimatedDate?: string;
  
  // 2D Canvas Position (Free positioning)
  x?: number;
  y?: number;
  
  // Sequential & Semantic connections
  prevNodeId?: string | null;
  nextNodeId?: string | null;
  relatedNodeIds: string[];
  
  // Site links for smart internal linking
  siteContentLinks: SiteEntityLink[];
  
  // Citations from ingested sources
  citations?: Array<{
    sourceName: string;
    excerpt: string;
    pageOrTimestamp?: string;
  }>;
  
  status: "draft" | "planned" | "generating" | "published";
  scheduledPostId?: string;
}

export interface FlowMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  mode: FlowMode;
  timestamp: string;
  toolInvocations?: Array<{
    toolName: string;
    description: string;
    status: "success" | "pending" | "failed";
  }>;
}

export interface ContentFlowState {
  id: string;
  name: string;
  description?: string;
  nodes: FlowPostNode[];
  sources: FlowSource[];
  messages: FlowMessage[];
  mode: FlowMode;
  selectedNodeId?: string | null;
  selectedNodeIds?: string[];
  isFullscreen: boolean;
}

export interface ScheduleFlowOptions {
  startDate: string; // ISO date
  scheduleTime: string; // HH:mm
  intervalDays: number;
  startImmediately: boolean;
  enableSearch: boolean;
  humanTouchReview: boolean;
  customDirectives?: string;
}
