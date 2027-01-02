import { useEffect, useState } from "react";
import { CircleCheck, CircleX, RotateCcw } from "lucide-react";
import { domainById } from "../data/domains";
import { logForensics } from "../data/logForensics";
import { cx } from "../lib/format";
import { blindLabel } from "../state/blindMode";
import { useProgress } from "../state/progress";
import { CodeBlock, ServiceChips } from "./ui";

export function LogForensics({
  requested,
  onOpen,
  blindMode,
}: {
  requested: string | null;
  onOpen: (id: string) => void;
  blindMode: boolean;
}) {
  const { store, recordForensics } = useProgress();
  const active = logForensics.find((drill) => drill.id === requested) ?? logForensics[0];
  const [answer, setAnswer] = useState<{ drillId: string; optionId: string } | null>(null);
  // Tied to the drill ID so switching drills never shows the next drill's title or answer before the reset below runs.
  const picked = answer?.drillId === active.id ? answer.optionId : null;
  const masked = blindMode && picked === null;
  const completed = logForensics.filter((drill) => store.forensics[drill.id]?.lastCorrect).length;

  useEffect(() => {
    setAnswer(null);
  }, [active.id]);

  const selected = active.options.find((option) => option.id === picked);
  const correct = active.options.find((option) => option.correct);

  function choose(optionId: string) {
    if (picked) return;
    const option = active.options.find((item) => item.id === optionId);
    if (!option) return;
    setAnswer({ drillId: active.id, optionId });
    recordForensics(active.id, option.correct);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
      <aside className="space-y-2">
        <div className="panel p-3">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Correct on latest attempt</p>
          <p className="mt-1 font-mono text-2xl">{completed}/{logForensics.length}</p>
        </div>
        {logForensics.map((drill, index) => {
          const result = store.forensics[drill.id];
          const hidden = blindMode && (drill.id !== active.id || masked);
          return (
            <button
              key={drill.id}
              type="button"
              onClick={() => onOpen(drill.id)}
              className={cx("panel w-full p-3 text-left", drill.id === active.id && "ring-1 ring-aws-orange")}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs text-aws-orange">{drill.id}</p>
                {result && (
                  <span className={cx("text-xs", result.lastCorrect ? "text-emerald-500" : "text-rose-500")}>
                    {result.lastCorrect ? "correct" : "review"}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-medium leading-5">{hidden ? blindLabel("Log Drill", index) : drill.title}</p>
              {!hidden && <p className="mt-1 text-xs text-slate-500">{drill.source}</p>}
            </button>
          );
        })}
      </aside>

      <section className="min-w-0 space-y-4">
        <div className="panel p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-aws-orange">{active.id}</span>
            {!masked && <span className="chip">{active.source}</span>}
            <span className="chip">{active.difficulty}</span>
            {!masked && <span className="chip">{domainById(active.domainId).short}</span>}
          </div>
          <h2 className="mt-2 text-xl font-semibold">{masked ? blindLabel("Log Drill", logForensics.indexOf(active)) : active.title}</h2>
          {!masked && <div className="mt-3"><ServiceChips services={active.services} /></div>}
          <p className="mt-4 text-sm leading-6 text-slate-700 dark:text-slate-200">{active.prompt}</p>
        </div>

        <CodeBlock code={active.log} />

        <div className="space-y-2">
          {active.options.map((option) => {
            const isPicked = picked === option.id;
            const show = picked !== null;
            return (
              <button
                key={option.id}
                type="button"
                disabled={show}
                onClick={() => choose(option.id)}
                className={cx(
                  "w-full rounded-xl border px-3 py-3 text-left text-sm transition",
                  isPicked ? "border-aws-orange bg-aws-orange/10" : "border-slate-200 dark:border-white/10",
                  show && option.correct && "border-emerald-500 bg-emerald-500/10",
                  show && isPicked && !option.correct && "border-rose-500 bg-rose-500/10",
                )}
              >
                <span className="flex items-start gap-2">
                  {show && option.correct ? (
                    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : show && isPicked ? (
                    <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  ) : (
                    <span className="w-4 shrink-0 font-mono">{option.id}</span>
                  )}
                  <span>{option.text}</span>
                </span>
                {show && <span className="mt-2 block pl-6 text-slate-600 dark:text-slate-300">{option.rationale}</span>}
              </button>
            );
          })}
        </div>

        {selected && correct && (
          <div className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className={cx("font-semibold", selected.correct ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300")}>
                {selected.correct ? "Correct root-cause read" : `Correct answer: ${correct.id}`}
              </p>
              <button type="button" className="btn-ghost" onClick={() => setAnswer(null)}>
                <RotateCcw className="h-4 w-4" /> Try again
              </button>
            </div>

            <h3 className="mt-5 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">Field-by-field breakdown</h3>
            <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-100 text-xs uppercase tracking-wider text-slate-500 dark:bg-white/5">
                  <tr>
                    <th className="px-3 py-2">Field</th>
                    <th className="px-3 py-2">Observed value</th>
                    <th className="px-3 py-2">Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {active.breakdown.map((row) => (
                    <tr key={`${row.field}-${row.value}`} className="border-t border-slate-200 align-top dark:border-white/10">
                      <td className="px-3 py-2 font-mono text-xs text-aws-orange">{row.field}</td>
                      <td className="px-3 py-2 font-mono text-xs">{row.value}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{row.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="mt-4 space-y-3 text-sm leading-6">
              <div>
                <dt className="font-semibold">Root cause</dt>
                <dd className="text-slate-600 dark:text-slate-300">{active.rootCause}</dd>
              </div>
              <div>
                <dt className="font-semibold">Next remediation step</dt>
                <dd className="text-slate-600 dark:text-slate-300">{active.remediation}</dd>
              </div>
              <div className="rounded-lg bg-aws-orange/10 p-3">
                <dt className="font-semibold text-aws-orange">Exam tip</dt>
                <dd>{active.examTip}</dd>
              </div>
            </dl>
          </div>
        )}
      </section>
    </div>
  );
}
