"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { useState, useTransition } from "react";
import { submitQuizAction, type QuizResult } from "@/app/actions/learning";

type Q = { id: string; prompt: string; options: string[] };

type Labels = {
  question: string;
  of: string;
  submit: string;
  passMark: string;
  passed: string;
  failed: string;
  yourScore: string;
  retry: string;
  explanation: string;
  answerAll: string;
  passedBody: string;
  failedBody: string;
  loading: string;
  nextLesson: string;
  certificate: string;
};

export function QuizPlayer({
  lang,
  lessonId,
  questions,
  labels,
  nextHref,
}: {
  lang: "ar" | "en";
  lessonId: string;
  questions: Q[];
  labels: Labels;
  nextHref: string | null;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const allAnswered = questions.every((q) => answers[q.id] !== undefined);

  function submit() {
    if (!allAnswered) {
      setError(labels.answerAll);
      return;
    }
    setError(null);
    start(async () => {
      const res = await submitQuizAction(lang, lessonId, answers);
      if ("error" in res) setError(res.error);
      else setResult(res);
    });
  }

  function retry() {
    setAnswers({});
    setResult(null);
    setError(null);
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">{labels.passMark}</p>

      {result && (
        <div
          role="status"
          className={`rounded-2xl border p-5 ${result.passed ? "border-ok/50 bg-ok/10" : "border-bad/50 bg-bad/10"}`}
        >
          <p className="text-sm text-muted">{labels.yourScore}</p>
          <p className="mt-1 text-4xl font-bold ltr text-start">{result.score}%</p>
          <p className={`mt-2 font-semibold ${result.passed ? "text-ok" : "text-bad"}`}>
            {result.passed ? labels.passed : labels.failed}
          </p>
          <p className="mt-1 text-sm text-muted">
            {result.passed ? labels.passedBody : labels.failedBody}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {!result.passed && (
              <button
                type="button"
                onClick={retry}
                className="h-11 rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
              >
                {labels.retry}
              </button>
            )}
            {result.passed && result.certificateCode && (
              <a
                href={`/${lang}/certificate/${result.certificateCode}`}
                className="inline-flex h-11 items-center rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
              >
                {labels.certificate}
              </a>
            )}
            {result.passed && !result.certificateCode && nextHref && (
              <a
                href={nextHref}
                className="inline-flex h-11 items-center rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
              >
                {labels.nextLesson}
              </a>
            )}
          </div>
        </div>
      )}

      {questions.map((q, qi) => {
        const detail = result?.answers[q.id];
        return (
          <fieldset
            key={q.id}
            className="rounded-2xl border border-line bg-surface p-5"
            disabled={!!result}
          >
            <legend className="px-1 text-sm text-muted">
              {labels.question} {qi + 1} {labels.of} {questions.length}
            </legend>
            <p className="mt-1 font-medium">{q.prompt}</p>
            <div className="mt-4 space-y-2">
              {q.options.map((opt, oi) => {
                const chosen = (detail ? detail.chosen : answers[q.id]) === oi;
                const isCorrect = detail?.correct === oi;
                const wrongPick = detail && chosen && !isCorrect;
                return (
                  <label
                    key={oi}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors ${
                      isCorrect
                        ? "border-ok bg-ok/10"
                        : wrongPick
                          ? "border-bad bg-bad/10"
                          : chosen
                            ? "border-brand bg-brand/10"
                            : "border-line hover:border-brand"
                    }`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      checked={chosen}
                      onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                      className="size-4 accent-[var(--yellow)]"
                    />
                    <span className="flex-1">{opt}</span>
                    {isCorrect && <CheckCircle2 size={18} className="text-ok" aria-hidden />}
                    {wrongPick && <XCircle size={18} className="text-bad" aria-hidden />}
                  </label>
                );
              })}
            </div>
            {detail && (lang === "ar" ? detail.explanationAr || detail.explanationEn : detail.explanationEn || detail.explanationAr) && (
              <p className="mt-3 text-sm text-muted">
                <span className="font-medium text-text">{labels.explanation}: </span>
                {lang === "ar" ? detail.explanationAr || detail.explanationEn : detail.explanationEn || detail.explanationAr}
              </p>
            )}
          </fieldset>
        );
      })}

      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}

      {!result && (
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="h-12 rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? labels.loading : labels.submit}
        </button>
      )}
    </div>
  );
}
