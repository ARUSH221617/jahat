"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Server,
  Plus,
  Play,
  Trash2,
  Edit,
  CheckCircle2,
  XCircle,
  Loader2,
  Wrench,
  Globe,
  Terminal,
  ShieldCheck,
  Power,
  RefreshCw,
  ExternalLink,
  Code,
  Bot,
  Key,
  Copy,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  Layers,
  ArrowRight,
  ShieldAlert,
  AlertTriangle,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/admin/card";
import { Badge } from "@/components/ui/admin/badge";
import { Switch } from "@/components/ui/admin/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/admin/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/admin/alert-dialog";
import { Label } from "@/components/ui/admin/label";
import { JsonSnippet } from "@/components/admin/JsonSnippet";

interface McpServer {
  id: string;
  name: string;
  type: string;
  url: string | null;
  command: string | null;
  args: any;
  env: any;
  headers: any;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AgentToolStatus {
  name: string;
  description: string;
  permissionKey: string;
  isAllowed: boolean;
}

interface AgentMcpInfo {
  apiKey: string;
  endpoint: string;
  role: string;
  totalTools: number;
  allowedToolsCount: number;
  tools: AgentToolStatus[];
}

export default function McpSettingsPage() {
  const [activeTab, setActiveTab] = useState<"inbound" | "outbound">("inbound");

  // --- Inbound Agent Server States ---
  const [agentInfo, setAgentInfo] = useState<AgentMcpInfo | null>(null);
  const [isLoadingAgent, setIsLoadingAgent] = useState(true);
  const [showApiKey, setShowApiKey] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isRegeneratingKey, setIsRegeneratingKey] = useState(false);

  // Playground States
  const [selectedToolName, setSelectedToolName] = useState<string>("");
  const [testArgsJson, setTestArgsJson] = useState<string>("{}");
  const [isCallingTool, setIsCallingTool] = useState(false);
  const [toolCallResult, setToolCallResult] = useState<any | null>(null);
  const [selectedSnippetClient, setSelectedSnippetClient] = useState<"claude" | "cursor" | "zed" | "windsurf" | "curl">("claude");

  // --- Outbound Server States ---
  const [servers, setServers] = useState<McpServer[]>([]);
  const [isLoadingServers, setIsLoadingServers] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<McpServer | null>(null);
  const [isTestOpen, setIsTestOpen] = useState(false);
  const [testingServer, setTestingServer] = useState<McpServer | null>(null);
  const [testResult, setTestResult] = useState<any | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<"sse" | "http" | "stdio">("sse");
  const [url, setUrl] = useState("");
  const [command, setCommand] = useState("");
  const [headersJson, setHeadersJson] = useState("");
  const [isEnabled, setIsEnabled] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Load Inbound Agent Data
  const loadAgentInfo = async () => {
    setIsLoadingAgent(true);
    try {
      const res = await fetch("/api/admin/mcp/agent");
      if (!res.ok) throw new Error("خطا در بارگذاری مشخصات سرور عامل");
      const data = await res.json();
      setAgentInfo(data);
      if (data.tools?.length > 0 && !selectedToolName) {
        const firstAllowed = data.tools.find((t: AgentToolStatus) => t.isAllowed) || data.tools[0];
        setSelectedToolName(firstAllowed.name);
      }
    } catch (e: any) {
      toast.error(e.message || "خطا در دریافت اطلاعات سرور MCP");
    } finally {
      setIsLoadingAgent(false);
    }
  };

  // Load Outbound Servers
  const loadServers = async () => {
    setIsLoadingServers(true);
    try {
      const res = await fetch("/api/admin/mcp");
      if (!res.ok) throw new Error("Failed to load MCP servers");
      const data = await res.json();
      setServers(Array.isArray(data) ? data : []);
    } catch (e: any) {
      toast.error(e.message || "Error loading MCP servers");
    } finally {
      setIsLoadingServers(false);
    }
  };

  useEffect(() => {
    loadAgentInfo();
    loadServers();
  }, []);

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    toast.success("در کلیپ‌بورد کپی شد.");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleRegenerateKey = async () => {
    setIsRegeneratingKey(true);
    try {
      const res = await fetch("/api/admin/mcp/agent", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در بازتولید کلید");
      setAgentInfo((prev) => (prev ? { ...prev, apiKey: data.apiKey } : null));
      toast.success("کلید جدید با موفقیت صادر شد. کانفیگ عامل‌ها را به‌روزرسانی فرمایید.");
    } catch (e: any) {
      toast.error(e.message || "خطا در صدور کلید جدید");
    } finally {
      setIsRegeneratingKey(false);
    }
  };

  const handleExecutePlaygroundTool = async () => {
    if (!selectedToolName) {
      toast.error("لطفاً یک ابزار را انتخاب کنید.");
      return;
    }

    let parsedArgs = {};
    try {
      parsedArgs = JSON.parse(testArgsJson || "{}");
    } catch {
      toast.error("فرمت JSON ورودی‌های ابزار نامعتبر است.");
      return;
    }

    setIsCallingTool(true);
    setToolCallResult(null);

    try {
      const endpoint = "/api/mcp";
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (agentInfo?.apiKey) {
        headers["Authorization"] = `Bearer ${agentInfo.apiKey}`;
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "playground_" + Date.now(),
          method: "tools/call",
          params: {
            name: selectedToolName,
            arguments: parsedArgs,
          },
        }),
      });

      const data = await res.json();
      setToolCallResult(data);
      if (data.error || data.result?.isError) {
        toast.warning("ابزار با خطا یا محدودیت دسترسی مواجه شد.");
      } else {
        toast.success("ابزار با موفقیت فراخوانی و اجرا شد.");
      }
    } catch (e: any) {
      setToolCallResult({ error: { message: e.message || "خطا در ارسال درخواست" } });
      toast.error("خطا در برقراری ارتباط با سرور");
    } finally {
      setIsCallingTool(false);
    }
  };

  // Outbound Server Handlers
  const handleOpenCreate = () => {
    setEditingServer(null);
    setName("");
    setType("sse");
    setUrl("");
    setCommand("");
    setHeadersJson("");
    setIsEnabled(true);
    setIsCreateOpen(true);
  };

  const handleOpenEdit = (server: McpServer) => {
    setEditingServer(server);
    setName(server.name);
    setType(server.type as any);
    setUrl(server.url || "");
    setCommand(server.command || "");
    setHeadersJson(server.headers ? JSON.stringify(server.headers, null, 2) : "");
    setIsEnabled(server.isEnabled);
    setIsCreateOpen(true);
  };

  const handleSaveServer = async () => {
    if (!name.trim()) {
      toast.error("نام سرور الزامی است.");
      return;
    }

    let parsedHeaders = null;
    if (headersJson.trim()) {
      try {
        parsedHeaders = JSON.parse(headersJson);
      } catch {
        toast.error("فرمت JSON هدرها نامعتبر است.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint = editingServer ? `/api/admin/mcp/${editingServer.id}` : "/api/admin/mcp";
      const method = editingServer ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type,
          url,
          command,
          headers: parsedHeaders,
          isEnabled,
        }),
      });

      if (!res.ok) throw new Error("خطا در ذخیره‌سازی سرور MCP");

      toast.success(editingServer ? "سرور به‌روزرسانی شد." : "سرور جدید اضافه شد.");
      setIsCreateOpen(false);
      loadServers();
    } catch (e: any) {
      toast.error(e.message || "عملیات ناموفق بود");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleEnabled = async (server: McpServer, enabled: boolean) => {
    try {
      await fetch(`/api/admin/mcp/${server.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: enabled }),
      });
      setServers((prev) =>
        prev.map((s) => (s.id === server.id ? { ...s, isEnabled: enabled } : s))
      );
      toast.success(enabled ? "سرور فعال شد." : "سرور غیرفعال شد.");
    } catch {
      toast.error("خطا در تغییر وضعیت سرور");
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/mcp/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "خطا در حذف سرور");
      }
      toast.success("سرور MCP با موفقیت حذف شد.");
      await loadServers();
    } catch (e: any) {
      toast.error(e.message || "خطا در حذف سرور");
    } finally {
      setDeletingId(null);
    }
  };

  const handleTestConnection = async (server: McpServer) => {
    setTestingServer(server);
    setTestResult(null);
    setIsTestOpen(true);
    setIsTestingConnection(true);

    try {
      const res = await fetch(`/api/admin/mcp/${server.id}/test`, {
        method: "POST",
      });
      const data = await res.json();
      setTestResult(data);
    } catch (e: any) {
      setTestResult({ connected: false, error: e.message });
    } finally {
      setIsTestingConnection(false);
    }
  };

  const fullEndpointUrl = typeof window !== "undefined"
    ? `${window.location.origin}/api/mcp`
    : "/api/mcp";

  const claudeDesktopSnippet = JSON.stringify(
    {
      mcpServers: {
        jahat: {
          url: `${fullEndpointUrl}?apiKey=${agentInfo?.apiKey || "YOUR_AGENT_API_KEY"}`,
          headers: {
            Authorization: `Bearer ${agentInfo?.apiKey || "YOUR_AGENT_API_KEY"}`,
          },
        },
      },
    },
    null,
    2
  );

  const cursorSnippet = JSON.stringify(
    {
      mcpServers: {
        jahat: {
          url: fullEndpointUrl,
          headers: {
            Authorization: `Bearer ${agentInfo?.apiKey || "YOUR_AGENT_API_KEY"}`,
          },
        },
      },
    },
    null,
    2
  );

  const zedSnippet = JSON.stringify(
    {
      context_servers: {
        jahat: {
          endpoint: fullEndpointUrl,
          headers: {
            Authorization: `Bearer ${agentInfo?.apiKey || "YOUR_AGENT_API_KEY"}`,
          },
        },
      },
    },
    null,
    2
  );

  const windsurfSnippet = JSON.stringify(
    {
      mcpServers: {
        jahat: {
          serverUrl: fullEndpointUrl,
          headers: {
            Authorization: `Bearer ${agentInfo?.apiKey || "YOUR_AGENT_API_KEY"}`,
          },
        },
      },
    },
    null,
    2
  );

  const curlSnippet = `curl -X POST "${fullEndpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${agentInfo?.apiKey || "YOUR_AGENT_API_KEY"}" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list"
  }'`;

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 font-sans text-right" dir="rtl">
      {/* Breadcrumb Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
          <Link href="/admin/ai" className="hover:text-[#7122fa] transition flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#7122fa]" />
            <span>مرکز هوش مصنوعی</span>
          </Link>
          <span>/</span>
          <span className="text-foreground">سرورها و ابزارهای MCP</span>
        </div>

        <Link href="/admin/ai">
          <button
            type="button"
            className="px-4 py-2 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-1.5"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به مرکز AI</span>
          </button>
        </Link>
      </div>

      {/* Top Banner */}
      <div className="rounded-[32px] bg-gradient-to-b from-card to-muted/30 border border-border/80 p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-[22px] bg-[#7122fa]/10 text-[#7122fa] flex items-center justify-center shrink-0 shadow-xs border border-[#7122fa]/20">
            <Bot className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-[#7122fa] uppercase">
              <span>Model Context Protocol (MCP)</span>
              <span>•</span>
              <span>ادغام عامل‌های هوش مصنوعی و اتوماسیون</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              پروتکل کانتکست مدل (MCP) و اتصال عامل‌ها
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              عامل‌های هوش مصنوعی متصل به سرور MCP سامانه تنها به امکاناتی دسترسی دارند که در ماتریس دسترسی‌ها (RBAC) برای نقش <code className="font-mono text-xs text-[#7122fa]">AGENT</code> مجاز شده باشند.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-stretch md:self-auto shrink-0">
          <Link
            href="/admin/settings/roles"
            className="px-4 py-2.5 rounded-[20px] bg-[#7122fa]/10 hover:bg-[#7122fa]/20 text-[#7122fa] text-xs font-bold border border-[#7122fa]/30 transition flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>تنظیم مجوزهای نقش AGENT در RBAC</span>
          </Link>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex items-center gap-2 border-b border-border/60 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("inbound")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-[20px] text-xs font-bold transition ${
            activeTab === "inbound"
              ? "bg-[#7122fa] text-white shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>سرور MCP برای عامل‌های هوش مصنوعی (Inbound Server)</span>
          {agentInfo && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white font-mono">
              {agentInfo.allowedToolsCount}/{agentInfo.totalTools} فعال
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("outbound")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-[20px] text-xs font-bold transition ${
            activeTab === "outbound"
              ? "bg-[#0381fe] text-white shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Server className="w-4 h-4" />
          <span>اتصال به سرورهای خارجی MCP (Outbound Tools)</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted font-mono">
            {servers.length}
          </span>
        </button>
      </div>

      {/* --- TAB 1: INBOUND AGENT SERVER --- */}
      {activeTab === "inbound" && (
        <div className="space-y-8 animate-in fade-in-50 duration-200">
          {isLoadingAgent ? (
            <div className="flex flex-col items-center justify-center p-16 bg-card rounded-[28px] border border-border/70">
              <Loader2 className="w-8 h-8 animate-spin text-[#7122fa] mb-3" />
              <p className="text-xs text-muted-foreground">در حال بارگذاری وضعیت سرور MCP و دسترسی‌های عامل...</p>
            </div>
          ) : (
            <>
              {/* Credentials & Endpoint Card */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Endpoint URL Card */}
                <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground">اندپوینت سرور MCP</span>
                    <Badge variant="outline" className="text-[10px] font-mono text-[#00c9a7] border-[#00c9a7]/30 bg-[#00c9a7]/5">
                      JSON-RPC 2.0
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-[18px] bg-muted/40 border border-border/50">
                    <span className="font-mono text-xs text-foreground truncate ltr text-left flex-1 pl-2">
                      {fullEndpointUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(fullEndpointUrl, "endpoint")}
                      className="p-1.5 rounded-[12px] bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition shadow-xs shrink-0"
                      title="کپی آدرس"
                    >
                      {copiedField === "endpoint" ? <Check className="w-4 h-4 text-[#00c9a7]" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    آدرس استاندارد برای کلاینت‌های Claude Desktop، Cursor، Windsurf یا عامل‌های سفارشی پایتون و تایپ‌اسکریپت.
                  </p>
                </div>

                {/* API Key Card */}
                <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground">کلید دسترسی عامل (Agent API Key)</span>
                    <Badge variant="outline" className="text-[10px] font-mono text-[#7122fa] border-[#7122fa]/30 bg-[#7122fa]/5">
                      نقش AGENT
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-[18px] bg-muted/40 border border-border/50 gap-2">
                    <span className="font-mono text-xs text-foreground truncate ltr text-left flex-1 pl-2">
                      {showApiKey ? agentInfo?.apiKey : "••••••••••••••••••••••••••••••••"}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="p-1.5 rounded-[12px] bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition shadow-xs"
                        title={showApiKey ? "مخفی کردن" : "نمایش کلید"}
                      >
                        {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(agentInfo?.apiKey || "", "apikey")}
                        className="p-1.5 rounded-[12px] bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition shadow-xs"
                        title="کپی کلید"
                      >
                        {copiedField === "apikey" ? <Check className="w-4 h-4 text-[#00c9a7]" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <p className="text-[11px] text-muted-foreground">
                      در هدر <code className="font-mono text-[10px]">Authorization: Bearer &lt;KEY&gt;</code> ارسال شود.
                    </p>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <button
                          type="button"
                          className="text-[11px] font-bold text-[#ff647c] hover:underline"
                        >
                          بازتولید کلید
                        </button>
                      </AlertDialogTrigger>
                      <AlertDialogContent dir="rtl" className="rounded-[28px] text-right">
                        <AlertDialogHeader className="text-right sm:text-right">
                          <AlertDialogTitle className="text-base font-bold">بازتولید کلید دسترسی عامل؟</AlertDialogTitle>
                          <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
                            با صدور کلید جدید، کلید قبلی بلافاصله باطل شده و تمام عامل‌های فعال با کلید قبلی قطع خواهند شد. آیا اطمینان دارید؟
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter className="gap-2 sm:justify-start">
                          <AlertDialogAction
                            onClick={handleRegenerateKey}
                            className="rounded-[20px] bg-[#ff647c] hover:bg-[#e0536a] text-white text-xs font-bold"
                          >
                            بله، کلید جدید صادر شود
                          </AlertDialogAction>
                          <AlertDialogCancel className="rounded-[20px] text-xs font-bold">انصراف</AlertDialogCancel>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>

                {/* RBAC Sync Status Card */}
                <div className="rounded-[28px] bg-gradient-to-br from-[#7122fa]/5 to-card border border-[#7122fa]/20 p-6 shadow-xs flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#7122fa]">همگام‌سازی زنده RBAC</span>
                      <ShieldCheck className="w-5 h-5 text-[#7122fa]" />
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-3xl font-black text-foreground">
                        {agentInfo?.allowedToolsCount.toLocaleString("fa-IR")}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ابزار از {agentInfo?.totalTools.toLocaleString("fa-IR")} ابزار سامانه فعال است
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    هر تغییری در ماتریس دسترسی‌ها فوراً لیست <code className="font-mono text-[10px]">tools/list</code> و مجوزهای اجرای ابزارها را برای ایجنت‌ها تغییر می‌دهد.
                  </p>
                  <Link
                    href="/admin/settings/roles"
                    className="w-full py-2 rounded-[16px] bg-[#7122fa] hover:bg-[#5e17d6] text-white text-xs font-bold text-center transition flex items-center justify-center gap-1.5"
                  >
                    <span>مدیریت دسترسی‌های عامل در RBAC</span>
                    <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                  </Link>
                </div>
              </div>

              {/* Quick Config Snippets for AI Clients */}
              <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-[14px] bg-[#0381fe]/10 text-[#0381fe]">
                      <Code className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">
                        پیکربندی سریع کلاینت‌های هوش مصنوعی (MCP Config Snippets)
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        کد کانفیگ آماده جهت اتصال مستقیم دستیارهای Claude Desktop، Cursor، Zed و ابزارهای توسعه به سرور MCP سامانه
                      </p>
                    </div>
                  </div>

                  {/* Client Switcher Tabs */}
                  <div className="flex items-center bg-muted/60 p-1 rounded-[16px] border border-border/70 self-start sm:self-auto overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setSelectedSnippetClient("claude")}
                      className={`px-3 py-1.5 rounded-[12px] text-xs font-bold transition whitespace-nowrap ${
                        selectedSnippetClient === "claude"
                          ? "bg-card text-[#0381fe] shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Claude Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSnippetClient("cursor")}
                      className={`px-3 py-1.5 rounded-[12px] text-xs font-bold transition whitespace-nowrap ${
                        selectedSnippetClient === "cursor"
                          ? "bg-card text-[#7122fa] shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Cursor
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSnippetClient("zed")}
                      className={`px-3 py-1.5 rounded-[12px] text-xs font-bold transition whitespace-nowrap ${
                        selectedSnippetClient === "zed"
                          ? "bg-card text-[#00c9a7] shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Zed
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSnippetClient("windsurf")}
                      className={`px-3 py-1.5 rounded-[12px] text-xs font-bold transition whitespace-nowrap ${
                        selectedSnippetClient === "windsurf"
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Windsurf
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSnippetClient("curl")}
                      className={`px-3 py-1.5 rounded-[12px] text-xs font-bold transition whitespace-nowrap ${
                        selectedSnippetClient === "curl"
                          ? "bg-card text-[#ff8c00] shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      cURL
                    </button>
                  </div>
                </div>

                {/* Render Selected Snippet */}
                {selectedSnippetClient === "claude" && (
                  <JsonSnippet
                    code={claudeDesktopSnippet}
                    filename="claude_desktop_config.json"
                    language="json"
                  />
                )}

                {selectedSnippetClient === "cursor" && (
                  <JsonSnippet
                    code={cursorSnippet}
                    filename="~/.cursor/mcp.json"
                    language="json"
                  />
                )}

                {selectedSnippetClient === "zed" && (
                  <JsonSnippet
                    code={zedSnippet}
                    filename="settings.json (context_servers)"
                    language="json"
                  />
                )}

                {selectedSnippetClient === "windsurf" && (
                  <JsonSnippet
                    code={windsurfSnippet}
                    filename="~/.codeium/windsurf/mcp_config.json"
                    language="json"
                  />
                )}

                {selectedSnippetClient === "curl" && (
                  <JsonSnippet
                    code={curlSnippet}
                    filename="mcp_tools_list.sh"
                    language="bash"
                  />
                )}
              </div>

              {/* Live RBAC Tool Authorization Matrix */}
              <div className="rounded-[28px] bg-card border border-border/70 overflow-hidden shadow-xs space-y-4 p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/50">
                  <div>
                    <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#7122fa]" />
                      وضعیت ابزارهای سرور MCP بر اساس ماتریس RBAC نقش AGENT
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      ابزارهایی که در وضعیت «مسدود» قرار دارند، در متد <code className="font-mono text-[10px]">tools/list</code> برای ایجنت ظاهر نشده و در صورت فراخوانی خطای عدم دسترسی برمی‌گردانند.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-muted-foreground">
                      {agentInfo?.allowedToolsCount} مجاز / {(agentInfo?.totalTools || 0) - (agentInfo?.allowedToolsCount || 0)} مسدود
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
                  {agentInfo?.tools.map((tool) => (
                    <div
                      key={tool.name}
                      className={`p-4 rounded-[22px] border transition flex flex-col justify-between space-y-3 ${
                        tool.isAllowed
                          ? "bg-muted/10 border-border/60"
                          : "bg-muted/30 border-dashed border-border/60 opacity-65"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs text-foreground">{tool.name}</span>
                            <code className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                              {tool.permissionKey}
                            </code>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">{tool.description}</p>
                        </div>
                        <Badge
                          variant={tool.isAllowed ? "default" : "secondary"}
                          className={`text-[10px] shrink-0 font-bold ${
                            tool.isAllowed
                              ? "bg-[#00c9a7]/10 text-[#00c9a7] border border-[#00c9a7]/20 hover:bg-[#00c9a7]/20"
                              : "bg-[#ff647c]/10 text-[#ff647c] border border-[#ff647c]/20 hover:bg-[#ff647c]/20"
                          }`}
                        >
                          {tool.isAllowed ? "مجاز در RBAC" : "مسدود در RBAC"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Tool Playground */}
              <div className="rounded-[28px] bg-card border border-border/70 p-6 shadow-xs space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-border/50">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-[16px] bg-[#7122fa]/10 text-[#7122fa]">
                      <Terminal className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-foreground">کنسول آزمایش فراخوانی ابزارها (MCP Playground)</h3>
                      <p className="text-xs text-muted-foreground">اجرای آزمایشی ابزارها با احراز هویت و سطوح دسترسی واقعی نقش AGENT</p>
                    </div>
                  </div>
                  <Button
                    onClick={handleExecutePlaygroundTool}
                    disabled={isCallingTool || !selectedToolName}
                    className="bg-[#7122fa] hover:bg-[#5e17d6] text-white text-xs font-bold gap-2 rounded-[18px] px-5"
                  >
                    {isCallingTool ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                    <span>اجرا با دسترسی AGENT</span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Tool Selection & Input Schema */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-foreground">انتخاب ابزار جهت تست:</Label>
                      <select
                        value={selectedToolName}
                        onChange={(e) => {
                          setSelectedToolName(e.target.value);
                          setToolCallResult(null);
                        }}
                        className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 text-xs font-mono outline-none focus:border-[#7122fa]"
                      >
                        {agentInfo?.tools.map((t) => (
                          <option key={t.name} value={t.name}>
                            {t.name} ({t.isAllowed ? "مجاز" : "مسدود"}) - {t.permissionKey}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-foreground">آرگومان‌های ورودی (JSON Arguments):</Label>
                      <Textarea
                        value={testArgsJson}
                        onChange={(e) => setTestArgsJson(e.target.value)}
                        placeholder='{"limit": 5}'
                        className="font-mono text-xs rounded-[18px] p-3 ltr text-left bg-muted/20 border-border/70"
                        rows={6}
                      />
                    </div>
                  </div>

                  {/* Execution Response rendered with JsonSnippet */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-foreground">
                      پاسخ دریافتی از سرور MCP (JSON-RPC 2.0 Response):
                    </Label>
                    {isCallingTool ? (
                      <div className="rounded-[20px] bg-card border border-border/70 p-6 flex flex-col items-center justify-center text-muted-foreground gap-2 min-h-52">
                        <Loader2 className="w-6 h-6 animate-spin text-[#7122fa]" />
                        <span className="text-xs">در حال ارسال متد tools/call و ارزیابی دسترسی RBAC...</span>
                      </div>
                    ) : toolCallResult ? (
                      <JsonSnippet
                        code={JSON.stringify(toolCallResult, null, 2)}
                        filename="jsonrpc_response.json"
                        language="json"
                        maxHeight="300px"
                        statusBadge={{
                          label: toolCallResult.error || toolCallResult.result?.isError ? "خطای اجرا" : "موفقیت‌آمیز ۲۰۰",
                          variant: toolCallResult.error || toolCallResult.result?.isError ? "error" : "success",
                        }}
                      />
                    ) : (
                      <div className="rounded-[20px] bg-muted/20 border border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground italic min-h-48 flex items-center justify-center">
                        هنوز تستی اجرا نشده است. روی دکمه «اجرا با دسترسی AGENT» کلیک کنید.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* --- TAB 2: OUTBOUND MCP CONNECTIONS --- */}
      {activeTab === "outbound" && (
        <div className="space-y-6 animate-in fade-in-50 duration-200">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-card p-6 rounded-[28px] border border-border/70 shadow-xs">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                سرورهای خارجی متصل به دستیار هوش مصنوعی
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                اتصال ابزارهای سرورهای خارجی (SSE، Stdio و HTTP) به دستیار هوش مصنوعی سامانه
              </p>
            </div>

            <Button onClick={handleOpenCreate} className="gap-1.5 rounded-[20px] bg-[#0381fe] hover:bg-[#006bd1] text-xs font-bold text-white shadow-xs">
              <Plus className="w-4 h-4" />
              اتصال سرور MCP جدید
            </Button>
          </div>

          {isLoadingServers ? (
            <div className="flex flex-col items-center justify-center p-12 bg-card rounded-[28px] border">
              <Loader2 className="w-8 h-8 animate-spin text-[#0381fe] mb-2" />
              <p className="text-xs text-muted-foreground">در حال دریافت لیست سرورهای MCP...</p>
            </div>
          ) : servers.length === 0 ? (
            <div className="text-center p-12 bg-card rounded-[28px] border border-dashed border-border/80">
              <Server className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground">هیچ سرور خارجی MCP ثبت نشده است</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                با اتصال سرورهای MCP (از طریق پروتکل‌های SSE یا HTTP)، دستیار هوش مصنوعی می‌تواند به ابزارهای خارجی دسترسی پیدا کند.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {servers.map((server) => (
                <Card
                  key={server.id}
                  className="bg-card hover:shadow-md transition-shadow flex flex-col justify-between rounded-[24px] border-border/70"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base font-bold flex items-center gap-2">
                          {server.name}
                        </CardTitle>
                        <Badge variant="outline" className="text-[10px] mt-1 font-mono uppercase">
                          {server.type}
                        </Badge>
                      </div>

                      <Switch
                        checked={server.isEnabled}
                        onCheckedChange={(val) => handleToggleEnabled(server, val)}
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4 pt-0 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      {server.url && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono bg-muted/40 p-2 rounded-[14px] border border-border/50 truncate ltr text-left">
                          <Globe className="w-3.5 h-3.5 shrink-0 text-[#0381fe]" />
                          <span className="truncate">{server.url}</span>
                        </div>
                      )}

                      {server.command && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono bg-muted/40 p-2 rounded-[14px] border border-border/50 truncate ltr text-left">
                          <Terminal className="w-3.5 h-3.5 shrink-0 text-[#ffa100]" />
                          <span className="truncate">{server.command}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t text-xs">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1.5 text-[#0381fe] border-[#0381fe]/30 rounded-[14px]"
                        onClick={() => handleTestConnection(server)}
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        تست اتصال و ابزارها
                      </Button>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 rounded-[12px]"
                          onClick={() => handleOpenEdit(server)}
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-[#ff647c] hover:text-[#ff647c] rounded-[12px]"
                          onClick={() => handleDelete(server.id)}
                          loading={deletingId === server.id}
                          disabled={Boolean(deletingId)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Outbound Create / Edit Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent dir="rtl" className="sm:max-w-xl text-right rounded-[28px]">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle className="text-base font-bold">
              {editingServer ? "ویرایش تنظیمات سرور MCP" : "اتصال سرور جدید MCP"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              مشخصات اتصال به سرویس پروتکل کانتکست مدل را برای افزودن ابزارهای هوشمند وارد کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">نام سرور (Server Name)</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: GitHub Tools یا Database Explorer"
                className="rounded-[16px] text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">نوع انتقال داده (Transport Type)</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={type === "sse" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setType("sse")}
                  className="flex-1 text-xs rounded-[16px]"
                >
                  SSE (Server-Sent Events)
                </Button>
                <Button
                  type="button"
                  variant={type === "http" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setType("http")}
                  className="flex-1 text-xs rounded-[16px]"
                >
                  HTTP (JSON-RPC)
                </Button>
                <Button
                  type="button"
                  variant={type === "stdio" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setType("stdio")}
                  className="flex-1 text-xs rounded-[16px]"
                >
                  Stdio (Local CLI)
                </Button>
              </div>
            </div>

            {type !== "stdio" ? (
              <div className="space-y-1">
                <Label className="text-xs font-semibold">آدرس اینترنتی سرور (Endpoint URL)</Label>
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://mcp.mycompany.com/sse"
                  className="font-mono text-xs rounded-[16px] ltr text-left"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <Label className="text-xs font-semibold">دستور اجرایی (CLI Command)</Label>
                <Input
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  placeholder="npx -y @modelcontextprotocol/server-postgres"
                  className="font-mono text-xs rounded-[16px] ltr text-left"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs font-semibold">هدرهای احراز هویت سفارشی (JSON Headers)</Label>
              <Textarea
                value={headersJson}
                onChange={(e) => setHeadersJson(e.target.value)}
                placeholder='{\n  "Authorization": "Bearer YOUR_TOKEN"\n}'
                className="font-mono text-xs rounded-[16px] ltr text-left"
                rows={3}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <Label className="text-xs font-semibold">فعال بودن در دستیار هوش مصنوعی</Label>
              <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              disabled={isSubmitting}
              className="rounded-[18px] text-xs"
            >
              انصراف
            </Button>
            <Button onClick={handleSaveServer} disabled={isSubmitting} className="rounded-[18px] text-xs bg-[#0381fe] hover:bg-[#006bd1] text-white">
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin ml-2" />}
              ذخیره سرور
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Outbound Test Connection Dialog */}
      <Dialog open={isTestOpen} onOpenChange={setIsTestOpen}>
        <DialogContent dir="rtl" className="sm:max-w-2xl text-right rounded-[28px]">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Wrench className="w-5 h-5 text-[#0381fe]" />
              تست اتصال و ابزارهای سرور: {testingServer?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              بررسی وضعیت ارتباط، پاسخگویی هندشیک و استخراج لیست ابزارهای فعال (Tools)
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {isTestingConnection ? (
              <div className="flex flex-col items-center justify-center p-8 space-y-2">
                <Loader2 className="w-8 h-8 animate-spin text-[#0381fe]" />
                <p className="text-xs text-muted-foreground">در حال ارتباط با سرور MCP...</p>
              </div>
            ) : testResult ? (
              <div className="space-y-4">
                <div
                  className={`p-3 rounded-[18px] border flex items-center justify-between ${
                    testResult.connected
                      ? "bg-[#00c9a7]/10 text-[#00c9a7] border-[#00c9a7]/30"
                      : "bg-[#ff647c]/10 text-[#ff647c] border-[#ff647c]/30"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {testResult.connected ? (
                      <CheckCircle2 className="w-4 h-4 text-[#00c9a7]" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#ff647c]" />
                    )}
                    {testResult.connected
                      ? "اتصال با موفقیت برقرار شد"
                      : "خطا در اتصال به سرور"}
                  </div>
                  <Badge variant="secondary" className="text-xs font-mono">
                    {testResult.toolsCount || 0} ابزار شناسایی شد
                  </Badge>
                </div>

                {testResult.tools && testResult.tools.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-muted-foreground">
                      ابزارهای در دسترس (Discovered Tools):
                    </Label>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {testResult.tools.map((tool: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-[14px] border bg-muted/30 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between font-mono font-bold text-[#0381fe]">
                            <span>{tool.name}</span>
                            <Code className="w-3.5 h-3.5 text-muted-foreground" />
                          </div>
                          {tool.description && (
                            <p className="text-[11px] text-muted-foreground">
                              {tool.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Raw Handshake & Discovery JSON */}
                <div className="space-y-1.5 pt-1">
                  <Label className="text-xs font-semibold text-muted-foreground">
                    پاسخ خام JSON سرور:
                  </Label>
                  <JsonSnippet
                    code={JSON.stringify(testResult, null, 2)}
                    filename={`${testingServer?.name || "server"}_test.json`}
                    language="json"
                    maxHeight="200px"
                    statusBadge={{
                      label: testResult.connected ? "اتصال برقرار" : "خطا",
                      variant: testResult.connected ? "success" : "error",
                    }}
                  />
                </div>
              </div>
            ) : null}
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button variant="outline" onClick={() => setIsTestOpen(false)} className="rounded-[18px] text-xs">
              بستن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
