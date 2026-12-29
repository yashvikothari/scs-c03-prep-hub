import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, ClipboardList, ShieldAlert, Target } from "lucide-react";
import { audits } from "../data/audits";
import { domainById } from "../data/domains";
import { examTraps } from "../data/examTraps";
import { flashcards } from "../data/flashcards";
import { incidents } from "../data/incidents";
import { logForensics } from "../data/logForensics";
import { mcqs } from "../data/mcqs";
import { policyLabs } from "../data/policyLabs";
import { domainScores, overallReadiness, weakestId } from "../lib/readiness";
import { useProgress } from "../state/progress";
import type { SimRecord } from "../types/progress";
import { Bar, Gauge } from "../components/ui";

export function DashboardPage() {
  const navigate = useNavigate();
  const { store } = useProgress();
  const rows = domainScores(store);
  const overall = overallReadiness(rows);
  const weakest = domainById(weakestId(rows));
  const reviewCount = flashcards.filter((card) => store.flash[card.id] === "review").length;
  const labsCleared = policyLabs.filter((lab) => store.labs[lab.id]?.lastCorrect).length;
  const recentSims = Object.entries(store.sims)
    .filter((entry): entry is [string, SimRecord] => entry[1] !== undefined)
    .sort((left, right) => right[1].updatedAt.localeCompare(left[1].updatedAt))
    .slice(0, 4);
  const lastExam = store.exams[0];

  useEffect(() => {
    document.title = "Dashboard · SCS-C03 Prep Hub";
  }, []);

  function practiceWeakest() {
    const hasIncident = incidents.some((scenario) => scenario.domainId === weakest.id);
    if (hasIncident) {
      navigate(`/simulator?domain=${weakest.id}`);
      return;
    }
    const hasAudit = audits.some((scenario) => scenario.domainId === weakest.id);
    if (hasAudit) {
      navigate(`/simulator?domain=${weakest.id}&track=audit`);
      return;
    }
    navigate(`/mcq?domain=${weakest.id}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-aws-orange">AWS Certified Security - Specialty</p>
        <h1 className="mt-1 text-3xl font-semibold">Exam readiness</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
          Scores stay in this browser. Each practice track mixes flashcard mastery, MCQ accuracy, and best simulator score. Tracks you have not touched stay at zero, so the overall number is a drill score, not a scaled exam result.
        </p>
      </div>

      <section className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="panel flex flex-col items-center p-6">
          <Gauge value={overall} label="Readiness" kind="readiness" />
          <p className="mt-3 text-center text-sm text-slate-500 dark:text-slate-400">
            Mean of the six practice tracks. Passing the real exam is a scaled 750.
          </p>
          <dl className="mt-4 grid w-full grid-cols-2 gap-2 text-center text-xs">
            <div className="rounded-xl bg-slate-100 px-2 py-3 dark:bg-white/5">
              <dt className="text-slate-500">Policy labs</dt>
              <dd className="font-mono text-lg">{labsCleared}/{policyLabs.length}</dd>
            </div>
            <div className="rounded-xl bg-slate-100 px-2 py-3 dark:bg-white/5">
              <dt className="text-slate-500">Review queue</dt>
              <dd className="font-mono text-lg">{reviewCount}</dd>
            </div>
          </dl>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <article key={row.id} className="panel p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] text-slate-500">0{row.number}</p>
                  <h2 className="text-sm font-semibold leading-5">{row.name}</h2>
                  <p className="mt-1 text-[11px] text-slate-500">{row.official}</p>
                </div>
                <p className="font-mono text-2xl">{row.readiness}</p>
              </div>
              <Bar value={row.readiness} />
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Cards {row.cardsMastered}/{row.cardsTotal} mastered
                {" · "}
                MCQ {row.mcqAttempts ? `${row.mcqPct}%` : "no attempts"}
                {row.hasSims ? ` · Sims ${row.simPct}%` : ""}
              </p>
              {!row.attempted && <p className="mt-1 text-xs text-amber-600 dark:text-amber-300">Not started</p>}
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <button type="button" className="panel p-4 text-left hover:shadow-glow" onClick={practiceWeakest}>
          <Target className="h-5 w-5 text-aws-orange" />
          <h2 className="mt-3 font-semibold">Practice Weakest Domain</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{weakest.name}</p>
        </button>
        <button type="button" className="panel p-4 text-left hover:shadow-glow" onClick={() => navigate("/flashcards?queue=review")}>
          <BookOpen className="h-5 w-5 text-emerald-500" />
          <h2 className="mt-3 font-semibold">Flashcard Review Queue</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {reviewCount ? `${reviewCount} cards marked Review Again` : "No cards waiting. The queue page will say so."}
          </p>
        </button>
        <button
          type="button"
          className="panel p-4 text-left hover:shadow-glow"
          onClick={() => navigate(`/simulator/incident/${incidents[Math.floor(Math.random() * incidents.length)].id}`)}
        >
          <ShieldAlert className="h-5 w-5 text-rose-500" />
          <h2 className="mt-3 font-semibold">Start Random SOC Incident</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Detect, investigate, contain, recover.</p>
        </button>
        <button
          type="button"
          className="panel p-4 text-left hover:shadow-glow"
          onClick={() => navigate(`/simulator/audit/${audits[Math.floor(Math.random() * audits.length)].id}`)}
        >
          <ClipboardList className="h-5 w-5 text-sky-500" />
          <h2 className="mt-3 font-semibold">Start Random Audit Review</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Audit, diagnose the gap, select the fix, verify.</p>
        </button>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="font-semibold">Weak domains</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {store.weakDomains.map((id) => (
              <span key={id} className="chip">
                {domainById(id).short}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Saved with the rest of your progress. A track under 70 after you have started it is listed. Before any activity, the lowest track is stored.
          </p>
        </div>
        <div className="panel p-5">
          <h2 className="font-semibold">Recent results</h2>
          {lastExam && (
            <p className="mt-2 text-sm">
              Last timed exam {lastExam.correct}/{lastExam.total} on {new Date(lastExam.at).toLocaleString()}
            </p>
          )}
          <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
            {recentSims.map(([id, row]) => (
              <li key={id} className="flex justify-between gap-3">
                <span className="font-mono">{id}</span>
                <span>
                  last {row.last} · best {row.best}
                </span>
              </li>
            ))}
            {!recentSims.length && !lastExam && <li>No simulator or timed exam recorded yet.</li>}
          </ul>
        </div>
      </section>

      <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
        This hub drills six practice tracks: Threat Detection and Incident Response, Security Logging and Monitoring, Infrastructure Security, Identity and Access Management, Data Protection, and Management and Security Governance.
        Official SCS-C03 scored weights are Detection 16%, Incident Response 14%, Infrastructure Security 18%, Identity and Access Management 20%, Data Protection 18%, and Security Foundations and Governance 14%.
        Content in this app: {incidents.length + audits.length} scenarios, {flashcards.length} flashcards, {mcqs.length} questions, {policyLabs.length} policy labs, {examTraps.length} exam traps, and {logForensics.length} log-forensics drills.
      </p>
    </div>
  );
}
