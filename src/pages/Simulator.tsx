import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Star } from "lucide-react";
import { audits } from "../data/audits";
import { domainById, domains, isDomainId } from "../data/domains";
import { incidents } from "../data/incidents";
import { cx } from "../lib/format";
import { useProgress } from "../state/progress";
import { ServiceChips, SeverityBadge } from "../components/ui";
import type { Scenario } from "../types/content";

type SimulatorTrack = "incident" | "audit";

function readTrack(value: string | null): SimulatorTrack {
  return value === "audit" || value === "incident" ? value : "incident";
}

export function SimulatorPage() {
  const [params, setParams] = useSearchParams();
  // useSearchParams returns a new snapshot whenever the URL query changes, so
  // this derives the selected tab on initial load, browser history, and in-page updates.
  const track = readTrack(params.get("track"));
  const requestedDomain = params.get("domain");
  const domain = isDomainId(requestedDomain) ? requestedDomain : null;
  const { store, toggleBookmark } = useProgress();
  const source = track === "audit" ? audits : incidents;
  const visible = source.filter((scenario) => !domain || scenario.domainId === domain);

  useEffect(() => {
    document.title = "Simulator · SCS-C03 Prep Hub";
  }, []);

  function update(next: { track?: SimulatorTrack; domain?: string | null }) {
    const search = new URLSearchParams(params);
    if (next.track) search.set("track", next.track);
    if (next.domain !== undefined) {
      if (next.domain) search.set("domain", next.domain);
      else search.delete("domain");
    }
    setParams(search);
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-aws-orange">Dual-track hands-on simulator</p>
        <h1 className="mt-1 text-3xl font-semibold">Practice the decision, not the definition</h1>
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Simulator track">
        <button
          type="button"
          role="tab"
          aria-selected={track === "incident"}
          className={cx("btn", track === "incident" ? "bg-aws-orange text-ink-950" : "btn-ghost")}
          onClick={() => update({ track: "incident" })}
        >
          SOC Incident Response
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={track === "audit"}
          className={cx("btn", track === "audit" ? "bg-aws-orange text-ink-950" : "btn-ghost")}
          onClick={() => update({ track: "audit" })}
        >
          Architecture and Audit Review
        </button>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {track === "incident"
          ? "Detect -> Investigate -> Contain -> Recover"
          : "Audit -> Diagnose Gap -> Select Fix -> Verify"}
      </p>
      <div className="flex flex-wrap gap-2">
        <FilterChip active={!domain} onClick={() => update({ domain: null })}>
          All domains
        </FilterChip>
        {domains.map((item) => (
          <FilterChip key={item.id} active={domain === item.id} onClick={() => update({ domain: item.id })}>
            {item.short}
          </FilterChip>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {visible.map((scenario) => (
          <ScenarioCard
            key={scenario.id}
            scenario={scenario}
            track={track}
            bookmarked={store.bookmarks.includes(scenario.id)}
            best={store.sims[scenario.id]?.best}
            onBookmark={() => toggleBookmark(scenario.id)}
          />
        ))}
        {!visible.length && <p className="text-sm text-slate-500">No scenarios in this track for that domain.</p>}
      </div>
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className={cx("btn", active ? "bg-ink-900 text-white dark:bg-white dark:text-ink-950" : "btn-ghost")}>
      {children}
    </button>
  );
}

function ScenarioCard({
  scenario,
  track,
  bookmarked,
  best,
  onBookmark,
}: {
  scenario: Scenario;
  track: "incident" | "audit";
  bookmarked: boolean;
  best?: number;
  onBookmark: () => void;
}) {
  return (
    <article className="panel relative p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-aws-orange">{scenario.id}</p>
          <h2 className="mt-1 text-lg font-semibold leading-6">
            <Link className="hover:underline" to={`/simulator/${track}/${scenario.id}`}>
              {scenario.title}
            </Link>
          </h2>
        </div>
        <button type="button" className="btn-ghost px-2" aria-label="Bookmark scenario" onClick={onBookmark}>
          <Star className={cx("h-4 w-4", bookmarked && "fill-aws-orange text-aws-orange")} />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <SeverityBadge severity={scenario.severity} />
        <span className="chip">{domainById(scenario.domainId).short}</span>
        {typeof best === "number" && <span className="chip">best {best}</span>}
      </div>
      <div className="mt-3">
        <ServiceChips services={scenario.services} />
      </div>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{scenario.summary}</p>
    </article>
  );
}
