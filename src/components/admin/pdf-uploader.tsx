"use client";

import { FileText, Upload } from "lucide-react";
import { useRef, useState } from "react";

type Labels = {
  current: string;
  replace: string;
  uploading: string;
  tooBig: string;
  notPdf: string;
  missing: string;
};

const MAX = 50 * 1024 * 1024;

/** Uploads a PDF straight to the server with a progress bar and puts the resulting file id in a hidden input. */
export function PdfUploader({
  initialId,
  initialName,
  labels,
}: {
  initialId: string | null;
  initialName: string | null;
  labels: Labels;
}) {
  const [fileId, setFileId] = useState(initialId ?? "");
  const [name, setName] = useState(initialName ?? "");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function upload(file: File) {
    setError(null);
    if (file.size > MAX) return setError(labels.tooBig);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return setError(labels.notPdf);
    }

    const body = new FormData();
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      setProgress(null);
      let data: { id?: string; name?: string; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && data.id) {
        setFileId(data.id);
        setName(data.name ?? file.name);
      } else if (data.error === "too_big") setError(labels.tooBig);
      else if (data.error === "not_pdf") setError(labels.notPdf);
      else setError(`Upload failed (${xhr.status})`);
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("Network error");
    };
    setProgress(0);
    xhr.send(body);
  }

  return (
    <div>
      <input type="hidden" name="pdfFileId" value={fileId} />
      <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
        <FileText size={20} className="shrink-0 text-muted" aria-hidden />
        <div className="min-w-0 flex-1 text-sm">
          {fileId ? (
            <>
              <span className="text-muted">{labels.current}: </span>
              <span className="ltr font-medium">{name}</span>
            </>
          ) : (
            <span className="text-muted">{labels.missing}</span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={progress !== null}
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-lg border border-line px-4 text-sm font-medium hover:border-brand disabled:opacity-60"
      >
        <Upload size={16} aria-hidden />
        {progress !== null ? `${labels.uploading} ${progress}%` : labels.replace}
      </button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
      {progress !== null && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div className="h-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
