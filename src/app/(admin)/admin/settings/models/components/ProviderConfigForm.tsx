"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X, Server, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { saveProviderConfig, removeProvider, testProviderConnection } from "../actions";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const PRESET_PROVIDERS = [
  { name: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  { name: "Google", baseUrl: "https://generativelanguage.googleapis.com/v1beta" },
  { name: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
  { name: "9Router", baseUrl: "https://9router.ai/v1" },
  { name: "Custom", baseUrl: "" },
];

export function ProviderConfigForm({ initialProviders }: any) {
  const [providers, setProviders] = useState(initialProviders || []);
  const [loadingTestId, setLoadingTestId] = useState<string | null>(null);
  const [loadingSaveId, setLoadingSaveId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; msg: string }>>({});

  const addProvider = () => {
    setProviders([...providers, { id: `temp-${Date.now()}`, name: 'Custom', baseUrl: '', apiKey: '', isActive: true, isNew: true }]);
  };

  const updateProvider = (index: number, key: string, val: any) => {
    const newProviders = [...providers];
    newProviders[index] = { ...newProviders[index], [key]: val };

    // Auto-fill baseUrl if preset selected
    if (key === 'name') {
       const preset = PRESET_PROVIDERS.find(p => p.name === val);
       if (preset && preset.name !== 'Custom') {
          newProviders[index].baseUrl = preset.baseUrl;
       }
    }

    setProviders(newProviders);
  };

  const handleSave = async (index: number) => {
    const p = providers[index];
    setLoadingSaveId(p.id);
    const res = await saveProviderConfig({
      id: p.isNew ? undefined : p.id,
      name: p.name,
      baseUrl: p.baseUrl,
      apiKey: p.apiKey,
      isActive: p.isActive,
    });
    setLoadingSaveId(null);
    if (res.success) {
      alert("Provider saved successfully.");
      // Realistically we'd want to refresh the page/data to get real ID
    } else {
      alert("Failed to save: " + res.error);
    }
  };

  const handleRemove = async (index: number) => {
    const p = providers[index];
    if (!p.isNew) {
      if (!confirm("Are you sure you want to remove this provider?")) return;
      await removeProvider(p.id);
    }
    const newProviders = [...providers];
    newProviders.splice(index, 1);
    setProviders(newProviders);
  };

  const handleTest = async (index: number) => {
    const p = providers[index];
    setLoadingTestId(p.id);
    const res = await testProviderConnection(p.name, p.baseUrl, p.apiKey);
    setTestResults({
      ...testResults,
      [p.id]: { success: res.success, msg: res.success ? 'Success' : res.error || 'Failed' }
    });
    setLoadingTestId(null);
  };

  return (
    <Card className="mb-6 border-blue-200">
      <CardHeader className="bg-blue-50 py-3 border-b border-blue-200">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg flex items-center gap-2 text-blue-900">
            <Server className="w-5 h-5" /> Provider Configuration
          </CardTitle>
          <Button size="sm" onClick={addProvider} className="flex items-center gap-1">
            <Plus className="w-4 h-4" /> Add Provider
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-6">
        {providers.length === 0 && (
           <div className="text-center text-gray-500 py-4 text-sm">No providers configured. Add one to enable models.</div>
        )}
        {providers.map((p: any, index: number) => (
          <div key={p.id} className="grid grid-cols-12 gap-4 items-end border-b pb-4 last:border-0 last:pb-0">
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-semibold text-gray-600">Provider Name</label>
              <Select value={PRESET_PROVIDERS.find(preset => preset.name === p.name) ? p.name : 'Custom'} onValueChange={(val) => updateProvider(index, 'name', val)}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent>
                  {PRESET_PROVIDERS.map((preset) => (
                    <SelectItem key={preset.name} value={preset.name}>{preset.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(!PRESET_PROVIDERS.find(preset => preset.name === p.name) || p.name === 'Custom') && (
                <Input className="mt-2 h-9" placeholder="Custom Name" value={p.name} onChange={(e) => updateProvider(index, 'name', e.target.value)} />
              )}
            </div>
            <div className="col-span-4 space-y-1">
              <label className="text-xs font-semibold text-gray-600">Base URL (Optional)</label>
              <Input className="h-9" placeholder="https://..." value={p.baseUrl || ''} onChange={(e) => updateProvider(index, 'baseUrl', e.target.value)} />
            </div>
            <div className="col-span-3 space-y-1">
              <label className="text-xs font-semibold text-gray-600">API Key</label>
              <Input className="h-9" type="password" placeholder="sk-..." value={p.apiKey || ''} onChange={(e) => updateProvider(index, 'apiKey', e.target.value)} />
            </div>
            <div className="col-span-3 flex items-center gap-2 justify-end pb-[2px]">
              {testResults[p.id] && (
                 <div className="flex items-center" title={testResults[p.id].msg}>
                    {testResults[p.id].success ? <CheckCircle2 className="w-5 h-5 text-green-500" /> : <XCircle className="w-5 h-5 text-red-500" />}
                 </div>
              )}
              <Button variant="secondary" size="sm" onClick={() => handleTest(index)} disabled={loadingTestId === p.id || !p.name}>
                {loadingTestId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : "Test"}
              </Button>
              <Button size="sm" onClick={() => handleSave(index)} disabled={loadingSaveId === p.id || !p.name}>
                {loadingSaveId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
              </Button>
              <Button variant="ghost" size="icon" onClick={() => handleRemove(index)} className="text-red-500">
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
