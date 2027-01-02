export type DomainId =
  | "threat-detection"
  | "logging-monitoring"
  | "infrastructure"
  | "iam"
  | "data-protection"
  | "governance";

export type OfficialDomainId =
  | "detection"
  | "incident-response"
  | "infrastructure-security"
  | "identity-access-management"
  | "data-protection"
  | "security-foundations-governance";

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM";
export type Grade = "OPTIMAL" | "PARTIAL" | "RISKY";
export type FlashStatus = "new" | "review" | "mastered";
export type Outcome = "explicit-allow" | "implicit-deny" | "explicit-deny";

export interface Domain {
  id: DomainId;
  number: number;
  name: string;
  short: string;
  official: string;
}

export interface Choice {
  id: string;
  text: string;
  grade: Grade;
  scoreDelta: number;
  meterDelta: number;
  reasoning: string;
}

export interface SimStage {
  name: string;
  prompt: string;
  choices: Choice[];
}

export interface EvidenceTab {
  id: string;
  label: string;
  content: string;
}

export interface Scenario {
  id: string;
  title: string;
  severity: Severity;
  domainId: DomainId;
  services: string[];
  summary: string;
  initialMeter: number;
  tabs: EvidenceTab[];
  stages: SimStage[];
  takeaways: string[];
}

export interface Flashcard {
  id: string;
  domainId: DomainId;
  service: string;
  prompt: string;
  answerTitle: string;
  bullets: string[];
}

export interface McqOption {
  id: string;
  text: string;
  rationale: string;
}

export interface Mcq {
  id: string;
  domainId: DomainId;
  officialDomainId: OfficialDomainId;
  services: string[];
  prompt: string;
  select: 1 | 2 | 3;
  options: McqOption[];
  correct: string[];
}

export interface PolicyRequest {
  principal: string;
  action: string;
  resource: string;
  context: string;
}

export type PolicyLayer =
  | "Organizations SCP"
  | "Permissions Boundary"
  | "IAM Identity Policy"
  | "STS Session Policy"
  | "Resource-Based Policy"
  | "Direct Role-Session ARN Grant"
  | "VPC Endpoint Policy"
  | "KMS Key Policy"
  | "IAM Trust Policy";

export interface PolicyLab {
  id: string;
  title: string;
  policyType: string;
  domainId: DomainId;
  brief: string;
  policy: string;
  request: PolicyRequest;
  mode: "outcome" | "line";
  correctOutcome?: Outcome;
  correctLineIncludes?: string;
  /** The single layer that determined or flipped the final verdict. */
  decisiveLayer: PolicyLayer;
  /** Replaces the default layer question when a lab needs a more precise one. */
  layerPrompt?: string;
  layerRationale?: string;
  steps: string[];
}

export type LogSource =
  | "VPC Flow Logs"
  | "CloudTrail"
  | "GuardDuty"
  | "S3 Server Access"
  | "ALB Access"
  | "AWS WAF";

export interface ForensicsOption {
  id: string;
  text: string;
  correct: boolean;
  rationale: string;
}

export interface LogFieldBreakdown {
  field: string;
  value: string;
  meaning: string;
}

export interface LogForensicsDrill {
  id: string;
  title: string;
  source: LogSource;
  domainId: DomainId;
  services: string[];
  difficulty: "INTERMEDIATE" | "ADVANCED";
  prompt: string;
  log: string;
  options: ForensicsOption[];
  breakdown: LogFieldBreakdown[];
  rootCause: string;
  remediation: string;
  examTip: string;
}

export interface TrapColumn {
  name: string;
  points: string[];
}

export interface TrapOption {
  id: string;
  text: string;
  correct: boolean;
  why: string;
}

export interface ExamTrap {
  id: string;
  title: string;
  columns: TrapColumn[];
  rule: string;
  scenario: string;
  options: TrapOption[];
}
