"use client";

import { Film, Upload } from "lucide-react";
import { useRef, useState } from "react";

type Labels = {
  current: string;
  missing: string;
  choose: string;
  replace: string;
  uploading: string;
  tooBig: string;
  badType: string;
  remove: string;
};

const MAX = 2048 * 1024 * 1024;

const formatSize = (bytes: number) =>
  bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;

/** Sends the video file to the server as a raw stream with a progress bar, then keeps its file id in a hidden input. */
export function VideoUploader({
  initialId,
  initialName,
  onBusyChange,
  labels,
}: {
  initialId: string | null;
  initialName: string | null;
  onBusyChange?: (busy: boolean) => void;
  labels: Labels;
}) {
  const [fileId, setFileId] = useState(initialId ?? "");
  const [name, setName] = useState(initialName ?? "");
  const [size, setSize] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const busy = (value: boolean) => onBusyChange?.(value);

  function upload(file: File) {
    setError(null);
    const okType = /\.(mp4|m4v|webm)$/i.test(file.name) || /^video\/(mp4|webm)$/.test(file.type);
    if (!okType) return setError(labels.badType);
    if (file.size > MAX) return setError(labels.tooBig);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/upload-video");
    xhr.setRequestHeader("x-file-name", encodeURIComponent(file.name));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      setProgress(null);
      busy(false);
      let data: { id?: string; name?: string; size?: number; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && data.id) {
        setFileId(data.id);
        setName(data.name ?? file.name);
        setSize(data.size ?? file.size);
      } else if (data.error === "too_big") setError(labels.tooBig);
      else if (data.error === "not_video") setError(labels.badType);
      else setError(`Upload failed (${xhr.status})`);
    };
    xhr.onerror = () => {
      setProgress(null);
      busy(false);
      setError("Network error");
    };
    setProgress(0);
    busy(true);
    xhr.send(file);
  }

  return (
    <div>
      <input type="hidden" name="videoFileId" value={fileId} />
      <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
        <Film size={20} className="shrink-0 text-muted" aria-hidden />
        <div className="min-w-0 flex-1 text-sm">
          {fileId ? (
            <>
              <span className="text-muted">{labels.current}: </span>
              <span className="ltr font-medium">{name}</span>
              {size !== null && <span className="ltr ms-2 text-muted">{formatSize(size)}</span>}
            </>
          ) : (
            <span className="text-muted">{labels.missing}</span>
          )}
        </div>
        {fileId && progress === null && (
          <button
            type="button"
            onClick={() => {
              setFileId("");
              setName("");
              setSize(null);
            }}
            className="shrink-0 text-sm text-muted underline underline-offset-4 hover:text-bad"
          >
            {labels.remove}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={progress !== null}
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-lg border border-line px-4 text-sm font-medium hover:border-brand disabled:opacity-60"
      >
        <Upload size={16} aria-hidden />
        {progress !== null ? `${labels.uploading} ${progress}%` : fileId ? labels.replace : labels.choose}
      </button>
      <input
        ref={input}
        type="file"
        accept="video/mp4,video/webm,.mp4,.m4v,.webm"
        className="hidden"
        data-testid="video-file"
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
