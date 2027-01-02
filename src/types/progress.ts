import type { DomainId, FlashStatus, Grade, OfficialDomainId } from "./content";

export interface McqRecord {
  attempts: number;
  correct: number;
  lastCorrect: boolean;
}

export interface SimRecord {
  best: number;
  last: number;
  attempts: number;
  grades: Grade[];
  meter: number;
  updatedAt: string;
}

export interface ExamRecord {
  id: string;
  at: string;
  correct: number;
  total: number;
  timed: boolean;
  mode?: "timed" | "full-mock";
  durationMinutes?: number;
  scaledScore?: number;
  domains: Partial<Record<DomainId, { correct: number; total: number }>>;
  officialDomains?: Partial<Record<OfficialDomainId, { correct: number; total: number }>>;
}

export interface LabRecord {
  attempts: number;
  correct: number;
  lastCorrect: boolean;
  /** Policy labs only. Absent on records saved before layer attribution existed. */
  lastLayerCorrect?: boolean;
}

export interface Persisted {
  version: 1;
  flash: Partial<Record<string, FlashStatus>>;
  mcq: Partial<Record<string, McqRecord>>;
  bookmarks: string[];
  sims: Partial<Record<string, SimRecord>>;
  exams: ExamRecord[];
  traps: Partial<Record<string, string>>;
  labs: Partial<Record<string, LabRecord>>;
  forensics: Partial<Record<string, LabRecord>>;
  weakDomains: DomainId[];
  domainReadiness: { id: DomainId; readiness: number }[];
}
