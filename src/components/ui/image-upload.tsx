'use client';

import { useState, useRef } from 'react';
import { uploadFile } from '@/lib/upload-client';
import { Loader2, Upload, Trash2, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { MediaPicker } from '@/components/admin/media-picker';

interface ImageUploadProps {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
}

export default function ImageUpload({
  value,
  onChange,
  disabled
}: ImageUploadProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || event.target.files.length === 0) {
      return;
    }

    const file = event.target.files[0];
    setIsLoading(true);

    try {
      const newBlob = await uploadFile(file);
      onChange(newBlob.url);
      toast.success('تصویر با موفقیت بارگذاری شد');
    } catch (error) {
      console.error('Error uploading file:', error);
      toast.error('خطا در بارگذاری تصویر');
    } finally {
      setIsLoading(false);
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemove = () => {
    onChange('');
  };

  return (
    <div className="space-y-3 w-full">
      <MediaPicker
        open={showMediaPicker}
        onOpenChange={setShowMediaPicker}
        mediaType="image"
        onSelect={(url) => onChange(url)}
      />

      {value ? (
        <div className="relative group rounded-xl overflow-hidden border border-border bg-muted/20 shadow-xs max-h-48 aspect-video">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Featured"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-xs">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-8 text-xs font-medium"
              onClick={() => setShowMediaPicker(true)}
              disabled={disabled}
            >
              تغییر تصویر
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="h-8 w-8 p-0 rounded-lg"
              onClick={handleRemove}
              disabled={disabled}
              title="حذف تصویر"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="border-2 border-dashed border-border hover:border-border/80 rounded-xl p-6 flex flex-col items-center justify-center gap-2 bg-muted/20 transition-all">
          <ImageIcon className="w-8 h-8 text-muted-foreground/60" />
          <p className="text-xs text-muted-foreground font-medium">
            تصویری انتخاب نشده است
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs gap-1.5"
              onClick={() => setShowMediaPicker(true)}
              disabled={disabled || isLoading}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              انتخاب از رسانه‌ها
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="text-xs gap-1.5"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  در حال آپلود...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  آپلود تصویر
                </>
              )}
            </Button>
          </div>
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUpload}
        disabled={isLoading || disabled}
      />
    </div>
  );
}
