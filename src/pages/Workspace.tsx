import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Timer } from "lucide-react";
import { audits } from "../data/audits";
import { domainById } from "../data/domains";
import { incidents } from "../data/incidents";
import { clamp, cx, formatTime } from "../lib/format";
import { useProgress } from "../state/progress";
import { CodeBlock, Delta, Gauge, GradeBadge, ServiceChips, SeverityBadge } from "../components/ui";
import type { Grade, Scenario } from "../types/content";

export function WorkspacePage() {
  const { track = "", id = "" } = useParams();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [track, id]);

  if (track !== "incident" && track !== "audit") {
    return <Missing />;
  }
  const scenario = (track === "incident" ? incidents : audits).find((item) => item.id === id);
  if (!scenario) return <Missing />;

  return <Workspace key={`${scenario.id}-${attempt}`} track={track} scenario={scenario} onRetry={() => setAttempt((value) => value + 1)} />;
}

function Missing() {
  return (
    <div className="panel p-6">
      <h1 className="text-xl font-semibold">Scenario not found</h1>
      <Link className="mt-3 inline-block text-aws-orange" to="/simulator">
        Back to the simulator
      </Link>
    </div>
  );
}

function Workspace({
  track,
  scenario,
  onRetry,
}: {
  track: "incident" | "audit";
  scenario: Scenario;
  onRetry: () => void;
}) {
  const { recordSim, store } = useProgress();
  const [tab, setTab] = useState(scenario.tabs[0]?.id ?? "");
  const [stageIndex, setStageIndex] = useState(0);
  const [meter, setMeter] = useState(scenario.initialMeter);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [phase, setPhase] = useState<"play" | "debrief">("play");
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(true);
  const stage = scenario.stages[stageIndex];
  const activeTab = scenario.tabs.find((item) => item.id === tab) ?? scenario.tabs[0];
  const meterKind = track === "incident" ? "risk" : "compliance";
  const gaugeLabel = track === "incident" ? "Risk Level" : "Compliance Posture";
  const deltaLabel = track === "incident" ? "Risk" : "Compliance";
  const scoreLabel = track === "incident" ? "Incident Score" : "Audit Score";
  const prior = store.sims[scenario.id];

  useEffect(() => {
    document.title = `${scenario.id} · SCS-C03 Prep Hub`;
  }, [scenario.id]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (phase !== "play" || !stage) return;
      if (!picked && ["1", "2", "3"].includes(event.key)) {
        const choice = stage.choices[Number(event.key) - 1];
        if (choice) choose(choice.id);
      }
      if (picked && event.key === "Enter") {
        event.preventDefault();
        advance();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function choose(choiceId: string) {
    if (picked || phase !== "play" || !stage) return;
    const choice = stage.choices.find((item) => item.id === choiceId);
    if (!choice) return;
    setPicked(choiceId);
    setScore((value) => clamp(value + choice.scoreDelta));
    setMeter((value) => clamp(value + choice.meterDelta));
    setChosen((value) => [...value, choiceId]);
    setGrades((value) => [...value, choice.grade]);
  }

  function advance() {
    if (!picked || !stage) return;
    if (stageIndex >= scenario.stages.length - 1) {
      setPhase("debrief");
      setRunning(false);
      recordSim(scenario.id, score, grades, meter);
      return;
    }
    setStageIndex((value) => value + 1);
    setPicked(null);
  }

  const selected = stage?.choices.find((choice) => choice.id === picked);
  const optimal = stage?.choices.find((choice) => choice.grade === "OPTIMAL");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to={`/simulator?track=${track}`} className="text-sm text-aws-orange">
            Back to scenarios
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-xl text-aws-orange">{scenario.id}</h1>
            <SeverityBadge severity={scenario.severity} />
            <span className="chip">{domainById(scenario.domainId).name}</span>
          </div>
          <h2 className="mt-1 text-2xl font-semibold">{scenario.title}</h2>
          <p className="mt-2 max-w-4xl text-sm text-slate-600 dark:text-slate-300">{scenario.summary}</p>
          <div className="mt-3">
            <ServiceChips services={scenario.services} />
          </div>
        </div>
        {prior && <p className="text-sm text-slate-500">Previous best {prior.best}</p>}
      </div>

      {phase === "debrief" ? (
        <Debrief
          track={track}
          scenario={scenario}
          score={score}
          meter={meter}
          elapsed={elapsed}
          grades={grades}
          chosen={chosen}
          onRetry={onRetry}
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <section className="panel order-2 p-4 xl:order-1">
            <div className="flex flex-wrap gap-2" role="tablist">
              {scenario.tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={item.id === activeTab?.id}
                  className={cx("btn", item.id === activeTab?.id ? "bg-ink-900 text-white dark:bg-white dark:text-ink-950" : "btn-ghost")}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-3">{activeTab && <CodeBlock code={activeTab.content} />}</div>
          </section>
          <section className="order-1 space-y-3 xl:order-2">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="panel flex items-center gap-3 p-4">
                <Timer className="h-5 w-5 text-aws-orange" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-500">Elapsed</p>
                  <p className="font-mono text-2xl">{formatTime(elapsed)}</p>
                </div>
              </div>
              <div className="panel flex justify-center p-2">
                <Gauge value={meter} label={gaugeLabel} kind={meterKind} />
              </div>
              <div className="panel flex flex-col items-center justify-center p-4">
                <p className="text-xs uppercase tracking-wider text-slate-500">{scoreLabel}</p>
                <p className="font-mono text-4xl">{score}</p>
              </div>
            </div>
            <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {scenario.stages.map((item, index) => (
                <li
                  key={item.name}
                  className={cx(
                    "rounded-xl border px-2 py-2 text-xs",
                    index === stageIndex
                      ? "border-aws-orange bg-aws-orange/10"
                      : "border-slate-200 dark:border-white/10",
                  )}
                >
                  <span className="font-mono text-slate-500">0{index + 1}</span>
                  <p className="mt-1 font-medium leading-4">{item.name}</p>
                  {grades[index] && (
                    <div className="mt-2">
                      <GradeBadge grade={grades[index]} />
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {stage && (
              <div className="panel p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-aws-orange">
                  Stage {stageIndex + 1} of {scenario.stages.length}
                </p>
                <h3 className="mt-1 text-lg font-semibold">{stage.name}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{stage.prompt}</p>
                <div className="mt-4 space-y-2">
                  {stage.choices.map((choice, index) => (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={Boolean(picked)}
                      onClick={() => choose(choice.id)}
                      className={cx(
                        "w-full rounded-xl border px-3 py-3 text-left text-sm transition",
                        picked === choice.id
                          ? "border-aws-orange bg-aws-orange/10"
                          : "border-slate-200 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/30",
                      )}
                    >
                      <span className="font-mono text-xs text-slate-500">{index + 1}</span>
                      <span className="ml-2">{choice.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {selected && (
              <div className="panel border-l-4 border-l-aws-orange p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <GradeBadge grade={selected.grade} />
                  <Delta label="Score" value={selected.scoreDelta} goodWhen="up" />
                  <Delta label={deltaLabel} value={selected.meterDelta} goodWhen={track === "incident" ? "down" : "up"} />
                </div>
                <p className="mt-3 text-sm leading-6">{selected.reasoning}</p>
                {selected.grade !== "OPTIMAL" && optimal && (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    <span className="font-medium text-emerald-600 dark:text-emerald-300">Stronger action. </span>
                    {optimal.text}
                  </p>
                )}
                <button type="button" className="btn-primary mt-4" onClick={advance}>
                  {stageIndex === scenario.stages.length - 1 ? "See debrief" : "Continue"}
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Debrief({
  track,
  scenario,
  score,
  meter,
  elapsed,
  grades,
  chosen,
  onRetry,
}: {
  track: "incident" | "audit";
  scenario: Scenario;
  score: number;
  meter: number;
  elapsed: number;
  grades: Grade[];
  chosen: string[];
  onRetry: () => void;
}) {
  const gaugeLabel = track === "incident" ? "Risk Level" : "Compliance Posture";
  return (
    <section className="panel p-6">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-aws-orange">Final Debrief</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Gauge value={score} label={track === "incident" ? "Incident Score" : "Audit Score"} kind="readiness" />
        <Gauge value={meter} label={gaugeLabel} kind={track === "incident" ? "risk" : "compliance"} />
        <div className="flex flex-col justify-center">
          <p className="text-sm text-slate-500">Elapsed {formatTime(elapsed)}</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Started at {scenario.initialMeter}. Ended at {meter}.
          </p>
        </div>
      </div>
      <ol className="mt-6 space-y-3">
        {scenario.stages.map((stage, index) => {
          const choice = stage.choices.find((item) => item.id === chosen[index]);
          return (
            <li key={stage.name} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-slate-500">0{index + 1}</span>
                <span className="font-medium">{stage.name}</span>
                {grades[index] && <GradeBadge grade={grades[index]} />}
              </div>
              {choice && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{choice.reasoning}</p>}
            </li>
          );
        })}
      </ol>
      <h3 className="mt-6 font-semibold">SCS-C03 exam takeaways</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-200">
        {scenario.takeaways.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={onRetry}>
          Retry scenario
        </button>
        <Link className="btn-ghost" to={`/simulator?track=${track}`}>
          Scenario list
        </Link>
      </div>
    </section>
  );
}
