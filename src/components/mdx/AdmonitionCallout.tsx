import React from 'react';
import {
  Lightbulb,
  Info,
  AlertTriangle,
  AlertOctagon,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type AdmonitionType = 'tip' | 'note' | 'info' | 'warning' | 'danger' | 'caution';

interface AdmonitionConfig {
  defaultTitle: string;
  icon: React.ElementType;
  containerClass: string;
  badgeClass: string;
  titleClass: string;
}

const ADMONITION_CONFIGS: Record<AdmonitionType, AdmonitionConfig> = {
  tip: {
    defaultTitle: 'نکته کاربردی',
    icon: Lightbulb,
    containerClass: 'border-emerald-500/80 bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-950 dark:text-emerald-100',
    badgeClass: 'bg-emerald-500 text-white',
    titleClass: 'text-emerald-800 dark:text-emerald-300',
  },
  note: {
    defaultTitle: 'یادداشت',
    icon: BookOpen,
    containerClass: 'border-blue-500/80 bg-blue-50/70 dark:bg-blue-950/25 text-blue-950 dark:text-blue-100',
    badgeClass: 'bg-blue-500 text-white',
    titleClass: 'text-blue-800 dark:text-blue-300',
  },
  info: {
    defaultTitle: 'اطلاعات مهم',
    icon: Info,
    containerClass: 'border-sky-500/80 bg-sky-50/70 dark:bg-sky-950/25 text-sky-950 dark:text-sky-100',
    badgeClass: 'bg-sky-500 text-white',
    titleClass: 'text-sky-800 dark:text-sky-300',
  },
  warning: {
    defaultTitle: 'هشدار',
    icon: AlertTriangle,
    containerClass: 'border-amber-500/80 bg-amber-50/70 dark:bg-amber-950/25 text-amber-950 dark:text-amber-100',
    badgeClass: 'bg-amber-500 text-white',
    titleClass: 'text-amber-800 dark:text-amber-300',
  },
  danger: {
    defaultTitle: 'توجه مهم و امنیتی',
    icon: AlertOctagon,
    containerClass: 'border-red-500/80 bg-red-50/70 dark:bg-red-950/25 text-red-950 dark:text-red-100',
    badgeClass: 'bg-red-500 text-white',
    titleClass: 'text-red-800 dark:text-red-300',
  },
  caution: {
    defaultTitle: 'احتیاط',
    icon: AlertCircle,
    containerClass: 'border-orange-500/80 bg-orange-50/70 dark:bg-orange-950/25 text-orange-950 dark:text-orange-100',
    badgeClass: 'bg-orange-500 text-white',
    titleClass: 'text-orange-800 dark:text-orange-300',
  },
};

interface AdmonitionCalloutProps {
  type?: string;
  title?: string;
  children: React.ReactNode;
}

export const AdmonitionCallout: React.FC<AdmonitionCalloutProps> = ({
  type = 'note',
  title,
  children,
}) => {
  const normalizedType = (type?.toLowerCase() || 'note') as AdmonitionType;
  const config = ADMONITION_CONFIGS[normalizedType] || ADMONITION_CONFIGS.note;
  const IconComponent = config.icon;
  const displayTitle = title?.trim() || config.defaultTitle;

  return (
    <div
      dir="rtl"
      className={cn(
        'my-6 rounded-xl border-r-4 p-4.5 shadow-xs font-sans text-right transition-all leading-relaxed',
        config.containerClass
      )}
    >
      <div className="flex items-center gap-2 mb-2.5 pb-2 border-b border-black/5 dark:border-white/10 select-none">
        <span className={cn('p-1 rounded-md flex items-center justify-center shrink-0 shadow-xs', config.badgeClass)}>
          <IconComponent className="w-4 h-4" />
        </span>
        <span className={cn('font-bold text-sm tracking-tight', config.titleClass)}>
          {displayTitle}
        </span>
      </div>
      <div className="text-sm prose-p:my-1.5 prose-ul:my-2 prose-li:my-0.5 text-foreground/90 space-y-1.5 leading-relaxed">
        {children}
      </div>
    </div>
  );
};

export default AdmonitionCallout;
