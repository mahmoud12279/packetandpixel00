"use client";

import { useState } from "react";
import { saveLessonAction } from "@/app/actions/admin";
import type { Dict } from "@/dictionaries/en";
import type { Locale } from "@/lib/i18n";
import { media } from "@/lib/media-i18n";
import { AdminForm, Field, inputClass } from "./admin-form";
import { PdfUploader } from "./pdf-uploader";
import { VideoUploader } from "./video-uploader";

export type LessonInitial = {
  id?: string;
  kind: "video" | "pdf" | "text" | "quiz";
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  minutes: number;
  freePreview: boolean;
  videoRef: string;
  videoFileId: string | null;
  videoName: string | null;
  pdfFileId: string | null;
  pdfName: string | null;
};

export function LessonForm({
  lang,
  courseId,
  lesson,
  t,
}: {
  lang: string;
  courseId: string;
  lesson: LessonInitial;
  t: Dict;
}) {
  const [kind, setKind] = useState(lesson.kind);
  // Uploading is the default way to add a video; a pasted link is for videos hosted elsewhere.
  const [source, setSource] = useState<"upload" | "link">(
    lesson.videoRef && !lesson.videoFileId ? "link" : "upload",
  );
  const [uploading, setUploading] = useState(false);
  const a = t.admin;
  const m = media(lang as Locale);
  const kindLabels = {
    video: t.course.kindVideo,
    pdf: t.course.kindPdf,
    text: t.course.kindText,
    quiz: t.course.kindQuiz,
  };

  return (
    <AdminForm
      action={saveLessonAction}
      submitLabel={lesson.id ? t.common.save : t.common.create}
      savedLabel={a.saved}
      loadingLabel={t.common.loading}
      disabled={uploading}
    >
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="courseId" value={courseId} />
      {lesson.id && <input type="hidden" name="lessonId" value={lesson.id} />}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={a.titleEn}>
          <input name="titleEn" dir="ltr" required defaultValue={lesson.titleEn} className={inputClass} />
        </Field>
        <Field label={a.titleAr}>
          <input name="titleAr" dir="rtl" required defaultValue={lesson.titleAr} className={inputClass} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={a.lessonKind}>
          <select
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
            className={`${inputClass} h-12`}
          >
            {(Object.keys(kindLabels) as (keyof typeof kindLabels)[]).map((k) => (
              <option key={k} value={k}>
                {kindLabels[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={a.minutes}>
          <input
            name="minutes"
            type="number"
            min={1}
            max={600}
            required
            defaultValue={lesson.minutes}
            dir="ltr"
            className={`${inputClass} h-12`}
          />
        </Field>
      </div>

      {kind === "video" && (
        <fieldset className="space-y-4 rounded-2xl border border-line p-4 sm:p-5">
          <legend className="px-2 text-sm font-medium">{m.videoSource}</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={m.videoSource}>
            {(["upload", "link"] as const).map((s) => (
              <label
                key={s}
                className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                  source === s ? "border-brand bg-surface-2" : "border-line hover:border-brand"
                }`}
              >
                <input
                  type="radio"
                  name="videoSource"
                  value={s}
                  checked={source === s}
                  onChange={() => setSource(s)}
                  className="sr-only"
                />
                {s === "upload" ? m.srcUpload : m.srcLink}
              </label>
            ))}
          </div>
          {source === "upload" ? (
            <div>
              <VideoUploader
                initialId={lesson.videoFileId}
                initialName={lesson.videoName}
                onBusyChange={setUploading}
                labels={{
                  current: m.videoCurrent,
                  missing: m.videoMissing,
                  choose: m.chooseVideo,
                  replace: m.replaceVideo,
                  uploading: m.videoUploading,
                  tooBig: m.videoTooBig,
                  badType: m.videoBadType,
                  remove: m.removeFile,
                }}
              />
              <p className="mt-2 text-sm text-muted">{m.videoUploadHint}</p>
              {uploading && <p className="mt-1 text-sm text-muted">{m.videoPending}</p>}
            </div>
          ) : (
            <Field label={a.videoRef} hint={a.videoHint}>
              <input name="videoRef" dir="ltr" defaultValue={lesson.videoRef} className={inputClass} />
            </Field>
          )}
        </fieldset>
      )}

      {kind !== "quiz" && (
        <div>
          <span className="text-sm font-medium">{kind === "pdf" ? a.pdfFile : m.pdfOptional}</span>
          {kind !== "pdf" && <p className="text-sm text-muted">{m.pdfOptionalHint}</p>}
          <div className="mt-1.5">
            <PdfUploader
              initialId={lesson.pdfFileId}
              initialName={lesson.pdfName}
              labels={{
                current: a.pdfCurrent,
                replace: a.pdfReplace,
                uploading: a.pdfUploading,
                tooBig: a.pdfTooBig,
                notPdf: a.pdfNotPdf,
                missing: a.pdfMissing,
              }}
            />
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={a.bodyEn}>
          <textarea name="bodyEn" dir="ltr" rows={7} defaultValue={lesson.bodyEn} className={inputClass} />
        </Field>
        <Field label={a.bodyAr}>
          <textarea name="bodyAr" dir="rtl" rows={7} defaultValue={lesson.bodyAr} className={inputClass} />
        </Field>
      </div>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          name="freePreview"
          defaultChecked={lesson.freePreview}
          className="size-5 accent-[var(--yellow)]"
        />
        <span className="text-sm">{a.freePreview}</span>
      </label>
    </AdminForm>
  );
}
