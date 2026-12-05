"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const MAX = 8 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function ReceiptUploader({
  orderId,
  hasReceipt,
  labels,
}: {
  orderId: string;
  hasReceipt: boolean;
  labels: { upload: string; replace: string; uploading: string; tooBig: string; type: string };
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(file: File) {
    setError(null);
    if (file.size > MAX) return setError(labels.tooBig);
    if (!TYPES.includes(file.type)) return setError(labels.type);

    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`/api/orders/${orderId}/receipt`, { method: "POST", body });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error === "too_big" ? labels.tooBig : data.error === "bad_type" ? labels.type : `Error ${res.status}`);
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="inline-flex h-12 items-center gap-2 rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong disabled:opacity-60"
      >
        <Upload size={18} aria-hidden />
        {busy ? labels.uploading : hasReceipt ? labels.replace : labels.upload}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void send(f);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
