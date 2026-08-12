"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, X, Save } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";

// Common model options for combobox
const AVAILABLE_MODELS = [
  { value: "9router/gemini-3.6-flash", label: "9router/gemini-3.6-flash" },
  { value: "9router/deepseek-v4-flash", label: "9router/deepseek-v4-flash" },
  { value: "9router/gemini-3.1-pro", label: "9router/gemini-3.1-pro" },
  { value: "9router/gemini-3.1-flash-image", label: "9router/gemini-3.1-flash-image" },
  { value: "gemini-3.6-flash", label: "Google / gemini-3.6-flash" },
  { value: "gemini-3.1-pro", label: "Google / gemini-3.1-pro" },
  { value: "gemini-3.1-flash-image-preview", label: "Google / gemini-3.1-flash-image-preview" },
  { value: "gpt-4o-mini", label: "OpenAI / gpt-4o-mini" },
  { value: "dall-e-3", label: "OpenAI / dall-e-3" },
  { value: "anthropic/claude-3.5-sonnet", label: "OpenRouter / claude-3.5-sonnet" },
];

export function ModelMatrixForm({ defaultTasks, initialConfigs, saveAllConfigs }: any) {
  const [configs, setConfigs] = useState(() => {
    const state: any = {};
    defaultTasks.forEach((task: any) => {
      const config = initialConfigs.find((c: any) => c.taskName === task.id) || {
        primaryModelName: '9router/gemini-3.6-flash',
        fallback1ModelName: 'gemini-3.6-flash',
        fallback2ModelName: 'gpt-4o-mini'
      };

      const fallbacks = [];
      if (config.fallback1ModelName) fallbacks.push(config.fallback1ModelName);
      if (config.fallback2ModelName) fallbacks.push(config.fallback2ModelName);

      state[task.id] = {
        primary: config.primaryModelName,
        fallbacks: fallbacks
      };
    });
    return state;
  });

  const updatePrimary = (taskId: string, val: string) => {
    setConfigs((prev: any) => ({
      ...prev,
      [taskId]: { ...prev[taskId], primary: val }
    }));
  };

  const updateFallback = (taskId: string, index: number, val: string) => {
    setConfigs((prev: any) => {
      const newFallbacks = [...prev[taskId].fallbacks];
      newFallbacks[index] = val;
      return {
        ...prev,
        [taskId]: { ...prev[taskId], fallbacks: newFallbacks }
      };
    });
  };

  const addFallback = (taskId: string) => {
    setConfigs((prev: any) => {
      if (prev[taskId].fallbacks.length >= 2) return prev;
      return {
        ...prev,
        [taskId]: { ...prev[taskId], fallbacks: [...prev[taskId].fallbacks, ""] }
      };
    });
  };

  const removeFallback = (taskId: string, index: number) => {
    setConfigs((prev: any) => {
      const newFallbacks = [...prev[taskId].fallbacks];
      newFallbacks.splice(index, 1);
      return {
        ...prev,
        [taskId]: { ...prev[taskId], fallbacks: newFallbacks }
      };
    });
  };

  const handleSaveAll = () => {
    saveAllConfigs(configs);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end mb-4">
        <Button onClick={handleSaveAll} className="flex items-center gap-2">
          <Save className="w-4 h-4" /> Save All Configuration
        </Button>
      </div>
      {defaultTasks.map((task: any) => {
        const taskConfig = configs[task.id];
        return (
          <Card key={task.id}>
            <CardHeader className="bg-gray-50 border-b py-3">
              <CardTitle className="text-lg">{task.name}</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-1/4">
                  <label className="text-sm font-medium text-primary">Primary Route</label>
                </div>
                <div className="flex-1">
                  <Combobox
                    options={AVAILABLE_MODELS}
                    value={taskConfig.primary}
                    onChange={(val) => updatePrimary(task.id, val)}
                    placeholder="Select model..."
                  />
                </div>
              </div>

              {taskConfig.fallbacks.map((fb: string, index: number) => (
                <div key={index} className="flex items-center gap-4">
                  <div className="w-1/4">
                    <label className="text-sm font-medium text-gray-500">Fallback {index + 1}</label>
                  </div>
                  <div className="flex-1 flex gap-2">
                    <div className="flex-1">
                      <Combobox
                        options={AVAILABLE_MODELS}
                        value={fb}
                        onChange={(val) => updateFallback(task.id, index, val)}
                        placeholder="Select fallback model..."
                      />
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => removeFallback(task.id, index)} className="text-red-500 shrink-0">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}

              {taskConfig.fallbacks.length < 2 && (
                <div className="flex items-center gap-4 mt-2">
                  <div className="w-1/4"></div>
                  <Button variant="outline" size="sm" onClick={() => addFallback(task.id)} className="flex items-center gap-1 text-xs h-7">
                    <Plus className="h-3 w-3" /> Add Fallback
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
