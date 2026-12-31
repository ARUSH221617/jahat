"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt(): Promise<unknown> };

export function StudentInstall({ visible }: { visible: boolean }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    function available(event: Event) {
      const install = event as InstallPrompt;
      if (typeof install.prompt !== "function") return;
      event.preventDefault();
      setPrompt(install);
    }
    const clear = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", clear);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", clear);
    };
  }, []);
  if (!prompt || !visible) return null;
  return (
    <button
      className="student-install"
      onClick={() => {
        setPrompt(null);
        void prompt.prompt().catch(() => setPrompt(prompt));
      }}
    >
      <Download size={18} aria-hidden="true" />
      نصب برنامهٔ جهت
    </button>
  );
}
