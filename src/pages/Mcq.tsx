import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { CircleCheck, CircleX, Flag, Star } from "lucide-react";
import { domains, domainById, isDomainId, officialExamDomains } from "../data/domains";
import { mcqs } from "../data/mcqs";
import { cx, formatTime, sameSet, shuffle } from "../lib/format";
import {
  buildWeightedMock,
  estimatedScaledScore,
  MOCK_DOMAIN_TARGET_PERCENT,
  MOCK_PASS_MARK,
  MOCK_QUESTION_LIMIT,
} from "../lib/mockExam";
import { useProgress } from "../state/progress";
import { ServiceChips } from "../components/ui";
import type { DomainId, Mcq, OfficialDomainId } from "../types/content";

type Mode = "study" | "exam" | "mock";
type Phase = "setup" | "run" | "report";
type ReviewFilter = "all" | "incorrect" | "flagged";
type MockMinutes = 170 | 200;

// store.weakDomains lists every started track under 70, which can be all six. Drill only the lowest few.
const WEAK_DRILL_DOMAINS = 2;

export function McqPage() {
  const [params] = useSearchParams();
  const { store, toggleBookmark, recordMcq, recordMcqBatch, recordExam } = useProgress();
  const initialDomain = params.get("domain");
  const [mode, setMode] = useState<Mode>("study");
  const [mockMinutes, setMockMinutes] = useState<MockMinutes>(170);
  const [selected, setSelected] = useState<DomainId[]>(() =>
    isDomainId(initialDomain) ? [initialDomain] : domains.map((domain) => domain.id),
  );
  const [phase, setPhase] = useState<Phase>("setup");
  const [order, setOrder] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [reportFilter, setReportFilter] = useState<ReviewFilter>("all");
  const [sessionDuration, setSessionDuration] = useState(0);
  const submitted = useRef(false);
  const byId = useMemo<Record<string, Mcq>>(
    () => Object.fromEntries(mcqs.map((question) => [question.id, question])),
    [],
  );

  useEffect(() => {
    document.title = "MCQ · SCS-C03 Prep Hub";
  }, []);

  const pool = mcqs.filter((question) => selected.includes(question.domainId));
  const attemptedCount = mcqs.filter((item) => (store.mcq[item.id]?.attempts ?? 0) > 0).length;
  const missedPool = mcqs.filter((item) => {
    const row = store.mcq[item.id];
    return row !== undefined && row.attempts > 0 && !row.lastCorrect;
  });
  const weakDrillDomains = store.weakDomains.slice(0, WEAK_DRILL_DOMAINS);
  const weakPool = mcqs.filter((item) => weakDrillDomains.includes(item.domainId));
  const question = byId[order[index]];
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const isTimed = mode === "exam" || mode === "mock";

  function finish(finalAnswers: Record<string, string[]>, finalOrder: string[]) {
    if (submitted.current) return;
    submitted.current = true;
    const results = finalOrder.map((id) => ({ id, correct: sameSet(finalAnswers[id] ?? [], byId[id].correct) }));
    recordMcqBatch(results);
    const domainsReport: Partial<Record<DomainId, { correct: number; total: number }>> = {};
    const officialDomainsReport: Partial<Record<OfficialDomainId, { correct: number; total: number }>> = {};
    for (const result of results) {
      const currentQuestion = byId[result.id];
      const domainId = currentQuestion.domainId;
      const bucket = domainsReport[domainId] ?? { correct: 0, total: 0 };
      bucket.total += 1;
      if (result.correct) bucket.correct += 1;
      domainsReport[domainId] = bucket;

      const officialDomainId = currentQuestion.officialDomainId;
      const officialBucket = officialDomainsReport[officialDomainId] ?? { correct: 0, total: 0 };
      officialBucket.total += 1;
      if (result.correct) officialBucket.correct += 1;
      officialDomainsReport[officialDomainId] = officialBucket;
    }
    const correct = results.filter((result) => result.correct).length;
    recordExam({
      correct,
      total: results.length,
      timed: true,
      mode: mode === "mock" ? "full-mock" : "timed",
      durationMinutes: sessionDuration,
      scaledScore: estimatedScaledScore(correct, results.length),
      domains: domainsReport,
      officialDomains: officialDomainsReport,
    });
    setReportFilter("all");
    setPhase("report");
  }

  const finishRef = useRef<() => void>(() => undefined);
  finishRef.current = () => finish(answers, order);

  useEffect(() => {
    if (phase !== "run" || !isTimed) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [phase, isTimed]);

  useEffect(() => {
    if (phase === "run" && isTimed && endsAt > 0 && now >= endsAt) finishRef.current();
  }, [now, endsAt, phase, isTimed]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (!question || phase !== "run") return;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "BUTTON")) return;
      if (isTimed && (event.key === "f" || event.key === "F")) {
        setFlags((current) => ({ ...current, [question.id]: !current[question.id] }));
      }
      if (event.key === "ArrowRight") go(index + 1);
      if (event.key === "ArrowLeft") go(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function toggleDomain(id: DomainId) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function start() {
    let session: Mcq[];
    if (mode === "mock") session = buildWeightedMock(mcqs, MOCK_QUESTION_LIMIT);
    else session = mode === "exam" ? shuffle(pool) : [...pool];
    begin(session);
  }

  function begin(session: Mcq[]) {
    if (!session.length) return;

    const ids = session.map((item) => item.id);
    const durationMinutes = mode === "mock" ? mockMinutes : mode === "exam" ? Math.max(1, Math.ceil((ids.length * 75) / 60)) : 0;
    submitted.current = false;
    setOrder(ids);
    setIndex(0);
    setPicked([]);
    setAnswers({});
    setChecked({});
    setFlags({});
    setReportFilter("all");
    setSessionDuration(durationMinutes);
    setPhase("run");
    setNow(Date.now());
    setEndsAt(mode === "mock" ? Date.now() + mockMinutes * 60_000 : mode === "exam" ? Date.now() + ids.length * 75_000 : 0);
  }

  function go(next: number) {
    if (next < 0 || next >= order.length) return;
    const id = order[next];
    setIndex(next);
    setPicked(answers[id] ?? []);
  }

  const revealed = Boolean(question && checked[question.id]);

  function toggleOption(optionId: string) {
    if (!question || revealed) return;
    let next: string[];
    if (question.select === 1) next = picked.includes(optionId) ? [] : [optionId];
    else if (picked.includes(optionId)) next = picked.filter((item) => item !== optionId);
    else if (picked.length >= question.select) return;
    else next = [...picked, optionId];
    setPicked(next);
    setAnswers((current) => ({ ...current, [question.id]: next }));
  }

  function checkStudy() {
    if (!question || picked.length !== question.select) return;
    recordMcq(question.id, sameSet(picked, question.correct));
    setChecked((current) => ({ ...current, [question.id]: true }));
  }

  const sessionScore = order.filter((id) => sameSet(answers[id] ?? [], byId[id].correct)).length;
  const scaledScore = estimatedScaledScore(sessionScore, order.length);
  const incorrectCount = order.length - sessionScore;
  const flaggedCount = order.filter((id) => flags[id]).length;
  const reviewOrder = order.filter((id) => {
    if (reportFilter === "incorrect") return !sameSet(answers[id] ?? [], byId[id].correct);
    if (reportFilter === "flagged") return Boolean(flags[id]);
    return true;
  });

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-aws-orange">MCQ and exam simulator</p>
        <h1 className="mt-1 text-3xl font-semibold">Study, timed sets, and a full mock</h1>
      </div>

      {phase === "setup" && (
        <section className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-3">
            <ModeCard active={mode === "study"} title="Study Mode" description="Reveal every rationale after each answer." onClick={() => setMode("study")} />
            <ModeCard active={mode === "exam"} title="Timed Exam Mode" description="Build a timed set from one or more practice tracks." onClick={() => setMode("exam")} />
            <ModeCard
              active={mode === "mock"}
              title="Full SCS-C03 Mock Exam"
              description={`Up to ${MOCK_QUESTION_LIMIT} unique questions, weighted to the official blueprint.`}
              onClick={() => setMode("mock")}
              featured
            />
          </div>

          {mode === "mock" ? (
            <div className="panel p-5">
              <h2 className="text-lg font-semibold">Full SCS-C03 Mock Exam</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                The bank currently has {mcqs.length} unique questions, so this attempt uses all {Math.min(mcqs.length, MOCK_QUESTION_LIMIT)} without duplicates. As the bank grows, the builder caps the session at {MOCK_QUESTION_LIMIT} and samples to the official domain weights.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {officialExamDomains.map((domain) => (
                  <div key={domain.id} className="rounded-xl bg-slate-100 p-3 dark:bg-white/5">
                    <p className="text-sm font-medium">{domain.number}. {domain.name}</p>
                    <p className="mt-1 font-mono text-lg text-aws-orange">{domain.weight}%</p>
                  </div>
                ))}
              </div>
              <fieldset className="mt-5">
                <legend className="text-sm font-semibold">Timer accommodation</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={mockMinutes === 170}
                    className={cx("rounded-xl border p-4 text-left", mockMinutes === 170 ? "border-aws-orange bg-aws-orange/10" : "border-slate-200 dark:border-white/10")}
                    onClick={() => setMockMinutes(170)}
                  >
                    <span className="font-semibold">Standard</span>
                    <span className="mt-1 block font-mono text-2xl">170 min</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={mockMinutes === 200}
                    className={cx("rounded-xl border p-4 text-left", mockMinutes === 200 ? "border-aws-orange bg-aws-orange/10" : "border-slate-200 dark:border-white/10")}
                    onClick={() => setMockMinutes(200)}
                  >
                    <span className="font-semibold">Extended (+30 min ESL)</span>
                    <span className="mt-1 block font-mono text-2xl">200 min</span>
                  </button>
                </div>
              </fieldset>
              <button type="button" className="btn-primary mt-5" onClick={start}>Start Full Mock</button>
            </div>
          ) : (
            <>
              {mode === "study" && (
                <div className="grid gap-3 md:grid-cols-2">
                  <DrillCard title="Missed Questions" count={missedPool.length} onStart={() => begin(missedPool)}>
                    {missedPool.length
                      ? "Every question where your latest answer was wrong, across all domains."
                      : attemptedCount
                        ? "No missed questions right now. Your latest answer to every question you attempted was correct."
                        : "No missed questions yet. Answer some questions first, and any you get wrong will collect here."}
                  </DrillCard>
                  <DrillCard title="Weak Domains" count={weakPool.length} onStart={() => begin(weakPool)}>
                    Your lowest readiness right now: {weakDrillDomains.map((id) => domainById(id).short).join(" and ")}.
                  </DrillCard>
                </div>
              )}
              <div className="panel p-5">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {mode === "study"
                    ? "Check each question immediately. The correct rationale and every distractor explanation appear together."
                    : "Each question adds 75 seconds. Flag items, use the navigator, and submit unanswered items as incorrect."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost" onClick={() => setSelected(domains.map((domain) => domain.id))}>Full Mock Mix</button>
                  {domains.map((domain) => (
                    <button
                      key={domain.id}
                      type="button"
                      onClick={() => toggleDomain(domain.id)}
                      className={cx("btn", selected.includes(domain.id) ? "bg-ink-900 text-white dark:bg-white dark:text-ink-950" : "btn-ghost")}
                    >
                      {domain.short}
                    </button>
                  ))}
                </div>
                <p className="mt-4 font-mono text-sm">
                  {pool.length} questions{mode === "exam" ? ` · ${formatTime(pool.length * 75)}` : ""}
                </p>
                <button type="button" className="btn-primary mt-4" disabled={!pool.length} onClick={start}>Start</button>
              </div>
            </>
          )}
        </section>
      )}

      {phase === "run" && question && (
        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          <aside className="panel h-fit p-4 lg:sticky lg:top-20">
            {isTimed ? (
              <>
                <p className={cx("font-mono text-3xl", remaining < 300 && "text-rose-500")}>{formatTime(remaining)}</p>
                <p className="text-xs uppercase tracking-wider text-slate-500">Time left</p>
                {mode === "mock" && <p className="mt-1 text-xs text-slate-500">{sessionDuration}-minute mock</p>}
                <div className="mt-4 grid grid-cols-5 gap-1">
                  {order.map((id, optionIndex) => (
                    <button
                      key={id}
                      type="button"
                      aria-label={`Question ${optionIndex + 1}${flags[id] ? ", flagged" : ""}`}
                      onClick={() => go(optionIndex)}
                      className={cx(
                        "rounded-md border px-0 py-1 font-mono text-xs",
                        optionIndex === index ? "border-aws-orange bg-aws-orange text-ink-950" : "border-slate-200 dark:border-white/10",
                        flags[id] && optionIndex !== index && "text-amber-500",
                        (answers[id]?.length ?? 0) > 0 && optionIndex !== index && "bg-sky-500/10",
                      )}
                    >
                      {optionIndex + 1}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn-primary mt-4 w-full" onClick={() => finish(answers, order)}>Submit exam</button>
              </>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300">Study mode explains every option after you check. Accuracy is saved per question.</p>
            )}
          </aside>

          <section className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-sm text-slate-500">{index + 1} / {order.length}</p>
              <div className="flex gap-2">
                <button type="button" className="btn-ghost px-2" aria-label="Bookmark question" onClick={() => toggleBookmark(question.id)}>
                  <Star className={cx("h-4 w-4", store.bookmarks.includes(question.id) && "fill-aws-orange text-aws-orange")} />
                </button>
                {isTimed && (
                  <button
                    type="button"
                    className={cx("btn", flags[question.id] ? "bg-amber-400 text-ink-950" : "btn-ghost")}
                    onClick={() => setFlags((current) => ({ ...current, [question.id]: !current[question.id] }))}
                  >
                    <Flag className="h-4 w-4" /> Flag for Review
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="chip">{domainById(question.domainId).short}</span>
              <ServiceChips services={question.services} />
              <span className="font-medium text-aws-orange">{question.select === 1 ? "Choose one" : question.select === 2 ? "Choose TWO" : "Choose THREE"}</span>
            </div>
            <p className="mt-4 text-base leading-7">{question.prompt}</p>
            <div className="mt-4 space-y-2">
              {question.options.map((option) => {
                const on = picked.includes(option.id);
                const show = mode === "study" && revealed;
                const right = question.correct.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={revealed}
                    onClick={() => toggleOption(option.id)}
                    className={cx(
                      "w-full rounded-xl border px-3 py-3 text-left text-sm",
                      on ? "border-aws-orange bg-aws-orange/10" : "border-slate-200 dark:border-white/10",
                      show && right && "border-emerald-500 bg-emerald-500/10",
                      show && on && !right && "border-rose-500 bg-rose-500/10",
                    )}
                  >
                    <span className="font-mono">{option.id}.</span> {option.text}
                    {show && <span className="mt-2 block text-slate-600 dark:text-slate-300">{option.rationale}</span>}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" onClick={() => go(index - 1)} disabled={index === 0}>Previous</button>
              {mode === "study" && !revealed && (
                <button type="button" className="btn-primary" disabled={picked.length !== question.select} onClick={checkStudy}>Check answer</button>
              )}
              {mode === "study" && revealed && index < order.length - 1 && (
                <button type="button" className="btn-primary" onClick={() => go(index + 1)}>Next question</button>
              )}
              {mode === "study" && revealed && index === order.length - 1 && (
                <button type="button" className="btn-primary" onClick={() => { setReportFilter("all"); setPhase("report"); }}>Finish set</button>
              )}
              {isTimed && (
                <button type="button" className="btn-ghost" onClick={() => go(index + 1)} disabled={index >= order.length - 1}>Next</button>
              )}
            </div>
          </section>
        </div>
      )}

      {phase === "report" && (
        <section className="space-y-4">
          <div className="panel p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Raw result</p>
                <h2 className="font-mono text-3xl">{sessionScore}/{order.length}</h2>
              </div>
              {isTimed && (
                <div className="text-right">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Estimated scaled score</p>
                  <p className={cx("font-mono text-4xl", scaledScore >= MOCK_PASS_MARK ? "text-emerald-500" : "text-amber-500")}>{scaledScore}</p>
                  <p className="text-xs text-slate-500">Pass mark {MOCK_PASS_MARK} · estimate only</p>
                </div>
              )}
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              {isTimed
                ? "The estimate maps raw accuracy linearly to AWS's 100–1000 reporting range. AWS uses equating and unscored items, so only an official score report can determine a pass."
                : "Study-set result. It is not an estimated AWS score."}
            </p>

            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {officialExamDomains.map((domain) => {
                const subset = order.filter((id) => byId[id].officialDomainId === domain.id);
                if (!subset.length) return null;
                const correct = subset.filter((id) => sameSet(answers[id] ?? [], byId[id].correct)).length;
                const percent = Math.round((correct / subset.length) * 100);
                const ready = percent >= MOCK_DOMAIN_TARGET_PERCENT;
                return (
                  <div key={domain.id} className="rounded-xl bg-slate-100 p-3 dark:bg-white/5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{domain.name}</p>
                      <span className={cx("text-xs font-medium", ready ? "text-emerald-500" : "text-amber-500")}>{ready ? "PASS PACE" : "NEEDS WORK"}</span>
                    </div>
                    <p className="mt-1 font-mono text-xl">{correct}/{subset.length} · {percent}%</p>
                    <p className="text-xs text-slate-500">Official weight {domain.weight}%</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <ReviewButton active={reportFilter === "all"} onClick={() => setReportFilter("all")}>All ({order.length})</ReviewButton>
              <ReviewButton active={reportFilter === "incorrect"} onClick={() => setReportFilter("incorrect")}>Incorrect ({incorrectCount})</ReviewButton>
              <ReviewButton active={reportFilter === "flagged"} onClick={() => setReportFilter("flagged")}>Flagged ({flaggedCount})</ReviewButton>
              <button type="button" className="btn-primary sm:ml-auto" onClick={() => setPhase("setup")}>Back to setup</button>
            </div>
          </div>

          {!reviewOrder.length && <div className="panel p-5 text-sm text-slate-600 dark:text-slate-300">No questions match this review filter.</div>}
          {reviewOrder.map((id) => {
            const originalIndex = order.indexOf(id);
            return <QuestionReview key={id} question={byId[id]} number={originalIndex + 1} chosen={answers[id] ?? []} flagged={Boolean(flags[id])} />;
          })}
        </section>
      )}
    </div>
  );
}

function ModeCard({
  active,
  title,
  description,
  onClick,
  featured = false,
}: {
  active: boolean;
  title: string;
  description: string;
  onClick: () => void;
  featured?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "panel p-4 text-left transition",
        active && "ring-2 ring-aws-orange",
        featured && !active && "border-aws-orange/40",
      )}
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{description}</p>
    </button>
  );
}

function DrillCard({ title, count, onStart, children }: { title: string; count: number; onStart: () => void; children: ReactNode }) {
  return (
    <div className="panel flex flex-col items-start p-5">
      <div className="flex w-full items-baseline justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        <p className="font-mono text-sm">{count} {count === 1 ? "question" : "questions"}</p>
      </div>
      <p className="mb-4 mt-1 text-sm text-slate-600 dark:text-slate-300">{children}</p>
      <button type="button" className="btn-primary mt-auto" disabled={!count} aria-label={`Start ${title} drill`} onClick={onStart}>
        Start drill
      </button>
    </div>
  );
}

function ReviewButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={cx("btn", active ? "bg-ink-900 text-white dark:bg-white dark:text-ink-950" : "btn-ghost")} onClick={onClick}>
      {children}
    </button>
  );
}

function QuestionReview({ question, number, chosen, flagged }: { question: Mcq; number: number; chosen: string[]; flagged: boolean }) {
  const correct = sameSet(chosen, question.correct);
  return (
    <details className="panel p-4">
      <summary className="cursor-pointer text-sm font-medium">
        <span className="font-mono">{number}.</span> {correct ? "Correct" : "Incorrect"}
        {flagged ? " · flagged" : ""} · {question.prompt.slice(0, 110)}
      </summary>
      <div className="mt-3 space-y-2">
        {question.options.map((option) => {
          const right = question.correct.includes(option.id);
          const wasPicked = chosen.includes(option.id);
          return (
            <div key={option.id} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-white/10">
              <p className="flex items-start gap-2">
                {right ? (
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                ) : wasPicked ? (
                  <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                ) : (
                  <span className="inline-block w-4 shrink-0" />
                )}
                <span><span className="font-mono">{option.id}.</span> {option.text}</span>
              </p>
              <p className="mt-1 pl-6 text-slate-600 dark:text-slate-300">{option.rationale}</p>
            </div>
          );
        })}
      </div>
    </details>
  );
}
