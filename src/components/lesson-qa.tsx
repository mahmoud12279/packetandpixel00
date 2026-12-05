import { asc, eq } from "drizzle-orm";
import { deletePostAction } from "@/app/actions/qa";
import { QaForm } from "@/components/qa-forms";
import { db, schema } from "@/db";
import { growth } from "@/lib/growth-i18n";
import { formatDate, type Locale } from "@/lib/i18n";

type Viewer = { id: string; role: string } | null;

/** The question thread under a lesson. Anyone enrolled can read; enrolled students and admins can post. */
export async function LessonQA({
  lang,
  lessonId,
  viewer,
  canPost,
}: {
  lang: Locale;
  lessonId: string;
  viewer: Viewer;
  canPost: boolean;
}) {
  const g = growth(lang);
  const rows = await db
    .select({
      id: schema.lessonQuestions.id,
      parentId: schema.lessonQuestions.parentId,
      userId: schema.lessonQuestions.userId,
      body: schema.lessonQuestions.body,
      at: schema.lessonQuestions.createdAt,
      name: schema.users.name,
      role: schema.users.role,
    })
    .from(schema.lessonQuestions)
    .innerJoin(schema.users, eq(schema.users.id, schema.lessonQuestions.userId))
    .where(eq(schema.lessonQuestions.lessonId, lessonId))
    .orderBy(asc(schema.lessonQuestions.createdAt));

  const questions = rows.filter((r) => !r.parentId);
  const repliesOf = (id: string) => rows.filter((r) => r.parentId === id);
  const isStaff = viewer?.role === "admin";

  const del = (id: string) =>
    (isStaff || false) && (
      <form action={deletePostAction} className="inline">
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="text-xs text-muted underline underline-offset-4 hover:text-bad">{g.qaDelete}</button>
      </form>
    );

  return (
    <section className="mt-12 border-t border-line pt-8" aria-labelledby="qa-heading">
      <h2 id="qa-heading" className="text-xl font-semibold">{g.qaTitle}</h2>

      {canPost ? (
        <div className="mt-4"><QaForm lang={lang} lessonId={lessonId} /></div>
      ) : (
        <p className="mt-3 text-sm text-muted">{g.qaLocked}</p>
      )}

      {questions.length === 0 ? (
        <p className="mt-6 text-muted">{g.qaEmpty}</p>
      ) : (
        <ul className="mt-6 space-y-5">
          {questions.map((q) => (
            <li key={q.id} className="rounded-xl border border-line bg-surface p-4" data-testid="qa-question">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">
                  {q.name}
                  {q.role === "admin" && <span className="ms-2 rounded-full bg-brand px-2 py-0.5 text-xs text-on-brand">{g.qaStaff}</span>}
                </span>
                <span className="text-muted">{formatDate(q.at, lang)} {del(q.id)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words">{q.body}</p>

              {repliesOf(q.id).length > 0 && (
                <ul className="mt-4 space-y-3 border-s-2 border-brand/50 ps-4">
                  {repliesOf(q.id).map((r) => (
                    <li key={r.id} data-testid="qa-reply">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-semibold">
                          {r.name}
                          {r.role === "admin" && <span className="ms-2 rounded-full bg-brand px-2 py-0.5 text-xs text-on-brand">{g.qaStaff}</span>}
                        </span>
                        <span className="text-muted">{formatDate(r.at, lang)} {del(r.id)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words">{r.body}</p>
                    </li>
                  ))}
                </ul>
              )}

              {canPost && (isStaff || viewer?.id === q.userId) && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium text-accent">{g.qaReply}</summary>
                  <div className="mt-2"><QaForm lang={lang} lessonId={lessonId} parentId={q.id} /></div>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
