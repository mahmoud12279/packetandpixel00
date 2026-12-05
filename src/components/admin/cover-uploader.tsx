"use client";

import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";

const text = {
  en: { label: "Cover image", hint: "PNG, JPG or WebP, up to 3 MB. Best at 3:1 (for example 1200×400).", pick: "Choose image", uploading: "Uploading…", bad: "Only PNG, JPG or WebP images are accepted.", big: "Image is larger than 3 MB." },
  ar: { label: "صورة الغلاف", hint: "PNG أو JPG أو WebP حتى 3 ميجا. الأفضل بنسبة 3:1 (مثلاً 1200×400).", pick: "اختر صورة", uploading: "جارٍ الرفع…", bad: "الصور المقبولة PNG أو JPG أو WebP فقط.", big: "الصورة أكبر من 3 ميجا." },
};

export function CoverUploader({ initialId, lang }: { initialId: string | null; lang: string }) {
  const t = lang === "ar" ? text.ar : text.en;
  const [id, setId] = useState(initialId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setError(null);
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/upload-image", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (res.ok && data.id) setId(data.id);
      else setError(data.error === "too_big" ? t.big : data.error === "not_image" ? t.bad : `Upload failed (${res.status})`);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input type="hidden" name="coverFileId" value={id} />
      <p className="mb-1.5 text-sm font-medium">{t.label}</p>
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-3 sm:flex-row sm:items-center">
        {id ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/files/${id}`} alt="" className="aspect-[3/1] w-full rounded-md border border-line object-cover sm:w-60" />
        ) : (
          <div className="grid aspect-[3/1] w-full place-items-center rounded-md border border-dashed border-line text-muted sm:w-60">
            <ImagePlus size={22} aria-hidden />
          </div>
        )}
        <div>
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="h-10 rounded-lg border border-line px-4 text-sm font-medium hover:border-brand disabled:opacity-60"
          >
            {busy ? t.uploading : t.pick}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-label={t.label}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
          <p className="mt-2 text-xs text-muted">{t.hint}</p>
          {error && (
            <p role="alert" className="mt-2 text-sm text-bad">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
