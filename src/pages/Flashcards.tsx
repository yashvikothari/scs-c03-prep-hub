import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { domainById, domains, isDomainId } from "../data/domains";
import { flashcards } from "../data/flashcards";
import { cx } from "../lib/format";
import { useProgress } from "../state/progress";
import { Gauge } from "../components/ui";
import type { FlashStatus } from "../types/content";

export function FlashcardsPage() {
  const [params, setParams] = useSearchParams();
  const { store, setFlash, toggleBookmark, openReset } = useProgress();
  const queue = params.get("queue") ?? "all";
  const domainParam = params.get("domain");
  const domain = isDomainId(domainParam) ? domainParam : null;
  const service = params.get("service");
  const savedOnly = params.get("saved") === "1";
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const statusOf = (id: string): FlashStatus => store.flash[id] ?? "new";
  const mastered = flashcards.filter((card) => statusOf(card.id) === "mastered").length;
  const review = flashcards.filter((card) => statusOf(card.id) === "review").length;
  const fresh = flashcards.length - mastered - review;

  const services = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of flashcards) {
      if (domain && card.domainId !== domain) continue;
      counts.set(card.service, (counts.get(card.service) ?? 0) + 1);
    }
    return [...counts.entries()].sort((left, right) => left[0].localeCompare(right[0]));
  }, [domain]);

  const deck = flashcards.filter((card) => {
    const status = statusOf(card.id);
    if (queue === "review" && status !== "review") return false;
    if (queue === "mastered" && status !== "mastered") return false;
    if (queue === "new" && status !== "new") return false;
    if (domain && card.domainId !== domain) return false;
    if (service && card.service !== service) return false;
    if (savedOnly && !store.bookmarks.includes(card.id)) return false;
    return true;
  });

  const filterKey = `${queue}|${domain ?? ""}|${service ?? ""}|${savedOnly ? "1" : "0"}`;
  useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [filterKey]);

  useEffect(() => {
    document.title = "Flashcards · SCS-C03 Prep Hub";
  }, []);

  const safeIndex = deck.length ? Math.min(Math.max(index, 0), deck.length - 1) : 0;
  const card = deck[safeIndex];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (["INPUT", "TEXTAREA", "BUTTON", "SELECT"].includes(target.tagName) || target.isContentEditable) return;
      if (event.key === " ") {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((value) => Math.min(deck.length - 1, value + 1));
        setFlipped(false);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((value) => Math.max(0, value - 1));
        setFlipped(false);
      } else if ((event.key === "m" || event.key === "M") && card) {
        setFlash(card.id, "mastered");
      } else if ((event.key === "r" || event.key === "R") && card) {
        setFlash(card.id, "review");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, deck.length, setFlash]);

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    if (key === "domain") next.delete("service");
    setParams(next);
  }

  function go(next: number) {
    if (next < 0 || next >= deck.length) return;
    setIndex(next);
    setFlipped(false);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <aside className="panel h-fit p-4 lg:sticky lg:top-20">
        <div className="flex justify-center">
          <Gauge value={flashcards.length ? (mastered / flashcards.length) * 100 : 0} label="Mastery" kind="readiness" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
          <CountButton label="Mastered" value={mastered} active={queue === "mastered"} onClick={() => setParam("queue", queue === "mastered" ? null : "mastered")} />
          <CountButton label="Review" value={review} active={queue === "review"} onClick={() => setParam("queue", queue === "review" ? null : "review")} />
          <CountButton label="New" value={fresh} active={queue === "new"} onClick={() => setParam("queue", queue === "new" ? null : "new")} />
        </div>
        <h2 className="mt-5 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">Domain</h2>
        <div className="mt-2 space-y-1">
          <FilterRow active={!domain} label="All domains" count={flashcards.length} onClick={() => setParam("domain", null)} />
          {domains.map((item) => (
            <FilterRow
              key={item.id}
              active={domain === item.id}
              label={item.short}
              count={flashcards.filter((cardItem) => cardItem.domainId === item.id).length}
              onClick={() => setParam("domain", item.id)}
            />
          ))}
        </div>
        <h2 className="mt-5 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">AWS service</h2>
        <div className="mt-2 max-h-48 space-y-1 overflow-auto">
          <FilterRow active={!service} label="All services" count={domain ? flashcards.filter((item) => item.domainId === domain).length : flashcards.length} onClick={() => setParam("service", null)} />
          {services.map(([name, count]) => (
            <FilterRow key={name} active={service === name} label={name} count={count} onClick={() => setParam("service", name)} />
          ))}
        </div>
        <button type="button" className={cx("btn mt-4 w-full", savedOnly ? "bg-aws-orange text-ink-950" : "btn-ghost")} onClick={() => setParam("saved", savedOnly ? null : "1")}>
          Bookmarks only
        </button>
        <button type="button" className="btn-ghost mt-2 w-full" onClick={openReset}>
          Reset Progress
        </button>
      </aside>

      <section>
        {!card && (
          <div className="panel p-6">
            <h1 className="text-xl font-semibold">Nothing in this queue</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {queue === "review"
                ? "No cards are marked Review Again. Master a card, or send one back when the answer did not stick."
                : "Change the domain, service, or bookmark filter."}
            </p>
            {queue === "review" && (
              <button type="button" className="btn-primary mt-4" onClick={() => setParam("queue", "new")}>
                Show new cards
              </button>
            )}
          </div>
        )}
        {card && (
          <>
            <div className="mb-3 flex items-center justify-between gap-3 text-sm">
              <p className="font-mono">
                {safeIndex + 1} / {deck.length}
              </p>
              <p className="text-slate-500">
                <span className="kbd">Space</span> flip <span className="kbd">←</span> <span className="kbd">→</span> move
              </p>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <div className="h-full bg-aws-orange" style={{ width: `${((safeIndex + 1) / deck.length) * 100}%` }} />
            </div>
            <div className="flip-scene mt-4 h-[460px]">
              <div className={cx("flip-card", flipped && "is-flipped")}>
                <article className="flip-face panel cursor-pointer overflow-auto p-6" onClick={() => setFlipped(true)}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
                      <span className="chip">{domainById(card.domainId).short}</span>
                      <span className="chip">{card.service}</span>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost px-2"
                      aria-label="Bookmark flashcard"
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleBookmark(card.id);
                      }}
                    >
                      <Star className={cx("h-4 w-4", store.bookmarks.includes(card.id) && "fill-aws-orange text-aws-orange")} />
                    </button>
                  </div>
                  <p className="mt-6 text-lg leading-7">{card.prompt}</p>
                  <p className="mt-6 text-sm text-slate-500">Click the card or press Space.</p>
                </article>
                <article className="flip-face flip-back panel cursor-pointer overflow-auto p-6" onClick={() => setFlipped(false)}>
                  <h2 className="text-xl font-semibold">{card.answerTitle}</h2>
                  <ul className="mt-4 space-y-2">
                    {card.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-2 text-sm leading-6">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={(event) => {
                        event.stopPropagation();
                        setFlash(card.id, "review");
                      }}
                    >
                      Review Again
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={(event) => {
                        event.stopPropagation();
                        setFlash(card.id, "mastered");
                      }}
                    >
                      Mastered
                    </button>
                  </div>
                </article>
              </div>
            </div>
            <div className="mt-4 flex justify-between">
              <button type="button" className="btn-ghost" onClick={() => go(safeIndex - 1)} disabled={safeIndex === 0}>
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <button type="button" className="btn-ghost" onClick={() => go(safeIndex + 1)} disabled={safeIndex >= deck.length - 1}>
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function CountButton({ label, value, active, onClick }: { label: string; value: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cx("rounded-xl px-2 py-2", active ? "bg-aws-orange/20 ring-1 ring-aws-orange" : "bg-slate-100 dark:bg-white/5")}>
      <div className="font-mono text-lg">{value}</div>
      <div>{label}</div>
    </button>
  );
}

function FilterRow({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cx("flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm", active ? "bg-aws-orange/15" : "hover:bg-slate-100 dark:hover:bg-white/5")}>
      <span>{label}</span>
      <span className="font-mono text-xs text-slate-500">{count}</span>
    </button>
  );
}
