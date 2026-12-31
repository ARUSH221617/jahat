"use client";
import { useState } from "react";
export default function Paper({
  url,
  hasImage,
}: {
  url: string;
  hasImage: boolean;
}) {
  const [state, set] = useState(hasImage ? "saved" : "empty");
  return (
    <div>
      <label>
        تصویر پاسخ دست‌نویس • حداکثر ۴ مگابایت
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={state === "busy"}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            if (file.size > 4194304) return set("failed");
            set("busy");
            try {
              const res = await fetch(url, {
                method: "POST",
                body: file,
                headers: { "x-student-upload": "1" },
              });
              set(res.ok ? "saved" : "failed");
            } catch {
              set("failed");
            }
          }}
        />
      </label>
      <div role="status" data-paper={state}>
        {state === "busy" ? (
          "در حال بارگذاری…"
        ) : state === "failed" ? (
          "تصویر ارسال نشد. یک تصویر معتبر انتخاب کن."
        ) : state === "saved" ? (
          <a href={url} target="_blank" rel="noreferrer">
            مشاهده پاسخ ذخیره شده
          </a>
        ) : null}
      </div>
    </div>
  );
}
