import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { isDomainId, isOfficialDomainId } from "../data/domains";
import { domainScores, weakDomainIds } from "../lib/readiness";
import type { FlashStatus, Grade, OfficialDomainId } from "../types/content";
import type { ExamRecord, LabRecord, McqRecord, Persisted, SimRecord } from "../types/progress";

const KEY = "scs-c03-progress-v1";
const safeKey = /^[A-Za-z0-9_.:/-]{1,160}$/;

function emptyProgress(): Persisted {
  return {
    version: 1,
    flash: {},
    mcq: {},
    bookmarks: [],
    sims: {},
    exams: [],
    traps: {},
    labs: {},
    forensics: {},
    weakDomains: ["threat-detection"],
    domainReadiness: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null;
}

function cleanMap<T>(value: unknown, read: (entry: unknown) => T | null): Partial<Record<string, T>> {
  const result: Record<string, T> = {};
  if (!isRecord(value)) return result;
  for (const [key, raw] of Object.entries(value)) {
    if (!safeKey.test(key)) continue;
    const parsed = read(raw);
    if (parsed !== null) result[key] = parsed;
  }
  return result;
}

function readMcqRecord(value: unknown): McqRecord | null {
  if (!isRecord(value)) return null;
  const attempts = finiteNumber(value.attempts);
  const correct = finiteNumber(value.correct);
  if (attempts === null || correct === null || correct > attempts || typeof value.lastCorrect !== "boolean") return null;
  return { attempts, correct, lastCorrect: value.lastCorrect };
}

function readLabRecord(value: unknown): LabRecord | null {
  const record: LabRecord | null = readMcqRecord(value);
  if (record && isRecord(value) && typeof value.lastLayerCorrect === "boolean") {
    record.lastLayerCorrect = value.lastLayerCorrect;
  }
  return record;
}

function readSimRecord(value: unknown): SimRecord | null {
  if (!isRecord(value)) return null;
  const best = finiteNumber(value.best, 0, 100);
  const last = finiteNumber(value.last, 0, 100);
  const attempts = finiteNumber(value.attempts);
  const meter = finiteNumber(value.meter, 0, 100);
  const validGrades = ["OPTIMAL", "PARTIAL", "RISKY"] as const;
  if (
    best === null ||
    last === null ||
    attempts === null ||
    meter === null ||
    !Array.isArray(value.grades) ||
    !value.grades.every((grade) => validGrades.includes(grade as (typeof validGrades)[number])) ||
    typeof value.updatedAt !== "string"
  ) {
    return null;
  }
  return {
    best,
    last,
    attempts,
    meter,
    grades: value.grades as Grade[],
    updatedAt: value.updatedAt,
  };
}

function readDomainBreakdown(value: unknown): ExamRecord["domains"] {
  const result: ExamRecord["domains"] = {};
  if (!isRecord(value)) return result;
  for (const [key, raw] of Object.entries(value)) {
    if (!isDomainId(key) || !isRecord(raw)) continue;
    const correct = finiteNumber(raw.correct);
    const total = finiteNumber(raw.total);
    if (correct === null || total === null || correct > total) continue;
    result[key] = { correct, total };
  }
  return result;
}

function readOfficialDomainBreakdown(value: unknown): Partial<Record<OfficialDomainId, { correct: number; total: number }>> {
  const result: Partial<Record<OfficialDomainId, { correct: number; total: number }>> = {};
  if (!isRecord(value)) return result;
  for (const [key, raw] of Object.entries(value)) {
    if (!isOfficialDomainId(key) || !isRecord(raw)) continue;
    const correct = finiteNumber(raw.correct);
    const total = finiteNumber(raw.total);
    if (correct === null || total === null || correct > total) continue;
    result[key] = { correct, total };
  }
  return result;
}

function readExam(value: unknown): ExamRecord | null {
  if (!isRecord(value)) return null;
  const correct = finiteNumber(value.correct);
  const total = finiteNumber(value.total, 1);
  if (
    typeof value.id !== "string" ||
    !safeKey.test(value.id) ||
    typeof value.at !== "string" ||
    correct === null ||
    total === null ||
    correct > total ||
    typeof value.timed !== "boolean"
  ) {
    return null;
  }
  const mode = value.mode === "timed" || value.mode === "full-mock" ? value.mode : undefined;
  const durationMinutes = finiteNumber(value.durationMinutes, 1, 600) ?? undefined;
  const scaledScore = finiteNumber(value.scaledScore, 100, 1000) ?? undefined;
  return {
    id: value.id,
    at: value.at,
    correct,
    total,
    timed: value.timed,
    mode,
    durationMinutes,
    scaledScore,
    domains: readDomainBreakdown(value.domains),
    officialDomains: readOfficialDomainBreakdown(value.officialDomains),
  };
}

function normalizeProgress(input: unknown): Persisted | null {
  const envelope = isRecord(input) && "progress" in input ? input.progress : input;
  if (!isRecord(envelope) || envelope.version !== 1) return null;
  const flash = cleanMap<FlashStatus>(envelope.flash, (value) =>
    value === "new" || value === "review" || value === "mastered" ? value : null,
  );
  const bookmarks = Array.isArray(envelope.bookmarks)
    ? [...new Set(envelope.bookmarks.filter((value): value is string => typeof value === "string" && safeKey.test(value)))].slice(0, 5000)
    : [];
  const traps = cleanMap<string>(envelope.traps, (value) =>
    typeof value === "string" && safeKey.test(value) ? value : null,
  );
  return {
    ...emptyProgress(),
    flash,
    mcq: cleanMap(envelope.mcq, readMcqRecord),
    bookmarks,
    sims: cleanMap(envelope.sims, readSimRecord),
    exams: Array.isArray(envelope.exams) ? envelope.exams.map(readExam).filter((value): value is ExamRecord => value !== null).slice(0, 12) : [],
    traps,
    labs: cleanMap(envelope.labs, readLabRecord),
    forensics: cleanMap(envelope.forensics, readLabRecord),
  };
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    return normalizeProgress(JSON.parse(raw)) ?? emptyProgress();
  } catch {
    return emptyProgress();
  }
}

function withWeak(next: Persisted): Persisted {
  const rows = domainScores(next);
  return {
    ...next,
    weakDomains: weakDomainIds(rows),
    domainReadiness: rows.map((row) => ({ id: row.id, readiness: row.readiness })),
  };
}

interface ProgressApi {
  store: Persisted;
  setFlash: (id: string, status: FlashStatus) => void;
  toggleBookmark: (id: string) => void;
  recordMcq: (id: string, correct: boolean) => void;
  recordMcqBatch: (results: { id: string; correct: boolean }[]) => void;
  recordSim: (id: string, score: number, grades: Grade[], meter: number) => void;
  recordExam: (entry: Omit<ExamRecord, "id" | "at">) => void;
  recordLab: (id: string, correct: boolean, layerCorrect: boolean) => void;
  recordForensics: (id: string, correct: boolean) => void;
  recordTrap: (id: string, optionId: string) => void;
  clearTrap: (id: string) => void;
  importProgress: (value: unknown) => boolean;
  reset: () => void;
  resetOpen: boolean;
  openReset: () => void;
  closeReset: () => void;
}

const ProgressContext = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Persisted>(() => load());
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      // Keep the in-memory session usable if browser storage is unavailable or full.
    }
  }, [store]);

  useEffect(() => {
    setStore((current) => withWeak(current));
  }, []);

  function update(mutator: (current: Persisted) => Persisted) {
    setStore((current) => withWeak(mutator(current)));
  }

  function recordAttempt(kind: "labs" | "forensics", id: string, correct: boolean, layerCorrect?: boolean) {
    update((current) => {
      const collection = current[kind];
      const prev = collection[id] ?? { attempts: 0, correct: 0, lastCorrect: false };
      return {
        ...current,
        [kind]: {
          ...collection,
          [id]: {
            attempts: prev.attempts + 1,
            correct: prev.correct + (correct ? 1 : 0),
            lastCorrect: correct,
            ...(layerCorrect === undefined ? {} : { lastLayerCorrect: layerCorrect }),
          },
        },
      };
    });
  }

  const api: ProgressApi = {
    store,
    setFlash: (id, status) => update((current) => ({ ...current, flash: { ...current.flash, [id]: status } })),
    toggleBookmark: (id) =>
      update((current) => ({
        ...current,
        bookmarks: current.bookmarks.includes(id)
          ? current.bookmarks.filter((item) => item !== id)
          : [...current.bookmarks, id],
      })),
    recordMcq: (id, correct) =>
      update((current) => {
        const prev = current.mcq[id] ?? { attempts: 0, correct: 0, lastCorrect: false };
        return {
          ...current,
          mcq: {
            ...current.mcq,
            [id]: {
              attempts: prev.attempts + 1,
              correct: prev.correct + (correct ? 1 : 0),
              lastCorrect: correct,
            },
          },
        };
      }),
    recordMcqBatch: (results) =>
      update((current) => {
        const mcq = { ...current.mcq };
        for (const result of results) {
          const prev = mcq[result.id] ?? { attempts: 0, correct: 0, lastCorrect: false };
          mcq[result.id] = {
            attempts: prev.attempts + 1,
            correct: prev.correct + (result.correct ? 1 : 0),
            lastCorrect: result.correct,
          };
        }
        return { ...current, mcq };
      }),
    recordSim: (id, score, grades, meter) =>
      update((current) => {
        const prev = current.sims[id];
        return {
          ...current,
          sims: {
            ...current.sims,
            [id]: {
              best: prev ? Math.max(prev.best, score) : score,
              last: score,
              attempts: (prev?.attempts ?? 0) + 1,
              grades,
              meter,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      }),
    recordExam: (entry) =>
      update((current) => ({
        ...current,
        exams: [
          { ...entry, id: `exam-${Date.now()}`, at: new Date().toISOString() },
          ...current.exams,
        ].slice(0, 12),
      })),
    recordLab: (id, correct, layerCorrect) => recordAttempt("labs", id, correct, layerCorrect),
    recordForensics: (id, correct) => recordAttempt("forensics", id, correct),
    recordTrap: (id, optionId) => update((current) => ({ ...current, traps: { ...current.traps, [id]: optionId } })),
    clearTrap: (id) =>
      update((current) => {
        const traps = { ...current.traps };
        delete traps[id];
        return { ...current, traps };
      }),
    importProgress: (value) => {
      const imported = normalizeProgress(value);
      if (!imported) return false;
      setStore(withWeak(imported));
      return true;
    },
    reset: () => {
      setStore(withWeak(emptyProgress()));
      setResetOpen(false);
    },
    resetOpen,
    openReset: () => setResetOpen(true),
    closeReset: () => setResetOpen(false),
  };

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressApi {
  const value = useContext(ProgressContext);
  if (!value) throw new Error("useProgress must be used inside ProgressProvider");
  return value;
}
