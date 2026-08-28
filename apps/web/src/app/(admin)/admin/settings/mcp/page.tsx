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
} from "lucide-react";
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
import { Label } from "@/components/ui/admin/label";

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

export default function McpSettingsPage() {
  const [servers, setServers] = useState<McpServer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Dialog States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<McpServer | null>(null);
  const [isTestOpen, setIsTestOpen] = useState(false);
  const [testingServer, setTestingServer] = useState<McpServer | null>(null);
  const [testResult, setTestResult] = useState<any | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);

  // Form State
  const [name, setName] = useState("");
  const [type, setType] = useState<"sse" | "http" | "stdio">("sse");
  const [url, setUrl] = useState("");
  const [command, setCommand] = useState("");
  const [headersJson, setHeadersJson] = useState("");
  const [isEnabled, setIsEnabled] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadServers = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/mcp");
      if (!res.ok) throw new Error("Failed to load MCP servers");
      const data = await res.json();
      setServers(Array.isArray(data) ? data : []);
    } catch (e: any) {
      toast.error(e.message || "Error loading MCP servers");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadServers();
  }, []);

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
    setHeadersJson(
      server.headers ? JSON.stringify(server.headers, null, 2) : ""
    );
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
      } catch (e) {
        toast.error("فرمت JSON هدرها نامعتبر است.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint = editingServer
        ? `/api/admin/mcp/${editingServer.id}`
        : "/api/admin/mcp";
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
    } catch (e) {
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

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-neutral-900 p-6 rounded-xl border shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 dark:bg-blue-950/50">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              سرورهای MCP (Model Context Protocol)
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              مدیریت اتصالات ابزارهای خارجی، سیستم‌های داده و سرورهای هوشمند پروتکل کانتکست مدل
            </p>
          </div>
        </div>

        <Button onClick={handleOpenCreate} className="gap-1.5">
          <Plus className="w-4 h-4" />
          اتصال سرور MCP جدید
        </Button>
      </div>

      {/* Servers Grid / Table */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white dark:bg-neutral-900 rounded-xl border">
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-2" />
          <p className="text-xs text-muted-foreground">در حال دریافت لیست سرورهای MCP...</p>
        </div>
      ) : servers.length === 0 ? (
        <div className="text-center p-12 bg-white dark:bg-neutral-900 rounded-xl border">
          <Server className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <h3 className="text-base font-semibold">هیچ سرور MCP ثبت نشده است</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            با اتصال سرورهای MCP (از طریق پروتکل‌های SSE یا HTTP)، دستیار هوش مصنوعی می‌تواند به ابزارها و داده‌های سفارشی شما دسترسی پیدا کند.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {servers.map((server) => (
            <Card
              key={server.id}
              className="bg-white dark:bg-neutral-900 hover:shadow-md transition-shadow flex flex-col justify-between"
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
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono bg-muted/40 p-2 rounded border truncate">
                      <Globe className="w-3.5 h-3.5 shrink-0 text-primary" />
                      <span className="truncate">{server.url}</span>
                    </div>
                  )}

                  {server.command && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono bg-muted/40 p-2 rounded border truncate">
                      <Terminal className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                      <span className="truncate">{server.command}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t text-xs">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1.5 text-primary border-primary/30"
                    onClick={() => handleTestConnection(server)}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    تست اتصال و ابزارها
                  </Button>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => handleOpenEdit(server)}
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-rose-500 hover:text-rose-600"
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

      {/* Create / Edit Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingServer ? "ویرایش تنظیمات سرور MCP" : "اتصال سرور جدید MCP"}
            </DialogTitle>
            <DialogDescription>
              مشخصات اتصال به سرویس پروتکل کانتکست مدل را برای افزودن ابزارهای هوشمند به دستیار وارد کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">نام سرور (Server Name)</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: GitHub Tools یا Database Explorer"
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
                  className="flex-1 text-xs"
                >
                  SSE (Server-Sent Events)
                </Button>
                <Button
                  type="button"
                  variant={type === "http" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setType("http")}
                  className="flex-1 text-xs"
                >
                  HTTP (JSON-RPC)
                </Button>
                <Button
                  type="button"
                  variant={type === "stdio" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setType("stdio")}
                  className="flex-1 text-xs"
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
                  className="font-mono text-xs"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <Label className="text-xs font-semibold">دستور اجرایی (CLI Command)</Label>
                <Input
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  placeholder="npx -y @modelcontextprotocol/server-postgres"
                  className="font-mono text-xs"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs font-semibold">هدرهای احراز هویت سفارشی (JSON Headers)</Label>
              <Textarea
                value={headersJson}
                onChange={(e) => setHeadersJson(e.target.value)}
                placeholder='{\n  "Authorization": "Bearer YOUR_TOKEN"\n}'
                className="font-mono text-xs"
                rows={3}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <Label className="text-xs font-semibold">فعال بودن در دستیار هوش مصنوعی</Label>
              <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              disabled={isSubmitting}
            >
              انصراف
            </Button>
            <Button onClick={handleSaveServer} disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin ml-2" />}
              ذخیره سرور
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Test Connection Dialog */}
      <Dialog open={isTestOpen} onOpenChange={setIsTestOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="w-5 h-5 text-primary" />
              تست اتصال و ابزارهای سرور: {testingServer?.name}
            </DialogTitle>
            <DialogDescription>
              بررسی وضعیت ارتباط، پاسخگویی هندشیک و استخراج لیست ابزارهای فعال (Tools)
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {isTestingConnection ? (
              <div className="flex flex-col items-center justify-center p-8 space-y-2">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-xs text-muted-foreground">در حال ارتباط با سرور MCP...</p>
              </div>
            ) : testResult ? (
              <div className="space-y-4">
                <div
                  className={`p-3 rounded-lg border flex items-center justify-between ${
                    testResult.connected
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
                      : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {testResult.connected ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600" />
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
                          className="p-2.5 rounded-lg border bg-muted/30 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between font-mono font-bold text-primary">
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
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTestOpen(false)}>
              بستن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
