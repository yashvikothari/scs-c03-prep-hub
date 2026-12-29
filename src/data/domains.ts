import type { Domain, DomainId, OfficialDomainId } from "../types/content";

export const domains: Domain[] = [
  {
    id: "threat-detection",
    number: 1,
    name: "Threat Detection & Incident Response",
    short: "Detection & IR",
    official: "Detection + Incident Response",
  },
  {
    id: "logging-monitoring",
    number: 2,
    name: "Security Logging & Monitoring",
    short: "Logging",
    official: "Detection evidence plane",
  },
  {
    id: "infrastructure",
    number: 3,
    name: "Infrastructure Security",
    short: "Infrastructure",
    official: "Infrastructure Security",
  },
  {
    id: "iam",
    number: 4,
    name: "Identity & Access Management",
    short: "IAM",
    official: "Identity and Access Management",
  },
  {
    id: "data-protection",
    number: 5,
    name: "Data Protection",
    short: "Data Protection",
    official: "Data Protection",
  },
  {
    id: "governance",
    number: 6,
    name: "Management & Security Governance",
    short: "Governance",
    official: "Security Foundations & Governance",
  },
];

export const officialExamDomains: { id: OfficialDomainId; number: number; name: string; weight: number }[] = [
  { id: "detection", number: 1, name: "Detection", weight: 16 },
  { id: "incident-response", number: 2, name: "Incident Response", weight: 14 },
  { id: "infrastructure-security", number: 3, name: "Infrastructure Security", weight: 18 },
  { id: "identity-access-management", number: 4, name: "Identity and Access Management", weight: 20 },
  { id: "data-protection", number: 5, name: "Data Protection", weight: 18 },
  { id: "security-foundations-governance", number: 6, name: "Security Foundations and Governance", weight: 14 },
];

export function isOfficialDomainId(value: string | null): value is OfficialDomainId {
  return !!value && officialExamDomains.some((domain) => domain.id === value);
}

export function domainById(id: DomainId): Domain {
  const found = domains.find((domain) => domain.id === id);
  if (!found) throw new Error(`Unknown domain ${id}`);
  return found;
}

export function isDomainId(value: string | null): value is DomainId {
  return !!value && domains.some((domain) => domain.id === value);
}
