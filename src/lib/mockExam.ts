import { officialExamDomains } from "../data/domains";
import type { Mcq } from "../types/content";
import { clamp, shuffle } from "./format";

export const MOCK_QUESTION_LIMIT = 65;
export const MOCK_PASS_MARK = 750;
export const MOCK_DOMAIN_TARGET_PERCENT = ((MOCK_PASS_MARK - 100) / 900) * 100;

export function estimatedScaledScore(correct: number, total: number): number {
  if (total <= 0) return 100;
  return Math.round(clamp(100 + (correct / total) * 900, 100, 1000));
}

export function buildWeightedMock(bank: Mcq[], limit = MOCK_QUESTION_LIMIT): Mcq[] {
  const unique = [...new Map(bank.map((question) => [question.id, question])).values()];
  if (unique.length <= limit) return shuffle(unique);

  const fractional = officialExamDomains.map((domain) => {
    const exact = (limit * domain.weight) / 100;
    return { ...domain, quota: Math.floor(exact), remainder: exact - Math.floor(exact) };
  });
  let assigned = fractional.reduce((sum, domain) => sum + domain.quota, 0);
  for (const domain of [...fractional].sort((left, right) => right.remainder - left.remainder || left.number - right.number)) {
    if (assigned >= limit) break;
    domain.quota += 1;
    assigned += 1;
  }

  const selected: Mcq[] = [];
  const selectedIds = new Set<string>();
  for (const domain of fractional) {
    const candidates = shuffle(unique.filter((question) => question.officialDomainId === domain.id));
    for (const question of candidates.slice(0, domain.quota)) {
      selected.push(question);
      selectedIds.add(question.id);
    }
  }

  if (selected.length < limit) {
    const unused = shuffle(unique.filter((question) => !selectedIds.has(question.id)));
    selected.push(...unused.slice(0, limit - selected.length));
  }
  return shuffle(selected.slice(0, limit));
}
