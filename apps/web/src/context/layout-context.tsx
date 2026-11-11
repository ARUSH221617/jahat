"use client";

import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";

export interface GlobalSettings {
  currency: string;
  siteName: string;
  zarinpalActive?: boolean;
  [key: string]: any;
}

export interface LayoutContextValue {
  session: any;
  settings: GlobalSettings;
  isLoadingSettings: boolean;
  refreshSettings: () => Promise<void>;
}

const defaultSettings: GlobalSettings = {
  currency: "IRT",
  siteName: "مؤسسه آموزشی جهت",
};

const LayoutContext = createContext<LayoutContextValue>({
  session: null,
  settings: defaultSettings,
  isLoadingSettings: false,
  refreshSettings: async () => {},
});

let cachedSettingsPromise: Promise<GlobalSettings> | null = null;

async function fetchSettingsOnce(): Promise<GlobalSettings> {
  if (cachedSettingsPromise) return cachedSettingsPromise;

  cachedSettingsPromise = (async () => {
    try {
      const res = await fetch("/api/settings");
      if (!res.ok) return defaultSettings;
      const data = await res.json();
      return {
        ...defaultSettings,
        ...(typeof data === "object" ? data : {}),
      };
    } catch {
      return defaultSettings;
    }
  })();

  return cachedSettingsPromise;
}

export function LayoutProvider({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings?: Partial<GlobalSettings>;
}) {
  const { data: session } = useSession();
  const [settings, setSettings] = useState<GlobalSettings>({
    ...defaultSettings,
    ...(initialSettings || {}),
  });
  const [isLoadingSettings, setIsLoadingSettings] = useState(!initialSettings);

  const loadSettings = async () => {
    setIsLoadingSettings(true);
    const loaded = await fetchSettingsOnce();
    setSettings(loaded);
    setIsLoadingSettings(false);
  };

  useEffect(() => {
    if (!initialSettings) {
      loadSettings();
    }
  }, [initialSettings]);

  const refreshSettings = async () => {
    cachedSettingsPromise = null;
    await loadSettings();
  };

  const value = useMemo(
    () => ({
      session,
      settings,
      isLoadingSettings,
      refreshSettings,
    }),
    [session, settings, isLoadingSettings]
  );

  return (
    <LayoutContext.Provider value={value}>
      {children}
    </LayoutContext.Provider>
  );
}

export function useLayoutContext() {
  return useContext(LayoutContext);
}
