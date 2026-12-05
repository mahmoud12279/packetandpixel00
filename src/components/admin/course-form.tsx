import { saveCourseAction } from "@/app/actions/admin";
import type { Course } from "@/db/schema";
import type { Dict } from "@/dictionaries/en";
import { CoverUploader } from "./cover-uploader";
import { AdminForm, Field, inputClass } from "./admin-form";

const tracks = ["fundamentals", "networking", "defensive", "offensive", "web"] as const;
const levels = ["beginner", "intermediate", "advanced"] as const;

export function CourseForm({
  lang,
  t,
  course,
}: {
  lang: string;
  t: Dict;
  course?: Course;
}) {
  const a = t.admin;
  return (
    <AdminForm
      action={saveCourseAction}
      submitLabel={course ? t.common.save : t.common.create}
      savedLabel={a.saved}
      loadingLabel={t.common.loading}
    >
      <input type="hidden" name="lang" value={lang} />
      {course && <input type="hidden" name="id" value={course.id} />}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={a.titleEn}>
          <input name="titleEn" dir="ltr" required defaultValue={course?.titleEn} className={inputClass} />
        </Field>
        <Field label={a.titleAr}>
          <input name="titleAr" dir="rtl" required defaultValue={course?.titleAr} className={inputClass} />
        </Field>
      </div>

      <CoverUploader initialId={course?.coverFileId ?? null} lang={lang} />

      <Field label={a.slug} hint={a.slugHint}>
        <input
          name="slug"
          dir="ltr"
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          defaultValue={course?.slug}
          className={inputClass}
        />
      </Field>

      <Field label={a.price} hint={a.priceHint}>
        <input
          name="priceEgp"
          type="number"
          min={0}
          max={100000}
          step="0.01"
          required
          dir="ltr"
          defaultValue={course ? course.priceCents / 100 : 0}
          className={`${inputClass} h-12 sm:max-w-xs`}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={a.track}>
          <select name="track" defaultValue={course?.track ?? "fundamentals"} className={`${inputClass} h-12`}>
            {tracks.map((k) => (
              <option key={k} value={k}>
                {t.tracks[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={a.level}>
          <select name="level" defaultValue={course?.level ?? "beginner"} className={`${inputClass} h-12`}>
            {levels.map((k) => (
              <option key={k} value={k}>
                {t.levels[k]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={a.summaryEn}>
          <textarea name="summaryEn" dir="ltr" rows={3} defaultValue={course?.summaryEn} className={inputClass} />
        </Field>
        <Field label={a.summaryAr}>
          <textarea name="summaryAr" dir="rtl" rows={3} defaultValue={course?.summaryAr} className={inputClass} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={a.descriptionEn}>
          <textarea name="descriptionEn" dir="ltr" rows={6} defaultValue={course?.descriptionEn} className={inputClass} />
        </Field>
        <Field label={a.descriptionAr}>
          <textarea name="descriptionAr" dir="rtl" rows={6} defaultValue={course?.descriptionAr} className={inputClass} />
        </Field>
      </div>
    </AdminForm>
  );
}
