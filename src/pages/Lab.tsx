import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { examTraps } from "../data/examTraps";
import { policyLabs } from "../data/policyLabs";
import { cx } from "../lib/format";
import { blindLabel, useBlindMode } from "../state/blindMode";
import { useProgress } from "../state/progress";
import { CodeBlock } from "../components/ui";
import { LogForensics } from "../components/LogForensics";
import type { Outcome, PolicyLayer } from "../types/content";
import type { LabRecord } from "../types/progress";

const outcomes: { id: Outcome; label: string }[] = [
  { id: "explicit-allow", label: "Explicit Allow" },
  { id: "implicit-deny", label: "Implicit Deny" },
  { id: "explicit-deny", label: "Explicit Deny" },
];

// A Record keeps this list exhaustive: adding a PolicyLayer without a hint fails the type check.
const layerHints: Record<PolicyLayer, string> = {
  "Organizations SCP": "Organization ceiling on member accounts",
  "Permissions Boundary": "Ceiling attached to the user or role",
  "IAM Identity Policy": "Permissions attached to the caller",
  "STS Session Policy": "Ceiling passed when the session was created",
  "Resource-Based Policy": "Bucket, queue, or similar resource policy",
  "Direct Role-Session ARN Grant": "Resource policy naming the exact session ARN",
  "VPC Endpoint Policy": "Filter on traffic through the endpoint",
  "KMS Key Policy": "Key authorization and IAM delegation",
  "IAM Trust Policy": "Who may assume the target role",
};
const policyLayers = Object.keys(layerHints) as PolicyLayer[];

type LabTab = "policy" | "traps" | "forensics";
type LabFilter = "all" | "missed" | "unattempted";

// Records saved before layer attribution have no lastLayerCorrect, so they count as missed only on the answer itself.
const labFilters: { id: LabFilter; label: string; empty: string; matches: (row: LabRecord | undefined) => boolean }[] = [
  { id: "all", label: "All", empty: "No policy labs available.", matches: () => true },
  {
    id: "missed",
    label: "Missed / Wrong Layer",
    empty: "No missed labs. Labs appear here when your latest answer or decisive layer was wrong.",
    matches: (row) => row?.lastCorrect === false || row?.lastLayerCorrect === false,
  },
  {
    id: "unattempted",
    label: "Unattempted",
    empty: "You have attempted every policy lab.",
    matches: (row) => !row?.attempts,
  },
];

export function LabPage() {
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get("tab");
  const tab: LabTab = requestedTab === "traps" || requestedTab === "forensics" ? requestedTab : "policy";
  const { store, recordLab, recordTrap, clearTrap } = useProgress();
  const requested = params.get("lab");
  const requestedDrill = params.get("drill");
  const activeLab = policyLabs.find((lab) => lab.id === requested) ?? policyLabs[0];
  const [pickedOutcome, setPickedOutcome] = useState<Outcome | null>(null);
  const [pickedLine, setPickedLine] = useState<number | null>(null);
  const [pickedLayer, setPickedLayer] = useState<PolicyLayer | null>(null);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [filterId, setFilterId] = useState<LabFilter>("all");
  const [heldId, setHeldId] = useState<string | null>(null);
  const { blindMode, toggleBlindMode } = useBlindMode();
  const [verdict, setVerdict] = useState<boolean | null>(null);

  useEffect(() => {
    document.title = "Policy and traps · SCS-C03 Prep Hub";
  }, []);

  useEffect(() => {
    setPickedOutcome(null);
    setPickedLine(null);
    setPickedLayer(null);
    setRevealedId(null);
    setHeldId(null);
    setVerdict(null);
  }, [activeLab.id]);

  function setTab(next: LabTab) {
    const search = new URLSearchParams(params);
    search.set("tab", next);
    setParams(search);
  }

  function openLab(id: string) {
    const search = new URLSearchParams(params);
    search.set("tab", "policy");
    search.set("lab", id);
    setParams(search);
  }

  function openDrill(id: string) {
    const search = new URLSearchParams(params);
    search.set("tab", "forensics");
    search.set("drill", id);
    setParams(search);
  }

  // Tied to the lab ID so switching labs never shows the next lab's title or answer before the reset above runs.
  const revealed = revealedId === activeLab.id;
  const masked = blindMode && !revealed;
  const activeFilter = labFilters.find((item) => item.id === filterId) ?? labFilters[0];
  const hasMatches = policyLabs.some((lab) => activeFilter.matches(store.labs[lab.id]));

  function chooseFilter(next: LabFilter) {
    setFilterId(next);
    setHeldId(null);
  }

  const correctLine = activeLab.policy.split("\n").findIndex((line) => line.includes(activeLab.correctLineIncludes ?? "___none___")) + 1;

  const answerPicked = activeLab.mode === "outcome" ? pickedOutcome !== null : pickedLine !== null;
  const layerCorrect = pickedLayer === activeLab.decisiveLayer;
  const answerNoun = activeLab.mode === "outcome" ? "outcome" : "broken line";

  function submitLab() {
    if (revealed || !answerPicked || !pickedLayer) return;
    const correct = activeLab.mode === "outcome" ? pickedOutcome === activeLab.correctOutcome : pickedLine === correctLine;
    setVerdict(correct);
    setRevealedId(activeLab.id);
    // Submitting can drop the lab out of the current filter. Keep it listed until the learner moves on.
    if (activeFilter.matches(store.labs[activeLab.id])) setHeldId(activeLab.id);
    recordLab(activeLab.id, correct, layerCorrect);
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-aws-orange">Policy evaluation, exam traps, and log forensics</p>
        <h1 className="mt-1 text-3xl font-semibold">Security analysis lab</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={cx("btn", tab === "policy" ? "bg-aws-orange text-ink-950" : "btn-ghost")} onClick={() => setTab("policy")}>
          JSON Policy Debugger
        </button>
        <button type="button" className={cx("btn", tab === "traps" ? "bg-aws-orange text-ink-950" : "btn-ghost")} onClick={() => setTab("traps")}>
          Exam Trap Comparisons
        </button>
        <button type="button" className={cx("btn", tab === "forensics" ? "bg-aws-orange text-ink-950" : "btn-ghost")} onClick={() => setTab("forensics")}>
          Log Forensics Drills
        </button>
        {tab !== "traps" && (
          <button
            type="button"
            role="switch"
            aria-checked={blindMode}
            title="Hides titles, topics, and hints until you answer"
            className="btn-ghost sm:ml-auto"
            onClick={toggleBlindMode}
          >
            Exam Blind Mode
            <span
              aria-hidden="true"
              className={cx("flex h-5 w-9 items-center rounded-full p-0.5 transition", blindMode ? "bg-aws-orange" : "bg-slate-400 dark:bg-slate-600")}
            >
              <span className={cx("h-4 w-4 rounded-full bg-white shadow transition", blindMode && "translate-x-4")} />
            </span>
          </button>
        )}
      </div>
      {tab !== "traps" && blindMode && (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Blind mode is on. Titles, topics, and hints stay hidden until you answer, including on repeat attempts.
        </p>
      )}

      {tab === "policy" && (
        <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
          <aside className="min-w-0 space-y-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter policy labs">
              {labFilters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.id === filterId}
                  onClick={() => chooseFilter(item.id)}
                  className={cx(
                    "btn rounded-full px-3 py-1 text-xs",
                    item.id === filterId ? "bg-ink-900 text-white dark:bg-white dark:text-ink-950" : "btn-ghost",
                  )}
                >
                  {item.label} ({policyLabs.filter((lab) => item.matches(store.labs[lab.id])).length})
                </button>
              ))}
            </div>
            {!hasMatches && <p className="panel p-3 text-sm text-slate-600 dark:text-slate-300">{activeFilter.empty}</p>}
            {policyLabs.map((lab, index) => {
              const row = store.labs[lab.id];
              if (!activeFilter.matches(row) && lab.id !== heldId) return null;
              const hidden = blindMode && lab.id !== revealedId;
              const details = [
                hidden ? null : lab.policyType,
                row ? (row.lastCorrect ? "last answer correct" : "last answer missed") : hidden ? "not attempted" : null,
                row?.lastLayerCorrect === undefined ? null : row.lastLayerCorrect ? "layer correct" : "layer missed",
              ];
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => openLab(lab.id)}
                  className={cx("panel w-full p-3 text-left", lab.id === activeLab.id && "ring-1 ring-aws-orange")}
                >
                  <p className="font-mono text-xs text-aws-orange">{lab.id}</p>
                  <p className="text-sm font-medium">{hidden ? blindLabel("Policy Lab", index) : lab.title}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{details.filter(Boolean).join(" · ")}</p>
                </button>
              );
            })}
          </aside>
          <section className="min-w-0 space-y-4">
            <div className="panel p-4">
              <p className="font-mono text-sm text-aws-orange">{activeLab.id}</p>
              <h2 className="text-xl font-semibold">
                {masked ? blindLabel("Policy Lab", policyLabs.indexOf(activeLab)) : activeLab.title}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{activeLab.brief}</p>
              <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-wider text-slate-500">Principal</dt>
                  <dd className="break-all font-mono text-xs">{activeLab.request.principal}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-slate-500">Action</dt>
                  <dd className="break-all font-mono text-xs">{activeLab.request.action}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-wider text-slate-500">Resource</dt>
                  <dd className="break-all font-mono text-xs">{activeLab.request.resource}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-wider text-slate-500">Request context</dt>
                  <dd className="[overflow-wrap:anywhere]">{activeLab.request.context}</dd>
                </div>
              </dl>
            </div>
            <CodeBlock
              code={activeLab.policy}
              selectedLine={activeLab.mode === "line" ? pickedLine : null}
              onPickLine={activeLab.mode === "line" && !revealed ? setPickedLine : undefined}
            />
            {activeLab.mode === "outcome" ? (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">1. What is the final decision?</legend>
                <div className="grid gap-2 md:grid-cols-3">
                  {outcomes.map((outcome) => (
                    <button
                      key={outcome.id}
                      type="button"
                      disabled={revealed}
                      aria-pressed={pickedOutcome === outcome.id}
                      onClick={() => setPickedOutcome(outcome.id)}
                      className={cx(
                        "btn",
                        pickedOutcome === outcome.id ? "bg-aws-orange text-ink-950" : "btn-ghost",
                      )}
                    >
                      {outcome.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : (
              <p className="text-sm font-medium">1. Click the broken line in the policy. Selected line: {pickedLine ?? "none"}.</p>
            )}
            <fieldset>
              <legend className="text-sm font-medium">
                2. {activeLab.layerPrompt ?? "Which policy layer determined or flipped that verdict?"}
              </legend>
              <p className="mb-2 mt-1 text-xs text-slate-500">Pick the most specific layer that applies.</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {policyLayers.map((layer) => (
                  <button
                    key={layer}
                    type="button"
                    disabled={revealed}
                    aria-pressed={pickedLayer === layer}
                    onClick={() => setPickedLayer(layer)}
                    className={cx(
                      "rounded-lg border px-3 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aws-orange/70",
                      pickedLayer === layer ? "border-aws-orange bg-aws-orange/10" : "border-slate-200 dark:border-white/10",
                    )}
                  >
                    <span className="block font-medium">{layer}</span>
                    {!masked && <span className="block text-xs text-slate-500">{layerHints[layer]}</span>}
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="button" className="btn-primary" disabled={!answerPicked || !pickedLayer || revealed} onClick={submitLab}>
              Check answer
            </button>
            {revealed && (
              <div className="panel p-4" role="status">
                <p
                  className={cx(
                    "font-semibold",
                    verdict && layerCorrect
                      ? "text-emerald-600 dark:text-emerald-300"
                      : verdict || layerCorrect
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-rose-600 dark:text-rose-300",
                  )}
                >
                  {verdict && layerCorrect
                    ? `Both correct: the ${answerNoun} and the decisive layer.`
                    : verdict
                      ? `Your ${answerNoun} is correct, but the decisive layer is not.`
                      : layerCorrect
                        ? `You found the decisive layer, but the ${answerNoun} is not correct.`
                        : `Neither the ${answerNoun} nor the decisive layer is correct.`}
                </p>
                {activeLab.mode === "outcome" && activeLab.correctOutcome && (
                  <p className="mt-1 text-sm">
                    Decision: {outcomes.find((item) => item.id === activeLab.correctOutcome)?.label}.
                  </p>
                )}
                {activeLab.mode === "line" && <p className="mt-1 text-sm">The broken line is {correctLine}.</p>}
                <p className="mt-1 text-sm">
                  Decisive layer: {activeLab.decisiveLayer}.{!layerCorrect && ` You picked ${pickedLayer}.`} {activeLab.layerRationale}
                </p>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6">
                  {activeLab.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "traps" && (
        <div className="space-y-4">
          {examTraps.map((trap) => {
            const chosen = store.traps[trap.id];
            const picked = trap.options.find((option) => option.id === chosen);
            return (
              <article key={trap.id} className="panel p-5">
                <p className="font-mono text-xs text-aws-orange">{trap.id}</p>
                <h2 className="text-xl font-semibold">{trap.title}</h2>
                <div className={cx("mt-4 grid gap-3", trap.columns.length > 2 ? "lg:grid-cols-3" : "md:grid-cols-2")}>
                  {trap.columns.map((column) => (
                    <div key={column.name} className="rounded-xl bg-slate-100 p-3 dark:bg-white/5">
                      <h3 className="font-semibold">{column.name}</h3>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700 dark:text-slate-200">
                        {column.points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm leading-6">{trap.rule}</p>
                <div className="mt-4 rounded-xl border border-slate-200 p-4 dark:border-white/10">
                  <p className="text-sm font-medium">{trap.scenario}</p>
                  <div className="mt-3 space-y-2">
                    {trap.options.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        disabled={Boolean(chosen)}
                        onClick={() => recordTrap(trap.id, option.id)}
                        className={cx(
                          "w-full rounded-lg border px-3 py-2 text-left text-sm",
                          chosen === option.id ? "border-aws-orange bg-aws-orange/10" : "border-slate-200 dark:border-white/10",
                        )}
                      >
                        {option.text}
                      </button>
                    ))}
                  </div>
                  {picked && (
                    <div className="mt-3 space-y-2 text-sm">
                      <p className={picked.correct ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}>
                        {picked.correct ? "Correct. " : "Not the best pick. "}
                        {picked.why}
                      </p>
                      {!picked.correct && (
                        <p className="text-slate-700 dark:text-slate-200">
                          Better choice: {trap.options.find((option) => option.correct)?.text}{" "}
                          {trap.options.find((option) => option.correct)?.why}
                        </p>
                      )}
                    </div>
                  )}
                  {chosen && (
                    <button type="button" className="btn-ghost mt-3" onClick={() => clearTrap(trap.id)}>
                      Try again
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {tab === "forensics" && <LogForensics requested={requestedDrill} onOpen={openDrill} blindMode={blindMode} />}
    </div>
  );
}
