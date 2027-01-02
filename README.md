# AWS SCS-C03 Prep Hub

A static, browser-only preparation platform for **AWS Certified Security - Specialty (SCS-C03)**. The app combines incident-response simulations, architecture audits, scenario flashcards, exam questions, IAM policy evaluation, exam-trap comparisons, and raw-log forensics in one responsive interface.

The application has no backend. Progress is stored in `localStorage`, and a JSON export/import flow provides a portable backup.

https://www.youtube.com/watch?v=JbRjqdSX7UE

## Feature set

### Readiness dashboard

- Overall readiness score and per-track breakdown
- Flashcard mastery, MCQ accuracy, and simulator performance
- Persisted weak-domain list
- Quick launch for the weakest domain, review queue, random SOC incident, and random audit
- Audit-only domains automatically open the audit track instead of an empty incident list

The UI uses six study tracks for filtering and readiness:

1. Threat Detection & Incident Response
2. Security Logging & Monitoring
3. Infrastructure Security
4. Identity & Access Management
5. Data Protection
6. Management & Security Governance

The full mock reports against the official SCS-C03 blueprint weights: Detection 16%, Incident Response 14%, Infrastructure Security 18%, Identity and Access Management 20%, Data Protection 18%, and Security Foundations and Governance 14%.

### Dual-track simulator

The simulator contains **20 complete four-stage scenarios**:

- **10 SOC incidents** using Detect → Investigate → Contain → Recover
- **10 architecture and audit reviews** using Audit → Diagnose Gap → Select Fix → Verify

Each scenario includes:

- Synthetic CloudTrail, IAM, KMS, infrastructure, IaC, topology, and compliance evidence
- AWS service and domain tags
- Elapsed timer, score, and risk/compliance gauge
- OPTIMAL, PARTIAL, and RISKY decisions at every stage
- Immediate score and gauge deltas with AWS-specific reasoning
- Stage-by-stage debrief and exam takeaways

The expanded scenario bank covers EKS IRSA compromise, CloudTrail and GuardDuty evasion, S3 ransomware, edge attacks, snapshot exfiltration, federated-session theft, IAM Identity Center ABAC, multi-Region KMS design, private CA and mTLS, Security Lake pipelines, Macie data discovery, and Inspector/Systems Manager/Config governance.

### MCQ and exam simulator

- **98 exam-level questions**, including Choose TWO and Choose THREE items
- Study mode with rationale for the correct answer and every distractor
- Configurable timed sets with navigation and Flag for Review
- Dedicated **Full SCS-C03 Mock Exam** mode
  - Uses up to 65 unique questions
  - Uses all available unique questions when the bank contains fewer than 65
  - Applies official domain weights when sampling a bank larger than 65
  - Standard 170-minute timer
  - Extended 200-minute timer (+30 minutes ESL)
- End report with:
  - Raw score
  - Estimated 100–1000 scaled score and 750 pass mark
  - Domain pass-pace / needs-work status
  - All, Incorrect, and Flagged review filters
  - Full explanations for every answer

The scaled score is an estimate: `100 + (raw accuracy × 900)`. AWS uses equating and unscored items, so the app cannot predict an official result.

### Scenario flashcards

- **90 cards**, 15 per study track
- Mastered, Review, and New queues
- Domain, AWS service, and bookmark filters
- Mastery ring and session progress
- Space to flip, arrow keys to navigate, `M` to master, and `R` to review again

### Security analysis lab

The lab has three tabs:

- **26 JSON policy labs** for IAM policies, SCPs, boundaries, KMS key policies, resource-based policies, role trust policies, STS session policies, and VPC endpoint policies
  - Policy-layer attribution mode: pick the final decision (or broken line) and the policy layer that decided it, with feedback on both
- **18 exam-trap comparisons** for high-confusion service and policy pairs
- **10 log-forensics drills** covering:
  - VPC Flow Logs
  - CloudTrail events
  - GuardDuty findings
  - S3 server access logs
  - ALB access logs
  - AWS WAF logs

Forensics feedback explains individual fields, the exact root cause, and the next remediation API or CLI action.

### Progress protection

The header provides:

- **Export Progress** to a formatted `.json` file
- **Import Progress** with schema validation and confirmation before replacement
- **Reset Progress** with confirmation
- Dark/light theme toggle

Stored progress includes readiness snapshots, simulator scores, flashcard status, MCQ history, exam reports, bookmarks, weak domains, policy labs, exam traps, and forensics attempts. Importing progress does not change the selected theme.

## Tech stack

- React 18
- Vite 5
- TypeScript with strict checking
- Tailwind CSS
- Lucide React
- React Router
- Browser `localStorage`

## Project layout

```text
src/
  components/       Shared layout, UI primitives, forensics UI
  data/             All exam content, separate from rendering
    incidents.ts    10 SOC scenarios
    audits.ts       10 audit scenarios
    flashcards.ts   90 scenario cards
    mcqs.ts         98 exam questions
    policyLabs.ts   26 policy evaluation labs
    policyLabs.matrix.json  Expected answer and decisive layer per lab
    examTraps.ts    18 comparison drills
    logForensics.ts 10 raw-log drills
  lib/              Formatting, readiness, mock-exam weighting
  pages/            Route-level modules
  state/            Theme and validated progress persistence
  types/            Strict content and progress interfaces
```

## Run locally

Requirements: Node.js 18 or later and npm.

```bash
npm install
npm run dev
```

Vite prints the local URL, normally `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

`npm run build` runs `verify:all` and strict TypeScript checking before creating `dist/`.

To run only the data checks:

```bash
npm run verify:all
```

It validates every file in `src/data/` and fails on:

- duplicate IDs within or across collections
- missing or empty required fields, and answer keys that do not match their options
- domain IDs that are not in `src/types/content.ts`, or too few questions in a domain for the weighted mock exam
- real-looking AWS keys, private keys, or public IP addresses outside the documentation ranges
- policy labs that do not match `src/data/policyLabs.matrix.json` (also available alone as `npm run verify:policy-labs`)

## Deploy

### Netlify

The root `netlify.toml` runs `npm run build`, publishes `dist`, and rewrites every route to `/index.html` with status 200.

Connect the repository in Netlify or use the Netlify CLI. No environment variables or backend services are required.

### Vercel

The root `vercel.json` rewrites all paths to `/index.html`, so nested routes such as `/simulator/incident/INC-4639` survive a browser refresh.

Import the repository in Vercel with the Vite preset. Build command: `npm run build`; output directory: `dist`.

## Contributing

All study content is decoupled from the UI inside `src/data/` (`incidents.ts`, `audits.ts`, `mcqs.ts`, `flashcards.ts`, `policyLabs.ts`, `logForensics.ts`, and `examTraps.ts`), so you can contribute without touching React components.

**Contribution rules:**
1. Keep content PRs scoped strictly to `src/data/` unless fixing a confirmed UI bug.
2. Use synthetic data only (fake AWS account IDs like `111122223333`, RFC 5737 test IPs, or RFC 1918 VPC CIDRs). Never submit real credentials or real AWS exam dumps.
3. Verify `npm run verify:all` and `npm run build` pass with zero errors before opening a PR.
4. **Review cadence:** I am actively preparing for the SCS-C03 exam, so PRs, edge-case fixes, and feature requests are reviewed in weekend batches.

## Disclaimer

All AWS account IDs, IP addresses, logs, and resource policies in this repository are synthetic data created for certification study. This project is not affiliated with or endorsed by Amazon Web Services (AWS).


## Content extension

All learning content lives in `src/data/` and implements interfaces from `src/types/content.ts`. Add new content records to the relevant data file; page components do not contain question or scenario text.

When you add or change a policy lab, set its `decisiveLayer` and update the matching row in `src/data/policyLabs.matrix.json`. Run `npm run verify:all` after any content change.

For a simulator scenario, keep four inspector tabs, four decision stages, one OPTIMAL/PARTIAL/RISKY choice set per stage, and detailed takeaways. Use fictitious account IDs and credentials. Public IP examples should use RFC 5737 ranges; private VPC topology can use RFC 1918 addresses.

## AWS references

The training behavior and terminology are aligned with AWS documentation:

- [SCS-C03 exam guide and official domain weights](https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html)
- [IAM roles for service accounts (IRSA)](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)
- [Revoking IAM role sessions](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html)
- [Sharing Amazon RDS manual snapshots](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ShareSnapshot.html)
- [Restricting CloudFront access to an Application Load Balancer](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/restrict-access-to-load-balancer.html)
- [Creating a Security Lake subscriber with query access](https://docs.aws.amazon.com/security-lake/latest/userguide/create-query-subscriber-procedures.html)
- [Managing Macie with AWS Organizations](https://docs.aws.amazon.com/macie/latest/user/accounts-mgmt-ao.html)

All app scenarios, accounts, identities, credentials, hostnames, and events are synthetic. This project is not affiliated with Amazon Web Services and does not contain exam dumps or official exam questions.
