import { audits } from "../data/audits";
import { domains } from "../data/domains";
import { flashcards } from "../data/flashcards";
import { incidents } from "../data/incidents";
import { mcqs } from "../data/mcqs";
import type { DomainId, FlashStatus } from "../types/content";
import type { Persisted } from "../types/progress";

export interface DomainScore {
  id: DomainId;
  number: number;
  name: string;
  short: string;
  official: string;
  readiness: number;
  cardsMastered: number;
  cardsReview: number;
  cardsTotal: number;
  cardPct: number;
  mcqPct: number;
  mcqAttempts: number;
  simPct: number;
  simCount: number;
  hasSims: boolean;
  attempted: boolean;
}

const scenarios = [...incidents, ...audits];

function cardWeight(status: FlashStatus | undefined): number {
  if (status === "mastered") return 1;
  if (status === "review") return 0.4;
  return 0;
}

export function domainScores(store: Persisted): DomainScore[] {
  return domains.map((domain) => {
    const cards = flashcards.filter((card) => card.domainId === domain.id);
    const cardPct = cards.length
      ? (cards.reduce((sum, card) => sum + cardWeight(store.flash[card.id]), 0) / cards.length) * 100
      : 0;
    const questions = mcqs.filter((question) => question.domainId === domain.id);
    let mcqAttempts = 0;
    let mcqCorrect = 0;
    for (const question of questions) {
      const row = store.mcq[question.id];
      if (!row) continue;
      mcqAttempts += row.attempts;
      mcqCorrect += row.correct;
    }
    const sims = scenarios.filter((scenario) => scenario.domainId === domain.id);
    const simPct = sims.length
      ? sims.reduce((sum, scenario) => sum + (store.sims[scenario.id]?.best ?? 0), 0) / sims.length
      : 0;
    const parts = [cardPct, mcqAttempts ? (mcqCorrect / mcqAttempts) * 100 : 0];
    if (sims.length) parts.push(simPct);
    const readiness = parts.reduce((sum, part) => sum + part, 0) / parts.length;
    const attempted =
      cards.some((card) => store.flash[card.id] && store.flash[card.id] !== "new") ||
      mcqAttempts > 0 ||
      sims.some((scenario) => (store.sims[scenario.id]?.attempts ?? 0) > 0);

    return {
      id: domain.id,
      number: domain.number,
      name: domain.name,
      short: domain.short,
      official: domain.official,
      readiness: Math.round(readiness),
      cardsMastered: cards.filter((card) => store.flash[card.id] === "mastered").length,
      cardsReview: cards.filter((card) => store.flash[card.id] === "review").length,
      cardsTotal: cards.length,
      cardPct: Math.round(cardPct),
      mcqPct: Math.round(mcqAttempts ? (mcqCorrect / mcqAttempts) * 100 : 0),
      mcqAttempts,
      simPct: Math.round(simPct),
      simCount: sims.length,
      hasSims: sims.length > 0,
      attempted,
    };
  });
}

export function overallReadiness(rows: DomainScore[]): number {
  if (!rows.length) return 0;
  return Math.round(rows.reduce((sum, row) => sum + row.readiness, 0) / rows.length);
}

export function weakestId(rows: DomainScore[]): DomainId {
  const ranked = [...rows].sort((left, right) => left.readiness - right.readiness || left.number - right.number);
  return ranked[0]?.id ?? "threat-detection";
}

export function weakDomainIds(rows: DomainScore[]): DomainId[] {
  const started = rows.filter((row) => row.attempted && row.readiness < 70);
  if (started.length) {
    return started
      .sort((left, right) => left.readiness - right.readiness || left.number - right.number)
      .map((row) => row.id);
  }
  return [weakestId(rows)];
}
