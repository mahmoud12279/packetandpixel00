"use client";

import { useActionState, useRef } from "react";
import { askQuestionAction, replyAction, type QaState } from "@/app/actions/qa";
import { growth } from "@/lib/growth-i18n";

const area =
  "w-full rounded-lg border border-line bg-surface px-4 py-3 text-base text-text focus:border-brand focus:outline-none";

export function QaForm({
  lang,
  lessonId,
  parentId,
}: {
  lang: "ar" | "en";
  lessonId: string;
  parentId?: string;
}) {
  const g = growth(lang);
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<QaState, FormData>(async (prev, fd) => {
    const res = parentId ? await replyAction(prev, fd) : await askQuestionAction(prev, fd);
    if (res.ok) ref.current?.reset();
    return res;
  }, {});
  const id = `qa-${parentId ?? "new"}`;
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="lessonId" value={lessonId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <label htmlFor={id} className="sr-only">{parentId ? g.qaReply : g.qaAsk}</label>
      <textarea
        id={id}
        name="body"
        rows={parentId ? 2 : 3}
        maxLength={2000}
        required
        placeholder={parentId ? g.qaReplyPlaceholder : g.qaPlaceholder}
        className={area}
      />
      {state.error && (
        <p role="alert" className="text-sm text-bad">{state.error}</p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-10 rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-strong disabled:opacity-60"
      >
        {parentId ? g.qaReply : g.qaPost}
      </button>
    </form>
  );
}
