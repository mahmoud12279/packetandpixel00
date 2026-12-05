import { deleteQuestionAction, saveQuestionAction } from "@/app/actions/admin";
import type { QuizQuestion } from "@/db/schema";
import type { Dict } from "@/dictionaries/en";
import { AdminForm, Field, inputClass } from "./admin-form";
import { ConfirmButton } from "./confirm-button";

export function QuestionForm({
  lang,
  lessonId,
  t,
  question,
}: {
  lang: string;
  lessonId: string;
  t: Dict;
  question?: QuizQuestion;
}) {
  const a = t.admin;
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <AdminForm
        action={saveQuestionAction}
        submitLabel={question ? t.common.save : a.addQuestion}
        savedLabel={a.saved}
        loadingLabel={t.common.loading}
      >
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="lessonId" value={lessonId} />
        {question && <input type="hidden" name="questionId" value={question.id} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={a.promptEn}>
            <input name="promptEn" dir="ltr" required defaultValue={question?.promptEn} className={inputClass} />
          </Field>
          <Field label={a.promptAr}>
            <input name="promptAr" dir="rtl" required defaultValue={question?.promptAr} className={inputClass} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={a.optionsEn}>
            <textarea
              name="optionsEn"
              dir="ltr"
              rows={4}
              required
              defaultValue={question?.optionsEn.join("\n")}
              className={inputClass}
            />
          </Field>
          <Field label={a.optionsAr}>
            <textarea
              name="optionsAr"
              dir="rtl"
              rows={4}
              defaultValue={question?.optionsAr.join("\n")}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={a.correctOption}>
            <input
              name="correct"
              type="number"
              min={1}
              max={8}
              required
              dir="ltr"
              defaultValue={question ? question.correctIndex + 1 : 1}
              className={`${inputClass} h-12`}
            />
          </Field>
          <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
            <Field label={a.explanationEn}>
              <input name="explanationEn" dir="ltr" defaultValue={question?.explanationEn} className={inputClass} />
            </Field>
            <Field label={a.explanationAr}>
              <input name="explanationAr" dir="rtl" defaultValue={question?.explanationAr} className={inputClass} />
            </Field>
          </div>
        </div>
      </AdminForm>

      {question && (
        <form action={deleteQuestionAction} className="mt-4">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="questionId" value={question.id} />
          <ConfirmButton
            message={a.deleteConfirm}
            className="text-sm font-medium text-bad underline underline-offset-4"
          >
            {t.common.delete}
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
