import type { Flashcard } from "../types/content";

export const flashcards: Flashcard[] = [
  {
    id: "FC-01",
    domainId: "threat-detection",
    service: "GuardDuty",
    prompt:
      "GuardDuty raises UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS on i-0ab9988776655. The instance is still serving traffic. What is the first containment pair, and what do you not do first?",
    answerTitle: "Deny the role, isolate the instance, keep the disk",
    bullets: [
      "The finding means the instance role's temporary credentials were used from outside AWS, not that an IAM user typed a password.",
      "Put an explicit deny on the instance role so the stolen credentials fail now. Do not wait for the IMDS lease to expire.",
      "Move the instance to a forensic security group and snapshot the volume. Do not terminate it as the first action.",
      "Then force IMDSv2 (HttpTokens required) so the SSRF path cannot read the next set of credentials.",
    ],
  },
  {
    id: "FC-02",
    domainId: "threat-detection",
    service: "EventBridge",
    prompt:
      "A high-severity GuardDuty finding must page the on-call channel and isolate the instance within a minute. Which control plane does that, and why is a daily Security Hub export not enough?",
    answerTitle: "EventBridge on the GuardDuty finding event",
    bullets: [
      "GuardDuty emits findings to EventBridge. A rule on the finding type and severity can invoke Lambda, Systems Manager, or a ticket API.",
      "Security Hub is an aggregator and a standards view. It is not the lowest-latency trigger for containment.",
      "The automation should be idempotent and scoped: quarantine the security group, do not delete the account.",
      "Log the action it took back to the incident channel so a bad match can be reversed.",
    ],
  },
  {
    id: "FC-03",
    domainId: "threat-detection",
    service: "Detective",
    prompt:
      "During a confirmed IAM incident you have the CloudTrail event and a GuardDuty finding. When do you open Detective instead of only querying the trail?",
    answerTitle: "Use Detective to pivot across related principals and resources",
    bullets: [
      "CloudTrail is the evidence. Detective builds a graph of behavior from CloudTrail, VPC Flow Logs, and GuardDuty so you can see what else that principal touched.",
      "Detective does not replace the trail and it does not block the API call.",
      "Start it in the delegated admin account before the incident if you want history. Enabling it after the fact does not reconstruct a graph from years of uncollected data.",
      "Export the finding timeline into the incident record. Do not treat the graph as a configuration backup.",
    ],
  },
  {
    id: "FC-04",
    domainId: "threat-detection",
    service: "IAM",
    prompt:
      "Root signed in from 203.0.113.50 without MFA and created an access key. What is the response order?",
    answerTitle: "Contain root, preserve the trail, then find what the key did",
    bullets: [
      "Disable the new access key, rotate the root password, and turn on an MFA device you control.",
      "Do not delete the CloudTrail trail to 'hide root from the attacker'. You need the events.",
      "Follow that access key: new users, new roles, new trails, and billing changes.",
      "Root should not be an app identity. Move the workload and keep a break-glass procedure that is alarmed on every use.",
    ],
  },
  {
    id: "FC-05",
    domainId: "threat-detection",
    service: "GuardDuty",
    prompt:
      "An analyst wants to auto-remediate every GuardDuty finding by deleting the named resource. Why is that the wrong playbook?",
    answerTitle: "Triage by finding type. Contain, do not destroy evidence.",
    bullets: [
      "Exfiltration and credential findings need isolation and revocation, plus a snapshot.",
      "Recon findings such as port scans against a public IP are often noise or a scanner, not a reason to delete the instance.",
      "A deletion runbook helps the attacker by removing disks and local logs.",
      "Automate the reversible steps (security group, credential deny) and keep a human on destructive steps.",
    ],
  },
  {
    id: "FC-06",
    domainId: "logging-monitoring",
    service: "CloudTrail",
    prompt:
      "A member account admin can call cloudtrail:StopLogging on the account trail and s3:DeleteObject on the log bucket. Design the logging plane they cannot switch off.",
    answerTitle: "Organization trail, log-archive account, Object Lock, SCP",
    bullets: [
      "Create an organization trail. Member accounts cannot delete it the way they delete a trail they own.",
      "Deliver logs to a bucket in a separate log-archive account. Enable Object Lock compliance retention and versioning.",
      "Turn on log file validation and encrypt with a KMS key the member does not administer.",
      "Add an SCP deny for StopLogging, DeleteTrail, and UpdateTrail so an account-local trail cannot be silenced either.",
    ],
  },
  {
    id: "FC-07",
    domainId: "logging-monitoring",
    service: "CloudTrail",
    prompt:
      "You must prove which role read s3://confidential-exports/payroll/2026-03.csv. Management events are already on. What is still missing?",
    answerTitle: "S3 data events for that bucket",
    bullets: [
      "Management events record control-plane calls such as PutBucketPolicy and StopLogging. They do not record GetObject.",
      "Enable CloudTrail data events for the bucket, or an organization trail with an advanced event selector.",
      "S3 server access logs are a second source and are not an API audit. They do not replace CloudTrail identity detail.",
      "Macie can tell you the object is sensitive. It does not tell you who downloaded it.",
    ],
  },
  {
    id: "FC-08",
    domainId: "logging-monitoring",
    service: "CloudTrail",
    prompt:
      "A reviewer asks how you would notice a quietly edited CloudTrail log file in the log bucket. Which feature answers that, and which feature does not?",
    answerTitle: "Log file validation, not SSE-KMS",
    bullets: [
      "Log file validation writes digest files. You validate with the CloudTrail validate-logs process.",
      "SSE-KMS protects confidentiality and controls who can decrypt the log. It does not prove the object was not overwritten by a principal who was allowed to write.",
      "Object Lock compliance mode is what stops deletion during the retention window.",
      "Use all three. They solve different problems: integrity, confidentiality, retention.",
    ],
  },
  {
    id: "FC-09",
    domainId: "logging-monitoring",
    service: "Config",
    prompt:
      "Security asks two questions: who called PutBucketPolicy, and what did the bucket policy look like yesterday? Which service answers which question?",
    answerTitle: "CloudTrail for who, Config for what it became",
    bullets: [
      "CloudTrail records the identity, source IP, and request parameters of PutBucketPolicy.",
      "AWS Config records the configuration item over time and can evaluate it with a rule.",
      "Config is not an API audit log. CloudTrail is not a configuration timeline.",
      "Security Hub can surface the Config rule failure. It is not the system of record for either answer.",
    ],
  },
  {
    id: "FC-10",
    domainId: "logging-monitoring",
    service: "EventBridge",
    prompt:
      "You need a page when anyone calls cloudtrail:StopLogging or signs in as root. The org trail already lands in CloudWatch Logs. What is the minimal alarm path?",
    answerTitle: "Metric filter or EventBridge rule on those event names",
    bullets: [
      "A CloudWatch metric filter on the log group can count StopLogging and ConsoleLogin for user root, then alarm.",
      "EventBridge can match the CloudTrail event directly and invoke notifications without waiting for a log subscription.",
      "A weekly Athena query is a hunt, not a page.",
      "GuardDuty's Stealth:IAMUser/CloudTrailLoggingDisabled is useful and is not a substitute for your own rule on the API you care about.",
    ],
  },
  {
    id: "FC-11",
    domainId: "infrastructure",
    service: "EC2",
    prompt:
      "A public app fetches arbitrary URLs. The instance profile has a useful role and metadata options are HttpTokens optional, hop limit 2. What do you change, in order?",
    answerTitle: "IMDSv2 required, hop limit 1, then shrink the role",
    bullets: [
      "Set HttpTokens to required so a simple SSRF cannot read role credentials.",
      "Set the response hop limit to 1 unless a sidecar on another network hop must reach IMDS.",
      "An SCP condition on ec2:MetadataHttpTokens stops new RunInstances calls from turning v1 back on.",
      "Also allow-list the URLs the app can fetch. IMDSv2 does not fix an open proxy.",
    ],
  },
  {
    id: "FC-12",
    domainId: "infrastructure",
    service: "VPC",
    prompt:
      "A stateful security group allows inbound 443 from the load balancer. A stateless NACL in front of the subnet allows inbound 443 and nothing else. Client connections time out. Why?",
    answerTitle: "The NACL is dropping the return traffic",
    bullets: [
      "Security groups are stateful. Return traffic is allowed automatically.",
      "NACLs are stateless. Replies to the client's ephemeral ports need an outbound allow. Without it the TCP handshake never completes.",
      "Do not 'fix' this by opening the security group to 0.0.0.0/0.",
      "Prefer security groups for application policy and keep NACLs as coarse, numbered backstops.",
    ],
  },
  {
    id: "FC-13",
    domainId: "infrastructure",
    service: "S3",
    prompt:
      "Instances in a private subnet should read only s3://logs-archive-111122223333, and a stolen role key must not work from a laptop. The route table already has an S3 gateway endpoint. What else?",
    answerTitle: "Endpoint policy plus a bucket condition on aws:sourceVpce",
    bullets: [
      "The gateway endpoint policy should allow only that bucket and the required actions.",
      "S3 prefix-list traffic uses the endpoint. A deny there does not fall back to the NAT gateway.",
      "The bucket policy should deny when aws:sourceVpce is not this endpoint, so the same role fails outside the VPC.",
      "IAM on the role is still required. The endpoint policy does not grant identity permissions by itself.",
    ],
  },
  {
    id: "FC-14",
    domainId: "infrastructure",
    service: "WAF",
    prompt:
      "A team terminated TLS on a Network Load Balancer and tried to associate a WAFv2 web ACL with the NLB ARN. The association failed. Where can that web ACL go?",
    answerTitle: "CloudFront, an Application Load Balancer, API Gateway, or AppSync",
    bullets: [
      "AWS WAF does not associate with an NLB. TLS termination on an NLB is not HTTP inspection.",
      "For an S3 or dynamic site at the edge, associate the web ACL with CloudFront.",
      "For HTTP inside a VPC, put an ALB behind the path and associate WAF with the ALB.",
      "If you need static IPs, you can still place CloudFront or an ALB where WAF actually runs.",
    ],
  },
  {
    id: "FC-15",
    domainId: "infrastructure",
    service: "Network Firewall",
    prompt:
      "Private instances reach any HTTPS host through a NAT gateway. You need a domain allow list and a place for Suricata rules. Which control is the right one, and where does it sit?",
    answerTitle: "AWS Network Firewall in the egress route",
    bullets: [
      "Route the subnet to a Network Firewall endpoint, then to NAT. A firewall that is deployed but not in the route table inspects nothing.",
      "Use it for domain lists and intrusion-prevention rules on non-HTTP-aware flows as well as HTTP.",
      "It does not replace WAF on a public website, and WAF does not see traffic that goes straight out the NAT.",
      "Keep the S3 gateway endpoint for S3 so that path is governed by the endpoint policy, not by a domain guess.",
    ],
  },
  {
    id: "FC-16",
    domainId: "iam",
    service: "IAM",
    prompt:
      "A pipeline user has lambda:* and iam:PassRole on *. It created a function with an AdministratorAccess execution role. What constraint stops that without blocking the known deploy role?",
    answerTitle: "PassRole only that role ARN, with iam:PassedToService",
    bullets: [
      "The caller needs both the service permission and iam:PassRole. The role trust policy is not the limit on who may pass the role.",
      "Set Resource to the deployment role ARN, not *.",
      "Condition iam:PassedToService on lambda.amazonaws.com so the same role cannot be handed to EC2 or Glue.",
      "Do not answer this by attaching AdministratorAccess to the pipeline user.",
    ],
  },
  {
    id: "FC-17",
    domainId: "iam",
    service: "IAM",
    prompt:
      "An IAM user has an identity policy allowing iam:CreateUser and a permissions boundary that allows only s3:*. They call CreateUser. What is the decision, and did the boundary grant anything?",
    answerTitle: "Implicit deny. Boundaries do not grant.",
    bullets: [
      "Effective identity permissions are the intersection of the identity policy and the boundary.",
      "The boundary has no allow for iam:CreateUser, so the identity allow is not enough.",
      "Nothing in the boundary grants S3 access either, unless an identity policy also allows it.",
      "An explicit deny in the boundary wins even when a resource policy allows the same action.",
    ],
  },
  {
    id: "FC-18",
    domainId: "iam",
    service: "Organizations",
    prompt:
      "A member account role has AdministratorAccess. An SCP on the OU denies cloudtrail:StopLogging. The admin calls StopLogging. A teammate says SCPs grant the rest of admin. What is the actual result?",
    answerTitle: "Explicit deny wins. The SCP did not grant AdministratorAccess.",
    bullets: [
      "The identity policy grants admin. The SCP filters it. StopLogging matches an explicit deny and is denied.",
      "SCPs never grant permissions. If this deny were removed, StopLogging would work because the identity policy allows it, not because of the SCP.",
      "SCPs do not apply to the management account. Do not put this trail's only copy of admin there and call it protected.",
      "A permissions boundary in the member account is a different ceiling. You may need both.",
    ],
  },
  {
    id: "FC-19",
    domainId: "iam",
    service: "STS",
    prompt:
      "Account 444455556666 lets a vendor role in 111122223333 assume role/billing-pull. The vendor's account can be tricked into calling AssumeRole with a confused deputy. What condition belongs on the trust policy?",
    answerTitle: "Require sts:ExternalId, and do not rely on the vendor account ID alone",
    bullets: [
      "The trust already names the vendor principal. A confused deputy uses that legitimate principal to act on your behalf.",
      "sts:ExternalId is a unique identifier that the vendor generates for each customer. The trust condition checks it on AssumeRole. It is not a second IAM principal.",
      "AWS does not treat the external ID as a secret. Protection comes from the vendor using a different value for every customer and always sending the right one.",
      "If the caller is your own EC2 role, prefer a network condition such as aws:SourceVpce over an external ID.",
    ],
  },
  {
    id: "FC-20",
    domainId: "iam",
    service: "STS",
    prompt:
      "A role has AdministratorAccess. The application assumes it and passes a session policy that allows only ec2:Describe*. The code then calls ec2:TerminateInstances. What happens?",
    answerTitle: "Implicit deny. A session policy can only reduce access.",
    bullets: [
      "Session policies are an intersection. They do not add permissions the role lacks, and they drop permissions they do not mention.",
      "TerminateInstances is absent from the session policy, so the admin identity allow is not enough.",
      "An explicit deny in the session policy would also win.",
      "This is how you hand a powerful role to a job and still cap that one session.",
    ],
  },
  {
    id: "FC-21",
    domainId: "data-protection",
    service: "KMS",
    prompt:
      "Role app in account 444455556666 has kms:Decrypt in its identity policy. The key in 111122223333 has a key policy that only allows role/SecurityAudit to call kms:DescribeKey. There is no statement enabling IAM. Decrypt fails. Why?",
    answerTitle: "The key policy never allowed the caller",
    bullets: [
      "KMS requires the key policy to permit the access. An identity policy cannot authorize a key the key policy does not delegate.",
      "The usual delegation is a key-policy allow for the account root, after which IAM policies in that account can grant users.",
      "A key policy that lists only one role does not silently include root.",
      "Fix the key policy or create a grant. Do not attach AdministratorAccess and expect a different result.",
    ],
  },
  {
    id: "FC-22",
    domainId: "data-protection",
    service: "KMS",
    prompt:
      "A batch job in another account needs kms:Decrypt on one key for six hours, and you want to turn that off without editing the key policy. Which KMS feature is the fit?",
    answerTitle: "A grant, with a retiring principal",
    bullets: [
      "Grants allow specific operations, can be constrained, and can be retired. They are the right temporary cross-account tool.",
      "A key policy statement is durable and easy to forget. Use it for the app role that decrypts every day.",
      "Retire the grant when the job finishes. Do not give the job kms:PutKeyPolicy so it can edit its own access.",
      "Grants do not bypass an explicit deny in the key policy.",
    ],
  },
  {
    id: "FC-23",
    domainId: "data-protection",
    service: "KMS",
    prompt:
      "A CMK with imported key material shows a ValidTo nine days away. There is no alarm. What fails on that date, and what do you do before then?",
    answerTitle: "KMS deletes the material. Reimport the same bytes or rotate on purpose.",
    bullets: [
      "Expiration deletes the imported material and leaves the key and its metadata. Decrypt fails until you import that material again.",
      "This is not ScheduleKeyDeletion, and it is not automatic rotation of AWS-generated material.",
      "Alarm on the approaching expiration. Keep the material offline, not in the application repo.",
      "On-demand rotation of imported keys means you import the next material yourself. AWS cannot generate the replacement for you and hand it back.",
    ],
  },
  {
    id: "FC-24",
    domainId: "data-protection",
    service: "S3",
    prompt:
      "Objects in account 444455556666 must be encrypted with a customer managed key that lives in 111122223333. Bucket default encryption is AES256. What do you change, and what must the key policy allow?",
    answerTitle: "SSE-KMS with that CMK, and a cross-account key-policy allow",
    bullets: [
      "Set default encryption to aws:kms and the key ARN. AES256 is SSE-S3, a different key AWS owns.",
      "The key policy in 111122223333 must allow the writer GenerateDataKey and the reader Decrypt. IAM in the workload account is also required.",
      "A bucket key cuts KMS request cost and does not change who is allowed to use the CMK.",
      "Existing objects stay on their old encryption until you copy them under the new key.",
    ],
  },
  {
    id: "FC-25",
    domainId: "data-protection",
    service: "KMS",
    prompt:
      "Payments cannot decrypt. CloudTrail shows DisableKey and ScheduleKeyDeletion on a customer managed key of origin AWS_KMS, with seven days left. A teammate creates a new CMK and moves the alias. Why is that the wrong recovery?",
    answerTitle: "Cancel the deletion and enable the original key",
    bullets: [
      "Ciphertext is bound to the original key id. A new CMK does not decrypt it, even if the alias now points at the new key.",
      "Call CancelKeyDeletion, then EnableKey, then restore the key policy.",
      "Root has no automatic access to a KMS key. If the key policy no longer allows any principal you control, contact AWS Support to regain access.",
      "Imported-material deletion is immediate and is a different runbook: reimport the same material. Check origin before you choose.",
    ],
  },
  {
    id: "FC-26",
    domainId: "governance",
    service: "Organizations",
    prompt:
      "GuardDuty is on in the management account and off in every member. Who should run it day to day, and how do new accounts get a detector?",
    answerTitle: "Delegated admin plus organization auto-enable",
    bullets: [
      "From the management account, register a security tooling account as the GuardDuty delegated administrator.",
      "Turn on auto-enable so existing members and new accounts get a detector without a ticket.",
      "Do not operate detections in the management account. SCPs do not apply there, so it is the wrong place for workloads and for daily admin.",
      "Security Hub, Config, and IAM Access Analyzer follow the same delegated-admin pattern.",
    ],
  },
  {
    id: "FC-27",
    domainId: "governance",
    service: "Organizations",
    prompt:
      "Platform admins in member accounts have AdministratorAccess and keep disabling GuardDuty and CloudTrail after each review. What control stops them without taking their admin policy away?",
    answerTitle: "An SCP deny on the disable APIs",
    bullets: [
      "Attach an SCP that denies DeleteDetector, StopLogging, DeleteTrail, DisableSecurityHub, and the Config recorder stop APIs.",
      "The identity policy can still say AdministratorAccess. The explicit deny in the SCP wins in member accounts.",
      "The SCP does not grant anything else, and it does not protect the management account.",
      "Pair it with auto-enable so an account that somehow has no detector is enrolled again.",
    ],
  },
  {
    id: "FC-28",
    domainId: "governance",
    service: "Security Hub",
    prompt:
      "Each account has a few Config rules and a local Security Hub. Auditors want one queue and one place to see failed controls. What is the architecture?",
    answerTitle: "Delegated admin, organization-wide policy, and an aggregator",
    bullets: [
      "Register a Security Hub delegated admin and aggregate findings from the members. Use Security Hub CSPM declarative policies to set standards and controls; central configuration is now the legacy method.",
      "Use organization Config rules or conformance packs plus a configuration aggregator so you are not logging into every account.",
      "Security Hub standards are not a replacement for CloudTrail. They tell you a control failed, and CloudTrail tells you who changed it.",
      "Cross-region aggregation is a setting, not an assumption.",
    ],
  },
  {
    id: "FC-29",
    domainId: "governance",
    service: "IAM",
    prompt:
      "The company wants a break-glass role for when the IdP is down. Someone suggests sharing the root password in a team vault. What do you issue instead?",
    answerTitle: "A named role, hardware MFA, short sessions, and an alarm",
    bullets: [
      "Create a dedicated role with the permissions required to repair identity, not a standing AdministratorAccess used daily.",
      "Require MFA. Prefer two people or a hardware device stored offline. Alert on every AssumeRole of that role.",
      "Root stays locked down with its own MFA and no access keys. Root is not the break-glass application identity.",
      "Test the path on a schedule. A break-glass role nobody can assume is not a control.",
    ],
  },
  {
    id: "FC-30",
    domainId: "governance",
    service: "Config",
    prompt:
      "You need every account in the org to refuse public S3 buckets, and you need a single view of which accounts drifted. Which pairing does that?",
    answerTitle: "An org Config rule or conformance pack, plus an aggregator",
    bullets: [
      "AWS Config records the bucket configuration. A rule such as the public-read checks, or a conformance pack, marks drift.",
      "An organization rule deploys the check to members. An aggregator reads the results back.",
      "CloudTrail will show who changed the bucket later. It does not continuously evaluate the current policy.",
      "S3 Block Public Access at the account level is the preventive control. Config is how you prove it stayed on.",
    ],
  },
  {
    id: "FC-31",
    domainId: "threat-detection",
    service: "EC2 Forensics",
    prompt:
      "GuardDuty reports command-and-control traffic from i-031031031031 at 10.20.4.17. The responder can terminate, stop, snapshot, or attach a quarantine security group. Which evidence-preserving order should the runbook use?",
    answerTitle: "Record, isolate, capture volatile state, then snapshot",
    bullets: [
      "Export the finding and record the instance ID, ENI IDs, role ARN, private IP, timestamps, and current volume mappings before changing the resource.",
      "Remove the workload security groups and attach a prebuilt forensic security group with only the approved responder path; use a NACL if tracked connections must be cut immediately.",
      "Capture memory and process or network state before stop or reboot because RAM, instance-store data, and live connections are volatile; document every collection command.",
      "Create EBS snapshots after volatile capture and preserve CloudTrail, VPC Flow Logs, and DNS logs. Do not terminate the instance or detach evidence as the first action.",
    ],
  },
  {
    id: "FC-32",
    domainId: "threat-detection",
    service: "GuardDuty / Inspector",
    prompt:
      "Amazon Inspector reports CVE-2025-43101 in nginx on i-032032032032, while GuardDuty reports CryptoCurrency:EC2/BitcoinTool.B for the same host. Which service answers each question, and which one installs the fix?",
    answerTitle: "Inspector finds exposure; GuardDuty finds behavior; patch separately",
    bullets: [
      "Inspector maps package inventory and network reachability to vulnerability findings; use the package name, installedVersion, fixedInVersion, and CVSS details to prioritize remediation.",
      "GuardDuty analyzes threat signals and runtime or network behavior; the cryptocurrency finding is evidence of observed activity, not proof that a specific CVE caused it.",
      "GuardDuty does not patch, and Inspector does not install the fixed package. Use Systems Manager Patch Manager, an image pipeline, or the workload's deployment process.",
      "Contain the active compromise before patching it, then rebuild from a trusted image when integrity is uncertain. Send both findings to Security Hub only for central triage.",
    ],
  },
  {
    id: "FC-33",
    domainId: "threat-detection",
    service: "Macie",
    prompt:
      "Macie classifies s3://research-111122223333/intake/patient-033.csv as containing health identifiers, and the bucket policy also permits an external account. The owner asks Macie to stop downloads. What should happen?",
    answerTitle: "Use Macie to find the data; use S3 controls to block access",
    bullets: [
      "Macie sensitive-data findings identify the object, data identifiers, occurrence counts, and sampling results; preserve the finding as the classification record.",
      "Macie does not block GetObject. Remove the unintended bucket-policy principal, enable S3 Block Public Access where applicable, and restrict the KMS key if the object uses SSE-KMS.",
      "Use an IAM Access Analyzer external-access finding to validate the resource policy exposure; classification and authorization are different checks.",
      "Move or tag the object only through an approved workflow. A Macie classification job can sample data and is not a substitute for preventive bucket or access-point policy.",
    ],
  },
  {
    id: "FC-34",
    domainId: "threat-detection",
    service: "Detective",
    prompt:
      "Three GuardDuty findings reference role/BatchReader, i-034034034034, and 198.51.100.34 within 20 minutes. An analyst needs one correlated investigation view without treating correlation as containment. What should they open?",
    answerTitle: "Pivot through a Detective finding group, then verify raw evidence",
    bullets: [
      "Detective finding groups connect related findings and entities such as roles, instances, IP addresses, and API activity so the analyst can inspect a common timeline.",
      "Use the behavior graph to pivot from BatchReader to its role sessions, resources, and unusual volume, then verify decisive events in CloudTrail and network logs.",
      "A Detective graph neither revokes credentials nor changes a security group. Trigger containment through the incident runbook after confirming the scope.",
      "Keep the original finding IDs and CloudTrail eventIDs in the case record; a graph relationship is investigative context, not an immutable evidence artifact.",
    ],
  },
  {
    id: "FC-35",
    domainId: "threat-detection",
    service: "GuardDuty",
    prompt:
      "The approved external scanner at 198.51.100.35 repeatedly produces Recon:EC2/PortProbeUnprotectedPort, but the security team must still detect scans from every other address. Use a trusted IP list or a broad suppression rule?",
    answerTitle: "Trust only the scanner IP, not the finding type",
    bullets: [
      "Add only 198.51.100.35/32 to a GuardDuty trusted IP list when the address is controlled and all applicable activity from it is expected.",
      "Do not suppress the finding type for every source; that would hide the same reconnaissance behavior from untrusted addresses.",
      "Use a narrowly filtered suppression rule instead when trust depends on several finding attributes rather than solely on the source IP; suppression automatically archives matching findings.",
      "Review and expire the exception when the scan ends. A GuardDuty threat-intelligence list has the opposite purpose: listed indicators are treated as malicious, not trusted.",
    ],
  },
  {
    id: "FC-36",
    domainId: "threat-detection",
    service: "GuardDuty EKS Protection",
    prompt:
      "An EKS cluster records suspicious Kubernetes API calls and an unexpected process inside a pod. The team enabled GuardDuty EKS audit-log monitoring but not Runtime Monitoring. Which signal is covered, and what is missing?",
    answerTitle: "Audit protection sees API calls; Runtime Monitoring sees the process",
    bullets: [
      "EKS Protection analyzes Kubernetes audit logs for activity such as anomalous secret access or privilege changes; GuardDuty obtains those audit events without a customer log export.",
      "GuardDuty Runtime Monitoring uses the security agent to observe operating-system-level process, file, and network behavior for supported EKS workloads.",
      "Enabling EKS audit-log monitoring does not silently deploy the runtime agent or provide runtime coverage; verify coverage status for the cluster and nodes.",
      "Use Kubernetes audit evidence for the API sequence and runtime evidence for the process. Neither plan replaces image vulnerability scanning by Inspector or admission controls.",
    ],
  },
  {
    id: "FC-37",
    domainId: "threat-detection",
    service: "GuardDuty Malware Protection for S3",
    prompt:
      "A partner uploads archive-037.zip to an intake bucket. Security wants malware scanning and assumes the upload will be blocked until GuardDuty approves it. What design avoids that race?",
    answerTitle: "Scan after upload, then release from quarantine",
    bullets: [
      "GuardDuty Malware Protection for S3 scans newly uploaded objects in protected buckets; it does not act as an inline PutObject deny before bytes reach S3.",
      "Land objects in a quarantine prefix or bucket and trigger processing only after the scan result reports NO_THREATS_FOUND.",
      "When object tagging is enabled, inspect the GuardDutyMalwareScanStatus tag; also consume the scan-result event so a missing or failed tag is not treated as clean.",
      "Use a bucket policy and workflow role to prevent consumers from reading unapproved objects. Macie classifies sensitive data and is not the malware gate.",
    ],
  },
  {
    id: "FC-38",
    domainId: "threat-detection",
    service: "Security Hub CSPM",
    prompt:
      "A Security Hub CSPM finding has Compliance.Status FAILED, RecordState ACTIVE, and Workflow.Status NEW. An operator sets Workflow.Status to SUPPRESSED and claims the resource is fixed. What do those fields actually mean?",
    answerTitle: "Suppression changes triage state, not resource compliance",
    bullets: [
      "Compliance.Status FAILED reports the control result supplied in the finding; it changes only when the underlying control is reevaluated with a compliant resource state.",
      "Workflow.Status tracks analyst handling such as NEW, NOTIFIED, RESOLVED, or SUPPRESSED. Setting it does not call the affected service or remediate the resource.",
      "RecordState ACTIVE distinguishes a current finding record from ARCHIVED; it does not mean an attacker is active on the resource.",
      "Fix the configuration through its owning service, retain the finding Id and ProductArn, and let the provider update compliance before closing the case.",
    ],
  },
  {
    id: "FC-39",
    domainId: "threat-detection",
    service: "EventBridge",
    prompt:
      "GuardDuty sends several updates for finding 039f-aaaa after its severity and count change. A Lambda quarantine function creates duplicate tickets and repeatedly replaces the instance security group. What should key the automation?",
    answerTitle: "Make finding-ID handling idempotent and containment reversible",
    bullets: [
      "Match detail-type GuardDuty Finding and filter detail.type or detail.severity instead of parsing notification text.",
      "Use detail.id plus the affected resource as an idempotency key; GuardDuty can publish later versions of the same finding as fields change.",
      "Store the original security-group IDs before attaching the quarantine group, and make a repeated invocation return the existing case rather than mutate the host again.",
      "Record the EventBridge event id, finding updatedAt value, and automation result. Keep termination, key deletion, and other destructive actions behind approval.",
    ],
  },
  {
    id: "FC-40",
    domainId: "threat-detection",
    service: "EBS Forensics",
    prompt:
      "A responder must copy the encrypted snapshot of compromised volume vol-040040040040 from account 111122223333 into forensic account 444455556666. The snapshot uses the source account's aws/ebs key. Why does direct sharing fail, and what is the safe path?",
    answerTitle: "Re-encrypt with a customer key, share, then copy into evidence custody",
    bullets: [
      "A snapshot encrypted with the AWS managed aws/ebs key cannot be shared across accounts; first copy it in the source account under a customer managed KMS key.",
      "Allow the forensic account to use that KMS key through its key policy or a grant, and share the copied snapshot with ModifySnapshotAttribute.",
      "In 444455556666, call CopySnapshot and encrypt the destination copy with the forensic account's evidence key so the source can later remove its grant.",
      "Record snapshot IDs, KMS key ARNs, timestamps, and hashes of exported artifacts. An EBS snapshot does not contain RAM or instance-store data, so collect those earlier.",
    ],
  },
  {
    id: "FC-41",
    domainId: "logging-monitoring",
    service: "CloudTrail",
    prompt:
      "CloudTrail shows CreateFunction and UpdateFunctionConfiguration for function payment-041, but it never shows who called Invoke. The trail includes all management events. Which selector is missing?",
    answerTitle: "Enable Lambda data events for the function",
    bullets: [
      "CreateFunction and UpdateFunctionConfiguration are management events; Invoke is a high-volume data event and is not included merely by selecting management events.",
      "Use an advanced event selector with eventCategory equal to Data and resources.type equal to AWS::Lambda::Function.",
      "Constrain resources.ARN to the payment-041 function or its approved prefix instead of collecting every function invocation when that scope meets the audit requirement.",
      "Data-event charges and volume are separate considerations. CloudWatch function logs show application output, not the caller identity audit supplied by CloudTrail.",
    ],
  },
  {
    id: "FC-42",
    domainId: "logging-monitoring",
    service: "CloudTrail Lake",
    prompt:
      "Audit needs seven years of immutable CloudTrail files in S3, while threat hunters need SQL queries over 400 days of events. A proposal creates only a CloudTrail Lake event data store. What is missing?",
    answerTitle: "Use a trail for delivery and Lake for managed queries",
    bullets: [
      "A trail continuously delivers selected events as log files to S3 and can also send them to CloudWatch Logs; protect that bucket with retention and log-file validation.",
      "A CloudTrail Lake event data store ingests events for SQL analysis with its own retention setting. It is not the continuous S3 log-delivery mechanism required by the audit archive.",
      "Exporting Lake query results to S3 is not equivalent to retaining the complete signed trail. Configure selectors and retention independently for both stores. Lake closed to new customers on May 31, 2026, so a new design should look at CloudWatch for the query side.",
      "CloudTrail Event history is also not the answer: it provides a regional, 90-day view of management events and is not a seven-year archive.",
    ],
  },
  {
    id: "FC-43",
    domainId: "logging-monitoring",
    service: "AWS Config",
    prompt:
      "Config history proves that security group sg-043043043043 changed from port 443 to port 22 at 14:03 UTC. The investigator wants the human or role that made the change. Can the configuration item establish that actor?",
    answerTitle: "Use Config for state and CloudTrail for attribution",
    bullets: [
      "A Config configuration item records captured configuration, relationships, configurationItemStatus, and configurationItemCaptureTime; it is not a complete actor audit record.",
      "Query CloudTrail for AuthorizeSecurityGroupIngress, RevokeSecurityGroupIngress, or ModifySecurityGroupRules around that time.",
      "Use userIdentity.arn, userIdentity.sessionContext.sessionIssuer.arn, sourceIPAddress, requestParameters, and requestID to attribute and reconstruct the API call.",
      "The Config capture time can lag the API event, and some state changes are service-driven. Do not infer a person's identity from the Config recorder role.",
    ],
  },
  {
    id: "FC-44",
    domainId: "logging-monitoring",
    service: "CloudTrail",
    prompt:
      "An organization trail arn:aws:cloudtrail:us-east-1:111122223333:trail/org-044 receives AccessDenied writing to a central S3 bucket. Which bucket-policy details should be fixed without granting member accounts PutObject?",
    answerTitle: "Authorize the CloudTrail service and bind it to the trail ARN",
    bullets: [
      "Grant the service principal cloudtrail.amazonaws.com s3:GetBucketAcl on the bucket and s3:PutObject on the organization log prefix AWSLogs/o-a1b2c3d4e5/*.",
      "Require aws:SourceArn equal to the organization trail ARN so another trail cannot reuse the service-principal permission.",
      "Require s3:x-amz-acl equal to bucket-owner-full-control on PutObject; do not grant individual member-account roles permission to write log objects.",
      "If the trail uses SSE-KMS, the KMS key policy must also allow the CloudTrail service under the required encryption context and SourceArn restrictions; an S3 allow alone is insufficient.",
    ],
  },
  {
    id: "FC-45",
    domainId: "logging-monitoring",
    service: "CloudTrail",
    prompt:
      "A DeleteSnapshot event shows userIdentity.arn arn:aws:sts::111122223333:assumed-role/BackupOperator/job-045. Which fields identify the durable role and the particular session?",
    answerTitle: "Read sessionIssuer for the role and the STS ARN for the session",
    bullets: [
      "userIdentity.type is AssumedRole and userIdentity.arn names the role session, including the role name and session name job-045.",
      "userIdentity.sessionContext.sessionIssuer.arn identifies the IAM role arn:aws:iam::111122223333:role/BackupOperator that issued the session.",
      "userIdentity.principalId combines the role's unique principal ID with the session name; userIdentity.accessKeyId can correlate other events made with the same temporary credentials.",
      "If the trust path required it, userIdentity.sessionContext.sourceIdentity provides a value that persists through role chaining. Do not attribute the call from session name alone.",
    ],
  },
  {
    id: "FC-46",
    domainId: "logging-monitoring",
    service: "VPC Flow Logs",
    prompt:
      "A flow from 10.30.6.46 to 10.30.9.46:443 has action ACCEPT, but the client still times out during TLS setup. Why is ACCEPT not proof that the application served the request?",
    answerTitle: "ACCEPT proves network policy allowed packets, not application success",
    bullets: [
      "The action field reports whether the recorded traffic was accepted or rejected by controls such as security groups and network ACLs; it does not contain an HTTP or TLS outcome.",
      "Inspect packets, bytes, start, end, flow-direction, and tcp-flags in a custom flow-log format to see whether traffic and TCP responses occurred.",
      "Check log-status for NODATA or SKIPDATA before treating an absent record as absent traffic.",
      "VPC Flow Logs contain metadata, not payload, process identity, URL paths, or certificate errors. Use ALB, application, or packet-level telemetry for those questions.",
    ],
  },
  {
    id: "FC-47",
    domainId: "logging-monitoring",
    service: "Systems Manager Session Manager",
    prompt:
      "Operations replaces inbound SSH with Session Manager and enables S3 and CloudWatch Logs session logging. Engineers then use StartSession for SSH and port forwarding and expect every command to appear. What is the audit gap?",
    answerTitle: "Session Manager cannot log tunneled SSH or port-forward contents",
    bullets: [
      "Native Session Manager shell sessions can stream or store session data when the Session Manager preferences configure CloudWatch Logs or S3.",
      "Content logging is not available for SSH-over-Session-Manager or port-forwarding sessions because Session Manager carries the encrypted tunnel rather than interpreting its contents.",
      "CloudTrail still records control-plane calls such as StartSession and TerminateSession, identifying who opened the tunnel and when, but not commands inside it.",
      "Use native shell sessions or controlled Run Command documents when command-level audit is mandatory, and restrict allowed session documents with IAM.",
    ],
  },
  {
    id: "FC-48",
    domainId: "logging-monitoring",
    service: "Route 53 Resolver",
    prompt:
      "A workload at 10.40.8.48 resolved bad-example.test through the VPC resolver, but no destination name appears in VPC Flow Logs. Should the team add flow-log fields or enable Resolver query logging and DNS Firewall?",
    answerTitle: "Log DNS queries and enforce domains at the Resolver",
    bullets: [
      "Route 53 Resolver query logging records fields such as query_name, query_type, rcode, srcaddr, srcport, transport, and VPC or instance identifiers.",
      "Resolver DNS Firewall rule groups provide ALLOW, BLOCK, or ALERT domain-list actions; query logging records activity but does not enforce a decision.",
      "VPC Flow Logs do not capture traffic to the Amazon-provided DNS resolver and never translate destination IP addresses into queried domain names.",
      "Associate both the query-log configuration and the DNS Firewall rule group with each required VPC. Network Firewall flow logs are not a substitute for Resolver query telemetry.",
    ],
  },
  {
    id: "FC-49",
    domainId: "logging-monitoring",
    service: "AWS WAF",
    prompt:
      "A web ACL blocked request req-049, but an analyst reads only sampled requests and concludes rule SQLiBlock terminated it. Which full-log fields establish the decision?",
    answerTitle: "Use the WAF log's terminating rule and action",
    bullets: [
      "Read terminatingRuleId, terminatingRuleType, and action to identify the rule or default action that made the final ALLOW, BLOCK, CAPTCHA, or CHALLENGE decision.",
      "Inspect ruleGroupList, nonTerminatingMatchingRules, rateBasedRuleList, and labels for other matches that counted or labeled the request without terminating evaluation.",
      "Use httpRequest.clientIp, headers, uri, args, httpMethod, and country for request context, subject to any configured redacted fields.",
      "Sampled requests are a troubleshooting sample, not a complete audit stream. Enable WAF logging to the supported destination and apply logging filters deliberately.",
    ],
  },
  {
    id: "FC-50",
    domainId: "logging-monitoring",
    service: "CloudTrail",
    prompt:
      "A cross-account API call produces one CloudTrail event in caller account 111122223333 and another in resource account 444455556666. Their eventID values differ. Which field links the two records?",
    answerTitle: "Correlate cross-account copies with sharedEventID",
    bullets: [
      "sharedEventID carries the same GUID in CloudTrail events delivered to different accounts for the same cross-account AWS action; eventID uniquely identifies each delivered event.",
      "recipientAccountId identifies the account that received that event, while userIdentity.accountId identifies the account that owns the calling identity.",
      "Use userIdentity.sessionContext.sessionIssuer.arn and requestParameters to verify the role and target, rather than joining only on eventTime.",
      "requestID is the service request identifier and can aid service-side correlation, but sharedEventID is the purpose-built link between the account-specific CloudTrail records.",
    ],
  },
  {
    id: "FC-51",
    domainId: "infrastructure",
    service: "CloudFront OAC",
    prompt:
      "A private S3 origin stores SSE-KMS objects for distribution E51ABCDEF51. The design still uses a legacy OAI and a public-read exception. Which migration closes the origin?",
    answerTitle: "Use OAC with signed requests and a distribution-scoped policy",
    bullets: [
      "Create an origin access control with OriginAccessControlOriginType s3, SigningBehavior always, and a SigV4 signing protocol, then associate it with the S3 origin.",
      "In the bucket policy, allow cloudfront.amazonaws.com to call s3:GetObject only when AWS:SourceArn equals the E51ABCDEF51 distribution ARN; remove public access and the OAI statement after deployment.",
      "Allow the CloudFront service principal to use the customer managed KMS key under the same distribution constraint so SSE-KMS objects can be served.",
      "Prefer OAC over OAI for current S3 designs because OAC supports signed dynamic S3 requests and SSE-KMS. Viewer signed URLs or cookies solve a separate viewer-access problem.",
    ],
  },
  {
    id: "FC-52",
    domainId: "infrastructure",
    service: "CloudFront Origins",
    prompt:
      "A team tries to set OriginAccessControlOriginType to alb for public ALB origin app-052 and the API rejects it. How should they prevent clients from bypassing CloudFront and calling the ALB directly?",
    answerTitle: "Cloak the ALB; OAC is not an ALB control",
    bullets: [
      "OAC origin types are supported AWS origins such as s3, mediastore, mediapackagev2, and lambda; an arbitrary public ALB or custom origin is not an OAC type.",
      "For the strongest isolation, place the ALB privately and use a CloudFront VPC origin when its feature constraints fit the workload.",
      "If the ALB must remain public, restrict its security group to the CloudFront origin-facing managed prefix list and require a rotated secret origin header in an ALB listener or WAF rule.",
      "Keep the secret header out of viewer forwarding and restrict cloudfront:GetDistribution because authorized readers of distribution configuration can see it. WAF on CloudFront alone does not block a direct origin path.",
    ],
  },
  {
    id: "FC-53",
    domainId: "infrastructure",
    service: "CloudFront / S3",
    prompt:
      "CloudFront uses the S3 website endpoint for docs-053 and the team wants to add OAC, require HTTPS to the origin, and make the bucket private. Why can that combination not work?",
    answerTitle: "Switch from the website endpoint to the S3 REST origin",
    bullets: [
      "CloudFront treats an S3 website endpoint as a custom origin, so OAC and OAI cannot authenticate requests to it.",
      "S3 website endpoints do not support HTTPS from CloudFront to the origin and require publicly readable website content.",
      "Use the bucket's regular S3 REST origin with OAC and a SourceArn-scoped bucket policy when private HTTPS origin access matters.",
      "Recreate website routing behavior with CloudFront functions, custom error responses, or the application as needed; do not preserve public S3 website hosting merely for redirects.",
    ],
  },
  {
    id: "FC-54",
    domainId: "infrastructure",
    service: "Shield / WAF",
    prompt:
      "A CloudFront application faces a large SYN flood and a smaller HTTP login flood from rotating addresses. Should the team solve both with WAF rate rules?",
    answerTitle: "Use Shield for DDoS layers and WAF for HTTP logic",
    bullets: [
      "Shield Standard provides automatic network and transport-layer DDoS protection for supported AWS edge and regional resources; WAF does not inspect or stop a raw SYN flood as an HTTP rule.",
      "Use WAF rate-based, managed, and custom rules for layer-7 requests such as repeated login attempts, bad headers, or injection payloads.",
      "Choose Shield Advanced when enhanced detection, visibility, response-team engagement, and eligible DDoS cost protection justify the subscription and required resource protections.",
      "Associate the web ACL at CloudFront for the edge application. AWS Network Firewall protects routed VPC traffic and is not a replacement for either edge control.",
    ],
  },
  {
    id: "FC-55",
    domainId: "infrastructure",
    service: "WAF / Network Firewall",
    prompt:
      "An internet application needs SQL-injection filtering on HTTPS, while private subnets must block outbound SMB and known command-and-control domains. Which inspection points fit each requirement?",
    answerTitle: "Put WAF on HTTP; route VPC flows through Network Firewall",
    bullets: [
      "Associate an AWS WAF web ACL with CloudFront or the ALB to evaluate decoded HTTP properties such as URI, headers, body, labels, and rate.",
      "Route private-subnet egress through AWS Network Firewall for stateful Suricata rules, IP and port policy, and supported domain-list inspection before NAT or other egress.",
      "WAF cannot inspect arbitrary SMB or traffic that bypasses its associated HTTP resource; Network Firewall does not provide WAF's application request model.",
      "Enable WAF logs plus Network Firewall alert and flow logs, and verify route tables. A deployed firewall endpoint outside the traffic path enforces nothing.",
    ],
  },
  {
    id: "FC-56",
    domainId: "infrastructure",
    service: "Gateway Load Balancer",
    prompt:
      "Network engineering must insert third-party virtual appliances transparently for many VPCs without making each appliance a routed proxy. Why choose Gateway Load Balancer instead of an ALB or WAF?",
    answerTitle: "Use GWLB for transparent fleet insertion",
    bullets: [
      "Gateway Load Balancer distributes network flows to virtual appliances and encapsulates them with GENEVE on UDP port 6081; appliances must support that integration.",
      "Gateway Load Balancer endpoints provide PrivateLink-based next hops that route tables can target from consumer VPCs without exposing appliance addresses.",
      "Design symmetric forward and return routes so a flow reaches the same appliance path, and enable Transit Gateway appliance mode where the centralized topology requires flow stickiness.",
      "An ALB terminates layer-7 client connections and WAF filters supported HTTP resources. Neither supplies transparent bump-in-the-wire insertion for third-party firewalls.",
    ],
  },
  {
    id: "FC-57",
    domainId: "infrastructure",
    service: "AWS Network Firewall",
    prompt:
      "Traffic from 10.50.7.0/24 reaches a Network Firewall endpoint on the way to NAT, but return traffic uses a direct route to the workload subnet. Stateful rules behave unpredictably. What must change?",
    answerTitle: "Make both directions traverse the same stateful firewall path",
    bullets: [
      "AWS Network Firewall stateful inspection requires symmetric routing: forward and return packets for a flow must traverse the firewall endpoints in a consistent path.",
      "Create the workload, firewall, and NAT route-table paths for both directions; do not route only 0.0.0.0/0 outbound through the endpoint and bypass it on return.",
      "Use an endpoint in each required Availability Zone and prefer same-AZ routing to avoid cross-zone failure dependencies and charges.",
      "Check firewall flow and alert logs after route changes. Security-group state and Network Firewall state are separate, so an allow in one does not repair asymmetry in the other.",
    ],
  },
  {
    id: "FC-58",
    domainId: "infrastructure",
    service: "AWS PrivateLink",
    prompt:
      "Instances in 10.50.8.0/24 have no NAT and must call Secrets Manager through an interface VPC endpoint. DNS resolves privately, but HTTPS times out. Which controls should be checked before adding internet access?",
    answerTitle: "Fix the endpoint ENI path, not the NAT path",
    bullets: [
      "The interface endpoint creates ENIs in selected subnets; its security group must allow inbound TCP 443 from the workload security group or approved CIDR.",
      "Enable private DNS for the endpoint and VPC DNS support so the normal regional Secrets Manager hostname resolves to the endpoint's private addresses.",
      "The endpoint policy is an additional ceiling and does not grant access. The instance role, secret resource policy, and KMS key policy must still allow the operation.",
      "Keep NACL return ports and endpoint subnet routing valid. Adding a NAT gateway would bypass the intended private path rather than fix an endpoint security-group denial.",
    ],
  },
  {
    id: "FC-59",
    domainId: "infrastructure",
    service: "Systems Manager Session Manager",
    prompt:
      "A private EC2 fleet has no public IPs and security groups deny inbound port 22. Administrators still need interactive access without a bastion. What is the minimum Session Manager path?",
    answerTitle: "Use outbound SSM channels and scoped StartSession access",
    bullets: [
      "Install and run SSM Agent and attach an instance role with the managed-instance permissions, commonly AmazonSSMManagedInstanceCore; no inbound SSH rule is required.",
      "Provide outbound HTTPS through the Region's required Systems Manager endpoints, including ssm and ssmmessages, or through controlled egress; add endpoints for configured logs and KMS as needed.",
      "Grant operators ssm:StartSession only for approved managed nodes and session documents, and control ssm:ResumeSession and ssm:TerminateSession as part of the workflow.",
      "Configure native session logs and encryption centrally, while remembering that SSH and port-forward tunnel contents are not logged by Session Manager.",
    ],
  },
  {
    id: "FC-60",
    domainId: "infrastructure",
    service: "Route 53 Resolver DNS Firewall",
    prompt:
      "A regulated VPC must block DNS when Resolver DNS Firewall cannot evaluate a query. Another team enables FirewallFailOpen to improve availability. Which setting matches the requirement?",
    answerTitle: "Keep FirewallFailOpen disabled for fail-closed DNS",
    bullets: [
      "UpdateFirewallConfig controls FirewallFailOpen for a VPC. Disabled is the default and blocks queries that DNS Firewall cannot evaluate during an impairment.",
      "Enabling fail open allows those unevaluated queries, favoring availability over the stated security requirement.",
      "Associate prioritized rule groups and domain lists with the VPC; BLOCK can return NODATA, NXDOMAIN, or a configured override depending on the rule response.",
      "Enable Resolver query logging to observe query_name, firewall_rule_action, and related rule identifiers. VPC Flow Logs do not provide this DNS decision record.",
    ],
  },
  {
    id: "FC-61",
    domainId: "iam",
    service: "IAM Policy Evaluation",
    prompt:
      "Role DataReader in account 111122223333 reads an SSE-KMS S3 object in account 444455556666 through vpce-061. The bucket allows the role, but the call is denied. Which complete authorization chain must be checked?",
    answerTitle: "Pass every identity, organization, resource, endpoint, and key check",
    bullets: [
      "Cross-account S3 access needs an identity-based allow in 111122223333 and a bucket-policy allow in 444455556666; neither side's allow grants the other side by itself.",
      "The caller account's SCP, permissions boundary, and STS session policy must permit the action. These policies set ceilings and never grant a missing identity permission.",
      "The resource account's applicable RCP and bucket policy must permit the request, and the VPC endpoint policy must also allow it; any matching explicit Deny ends evaluation.",
      "For SSE-KMS, evaluate kms:Decrypt separately against the key policy or grant plus the caller's identity limits. A successful s3:GetObject authorization cannot override a KMS denial.",
    ],
  },
  {
    id: "FC-62",
    domainId: "iam",
    service: "IAM Resource Policies",
    prompt:
      "In one account, an SQS queue policy can name arn:aws:iam::111122223333:role/Worker or arn:aws:sts::111122223333:assumed-role/Worker/run-062. The role's boundary omits sqs:ReceiveMessage. Do those Principal forms evaluate the same way?",
    answerTitle: "A role ARN and a role-session ARN grant different principals",
    bullets: [
      "A same-account resource-policy grant to the IAM role ARN is limited by implicit denies in that role's permissions boundary and session policy, so this request remains denied.",
      "A grant directly to the assumed-role session ARN gives permission to that session and is not limited by implicit denies in identity policies, the boundary, or the session policy.",
      "An applicable explicit Deny in an SCP, RCP, boundary, session, identity, or resource policy still wins for either Principal form.",
      "Prefer a deliberate role-level design over enumerating session ARNs; direct session grants are brittle and can bypass ceilings that architects expected implicit denies to enforce.",
    ],
  },
  {
    id: "FC-63",
    domainId: "iam",
    service: "IAM Principal IDs",
    prompt:
      "After role AppDeploy is deleted and recreated with the same name, an S3 policy shows an AROA-prefixed value where its Principal ARN used to be and access fails. Why did the name not preserve trust?",
    answerTitle: "Recreated roles have new principal IDs",
    bullets: [
      "When a role ARN is saved in a Principal element, IAM transforms it to the role's unique principal ID. Deleting the role breaks that relationship even if a new role reuses the name.",
      "Update the resource policy to trust the recreated role's new ARN and review why an identity dependency was deleted instead of weakening the policy.",
      "Where the resource-policy type supports it, Principal set to * plus ArnEquals on aws:PrincipalArn can match the role ARN without the principal-ID transformation.",
      "That conditional wildcard pattern has different same-account boundary behavior and can bypass implicit identity or boundary denies; scope it exactly and retain explicit guardrail denies.",
    ],
  },
  {
    id: "FC-64",
    domainId: "iam",
    service: "IAM Permissions Boundaries",
    prompt:
      "An S3 bucket policy for evidence-064 uses Effect Deny with NotPrincipal to exempt role EvidenceReader. Access starts failing as soon as a permissions boundary is attached to EvidenceReader. What policy pattern avoids this trap?",
    answerTitle: "Replace Deny NotPrincipal with an ARN condition",
    bullets: [
      "A resource-based Deny with NotPrincipal always denies an IAM principal that has a permissions boundary, even when that principal appears in NotPrincipal's exception set.",
      "Use Principal * with ArnNotEquals on aws:PrincipalArn to deny everyone except the exact EvidenceReader role ARN, subject to the resource service's supported policy syntax.",
      "Keep the boundary as a ceiling for identity permissions; it does not grant the role any operation and cannot repair a missing resource-policy allow.",
      "Test an assumed-role request, because aws:PrincipalArn contains the role ARN for an IAM role session, not an ARN assembled from the session name.",
    ],
  },
  {
    id: "FC-65",
    domainId: "iam",
    service: "STS Session Revocation",
    prompt:
      "Temporary credentials for role IncidentAdmin were copied at 09:05 and remain valid for eight hours. Rotating the source user's access key did not stop them. How do you invalidate sessions issued before 09:20 without disabling future assumptions?",
    answerTitle: "Revoke older role sessions with a TokenIssueTime deny",
    bullets: [
      "Use the IAM console's Revoke active sessions action, or call PutRolePolicy with iam:PutRolePolicy permission, to attach the AWSRevokeOlderSessions inline policy to IncidentAdmin.",
      "The policy explicitly denies requests when aws:TokenIssueTime is earlier than the revocation timestamp, so already issued role credentials stop authorizing API calls.",
      "Sessions issued after 09:20 do not match that time condition and can operate if the trust and permission policies otherwise allow them.",
      "Deleting the source access key does not revoke credentials STS already issued. Preserve the revoke policy through the old maximum lifetime; service-linked-role sessions cannot use this revocation feature.",
    ],
  },
  {
    id: "FC-66",
    domainId: "iam",
    service: "STS Role Chaining",
    prompt:
      "An engineer assumes role Triage and then chains into role Evidence with DurationSeconds 14400. STS rejects the duration, and CloudTrail session names do not reliably identify the engineer. Which controls fix both issues?",
    answerTitle: "Limit the chain to one hour and require source identity",
    bullets: [
      "A role-chained AssumeRole session is limited to 3,600 seconds even when Evidence has a larger MaxSessionDuration; request one hour or less.",
      "Allow sts:SetSourceIdentity in both the caller's permissions policy and the role trust policy, and constrain the sts:SourceIdentity condition key to a stable workforce identifier. The value persists through later chained sessions and appears in CloudTrail sessionContext.sourceIdentity.",
      "Use session tags for ABAC only when the trust policy permits sts:TagSession, and mark required tag keys transitive if they must survive role chaining.",
      "Do not use RoleSessionName as the sole identity proof because callers can often choose it. Retain the original issuer, source identity, MFA context, and session tags in the audit trail.",
    ],
  },
  {
    id: "FC-67",
    domainId: "iam",
    service: "IAM Data Perimeters",
    prompt:
      "An organization wants a perimeter that rejects untrusted identities reading its S3 data and rejects its identities writing to resources outside the organization. Which global condition keys express the two sides?",
    answerTitle: "Check PrincipalOrgID for identities and ResourceOrgID for destinations",
    bullets: [
      "Use aws:PrincipalOrgID to test whether the request principal belongs to the expected organization; this is the identity-perimeter side.",
      "Use aws:ResourceOrgID to test whether the target resource's owning account belongs to the expected organization; this is the resource-perimeter side.",
      "For AWS service-to-service requests tied to a source resource, use aws:SourceOrgID or the more specific aws:SourceAccount and aws:SourceArn confused-deputy keys when the service supplies them.",
      "Handle unsupported or absent keys deliberately and exempt direct AWS service principals with aws:PrincipalIsAWSService only when required. A perimeter Deny still grants no underlying access.",
    ],
  },
  {
    id: "FC-68",
    domainId: "iam",
    service: "Forward Access Sessions",
    prompt:
      "Role Analyst queries Athena through an approved VPC endpoint, and Athena reads S3 on the role's behalf. A bucket Deny on requests not from aws:SourceVpce blocks the read. How should the network perimeter preserve this approved forward access session?",
    answerTitle: "Exempt scoped FAS calls with ViaAWSService and CalledVia",
    bullets: [
      "A forward access session carries the caller's identity and permissions when a supported AWS service calls another service, but the original VPC endpoint context is not carried into the downstream request.",
      "Exclude requests with aws:ViaAWSService equal to true from the blanket source-VPC-endpoint Deny, while retaining identity, organization, resource, and KMS restrictions.",
      "Scope the exception with the multivalued aws:CalledVia key for athena.amazonaws.com, or use aws:CalledViaFirst and aws:CalledViaLast when call-chain order matters.",
      "ViaAWSService is not true when a service uses its own service role or service principal instead of FAS; handle those calls separately rather than creating a universal service bypass.",
    ],
  },
  {
    id: "FC-69",
    domainId: "iam",
    service: "Lambda Resource Policies",
    prompt:
      "S3 bucket intake-069 in account 111122223333 may invoke function Scanner, but no other customer's bucket should exploit the s3.amazonaws.com service principal permission. What belongs in AddPermission?",
    answerTitle: "Bind the service principal to SourceArn and SourceAccount",
    bullets: [
      "Grant Principal s3.amazonaws.com Action lambda:InvokeFunction on Scanner through the function's resource-based policy.",
      "Set SourceArn to arn:aws:s3:::intake-069 so the permission applies only when that bucket is the source resource.",
      "Set SourceAccount to 111122223333 to prevent a deleted bucket name from later being recreated by another account and reusing the ARN-based permission.",
      "sts:ExternalId is for third-party AssumeRole confused-deputy protection; it is not the replacement for aws:SourceArn and aws:SourceAccount on this AWS service invocation.",
    ],
  },
  {
    id: "FC-70",
    domainId: "iam",
    service: "IAM Access Analyzer",
    prompt:
      "Before deploying a new bucket policy, security wants syntax and security checks plus a prediction of external access. After deployment, an analyst archives an external-access finding and calls it remediated. Which Access Analyzer features apply?",
    answerTitle: "Validate, preview, then resolve the policy instead of archiving risk",
    bullets: [
      "Call ValidatePolicy with the correct policyType to obtain ERROR, SECURITY_WARNING, WARNING, and SUGGESTION findings before deployment; validation is not an authorization simulation.",
      "Use CreateAccessPreview with an external-access analyzer and the proposed resource configuration to predict supported external or cross-organization access.",
      "After deployment, the analyzer continuously evaluates supported resource policies against its account or organization zone of trust and creates active findings for access outside that zone.",
      "ArchiveFinding changes finding workflow only; it does not edit the bucket policy. Remove unintended access and let the finding become resolved, while documenting intentional archived access.",
    ],
  },
  {
    id: "FC-71",
    domainId: "data-protection",
    service: "KMS Key Policies",
    prompt:
      "A deployment calls PutKeyPolicy on key 71717171-7171-7171-7171-717171717171 with BypassPolicyLockoutSafetyCheck true and a policy containing only an application decrypt role. Should the pipeline proceed?",
    answerTitle: "Keep an administrative recovery path and do not bypass the check",
    bullets: [
      "The normal PutKeyPolicy safety check rejects a policy when the caller would lose permission to update it; BypassPolicyLockoutSafetyCheck disables that protection and can make the key unmanageable.",
      "Retain explicit key-administrator principals or the account-principal statement that enables authorized IAM delegation for administrative operations.",
      "Separate key administration from key use: kms:PutKeyPolicy or kms:ScheduleKeyDeletion does not imply kms:Decrypt, and application cryptographic access does not imply administration.",
      "A KMS grant cannot authorize PutKeyPolicy, so a decrypt grant is not a recovery mechanism for a locked key policy. Review the final policy before replacing the current one.",
    ],
  },
  {
    id: "FC-72",
    domainId: "data-protection",
    service: "KMS Grants",
    prompt:
      "A newly created grant lets role ImportJob decrypt only when encryption context tenant=072, but the job's immediate Decrypt call fails before the grant becomes consistent. Edit the key policy or use the grant token?",
    answerTitle: "Pass the GrantToken and constrain the temporary grant",
    bullets: [
      "CreateGrant can return before the grant is visible through eventual consistency; pass the returned GrantToken in the immediate KMS cryptographic request.",
      "Use a grant constraint such as EncryptionContextEquals for tenant=072, or EncryptionContextSubset when additional context pairs are allowed.",
      "Set a RetiringPrincipal for planned cleanup. That principal or the grantee can call RetireGrant as allowed, while a key administrator with kms:RevokeGrant can revoke it.",
      "Prefer the grant over a durable key-policy edit for this short-lived job, but remember that no grant overrides an applicable explicit Deny.",
    ],
  },
  {
    id: "FC-73",
    domainId: "data-protection",
    service: "KMS BYOK Rotation",
    prompt:
      "A symmetric KMS key with Origin EXTERNAL must receive fresh imported material each quarter while retaining the same key ARN. An operator tries EnableKeyRotation. Which rotation path is supported?",
    answerTitle: "Import pending material, then rotate on demand",
    bullets: [
      "Automatic key rotation through EnableKeyRotation is not supported for imported key material; imported symmetric material uses the on-demand workflow.",
      "Obtain a wrapping key and import token with GetParametersForImport, then call ImportKeyMaterial with ImportType NEW_KEY_MATERIAL for the new symmetric material.",
      "After the new material is in PENDING_ROTATION state, call RotateKeyOnDemand and inspect all material versions with ListKeyRotations.",
      "New encryption uses the rotated material while KMS retains prior material to decrypt old ciphertext. Imported asymmetric and HMAC key material cannot be replaced this way.",
    ],
  },
  {
    id: "FC-74",
    domainId: "data-protection",
    service: "KMS Multi-Region Keys",
    prompt:
      "A multi-Region primary key in us-east-1 is replicated to eu-west-1. Decrypt works there, but role DisasterRecovery is denied because only the primary's key policy and grant name it. What was assumed incorrectly?",
    answerTitle: "Shared key material does not mean shared authorization",
    bullets: [
      "Related multi-Region keys share a key ID and key material, allowing compatible ciphertext to be processed in either Region without re-encryption.",
      "Each primary or replica is an independent regional KMS resource with its own key policy, grants, aliases, tags, enabled state, and key ARN.",
      "Create the required policy statement or grant on the eu-west-1 replica; authorization configured on the us-east-1 primary is not synchronized.",
      "Use ReplicateKey to create a related replica and call the regional KMS endpoint. Copying an alias or creating an unrelated key does not produce multi-Region interoperability.",
    ],
  },
  {
    id: "FC-75",
    domainId: "data-protection",
    service: "KMS Rotation",
    prompt:
      "A team points alias/payments from key A to new key B and calls that automatic rotation. Old ciphertext still references key A, which they plan to disable immediately. What should they do instead?",
    answerTitle: "Rotate material in place or keep the old key available",
    bullets: [
      "For a supported symmetric key with AWS_KMS origin, EnableKeyRotation or RotateKeyOnDemand changes backing key material while preserving the key ID and ARN.",
      "KMS uses new material for new encryption and retains previous material for decryption; GetKeyRotationStatus and ListKeyRotations report the configured and completed rotations.",
      "Updating an alias only redirects future requests that use that alias. Ciphertext metadata still identifies key A and does not follow the alias to key B.",
      "If policy separation requires a new key, re-encrypt or otherwise migrate the data and prove old ciphertext is gone before disabling or scheduling deletion of key A.",
    ],
  },
  {
    id: "FC-76",
    domainId: "data-protection",
    service: "S3 Bucket Keys",
    prompt:
      "After BucketKeyEnabled is turned on for SSE-KMS bucket archive-076, a KMS policy restricted to kms:EncryptionContext:aws:s3:arn arn:aws:s3:::archive-076/* starts denying uploads. Which context changed?",
    answerTitle: "Bucket Keys use the bucket ARN as encryption context",
    bullets: [
      "Without an S3 Bucket Key, the aws:s3:arn encryption-context value commonly identifies the object ARN; with a Bucket Key it is the bucket ARN arn:aws:s3:::archive-076.",
      "Update the KMS condition deliberately to the bucket ARN and retain kms:ViaService for the correct regional S3 endpoint.",
      "BucketKeyEnabled reduces direct KMS request volume and cost by using a short-lived bucket-level key; it does not remove the caller's need to be authorized for the KMS key.",
      "Expect fewer per-object KMS CloudTrail events and account for that audit change. Bucket Keys apply to SSE-KMS, not DSSE-KMS.",
    ],
  },
  {
    id: "FC-77",
    domainId: "data-protection",
    service: "S3 DSSE-KMS",
    prompt:
      "A regulated bucket requires two independent server-side encryption layers. Finance also requires S3 Bucket Keys to reduce KMS calls. Can DSSE-KMS satisfy both settings together?",
    answerTitle: "Choose DSSE-KMS for two layers; Bucket Keys are unsupported",
    bullets: [
      "Configure default encryption with SSEAlgorithm aws:kms:dsse and the approved KMS key when dual-layer server-side encryption is the requirement.",
      "DSSE-KMS applies two server-side encryption layers, but it is not client-side encryption and does not eliminate TLS or access-control requirements.",
      "S3 Bucket Keys are not supported for DSSE-KMS, so the design cannot claim both DSSE-KMS and BucketKeyEnabled cost behavior.",
      "For cross-account use, select a customer managed KMS key and authorize both the caller and S3 path in its key policy; changing the default does not re-encrypt existing objects.",
    ],
  },
  {
    id: "FC-78",
    domainId: "data-protection",
    service: "S3 Object Lock",
    prompt:
      "An investigator places a 30-day retention on version v078. A bucket administrator wants to shorten it after one day and has s3:BypassGovernanceRetention. How do governance and compliance modes differ?",
    answerTitle: "Governance permits authorized bypass; compliance does not",
    bullets: [
      "In governance mode, an authorized request can shorten retention or delete the protected version only with s3:BypassGovernanceRetention and x-amz-bypass-governance-retention:true.",
      "In compliance mode, no user, including the account root user, can shorten the retention period or delete that object version before RetainUntilDate.",
      "Object Lock requires versioning and protects individual versions; deleting a current key can create a delete marker without erasing a retained prior version.",
      "A legal hold is independent of the retention date and remains until a principal with s3:PutObjectLegalHold removes it. Default retention does not retroactively protect old versions.",
    ],
  },
  {
    id: "FC-79",
    domainId: "data-protection",
    service: "KMS Encryption Context",
    prompt:
      "Key 79797979-7979-7979-7979-797979797979 should decrypt only objects under s3://evidence-079/cases/ through S3 in us-east-1, not direct KMS ciphertext from an application. Which conditions narrow the permission?",
    answerTitle: "Bind KMS use to S3 and the expected encryption context",
    bullets: [
      "Require kms:ViaService equal to s3.us-east-1.amazonaws.com so the cryptographic request arrives through the supported S3 forward access path.",
      "Use ArnLike on kms:EncryptionContext:aws:s3:arn for arn:aws:s3:::evidence-079/cases/* when S3 uses object-level context.",
      "If S3 Bucket Keys are enabled, change the context expectation to the bucket ARN because object-level context is no longer supplied.",
      "Encryption context is authenticated additional data and appears in logs; it is not secret. Keep the key-policy principal and kms:Decrypt action scoped as well.",
    ],
  },
  {
    id: "FC-80",
    domainId: "data-protection",
    service: "S3 Replication",
    prompt:
      "Versioned SSE-KMS objects in source-080 must replicate to destination-080 under a different account's KMS key. Unencrypted test objects replicate, but encrypted versions fail. Which KMS-aware settings are missing?",
    answerTitle: "Opt in KMS objects and authorize both regional keys",
    bullets: [
      "Enable SourceSelectionCriteria.SseKmsEncryptedObjects in the replication rule and set Destination.EncryptionConfiguration.ReplicaKmsKeyID to the destination key ARN.",
      "Grant the replication role s3:GetObjectVersionForReplication on source versions plus s3:ReplicateObject and the required replicate actions on the destination.",
      "Grant kms:Decrypt on the source key and kms:Encrypt on the destination key in both the role permissions and each applicable key policy; add kms:GenerateDataKey when the documented plaintext-to-KMS case requires it.",
      "A new replication rule does not automatically backfill existing versions. Use S3 Batch Replication for the backlog and monitor replication status or failure metrics.",
    ],
  },
  {
    id: "FC-81",
    domainId: "governance",
    service: "CloudTrail / Organizations",
    prompt:
      "A security-tooling account is registered as the CloudTrail delegated administrator. A member-account admin can see trail org-081 and tries to update its selectors locally. Who can manage it, and what happens to new accounts?",
    answerTitle: "Manage the organization trail from management or delegated admin",
    bullets: [
      "The Organizations management account or a registered CloudTrail delegated administrator can create and manage organization trails with sufficient CloudTrail and Organizations permissions.",
      "Member accounts can see an organization trail but cannot update or delete it, which is different from an account-local trail they own.",
      "The organization trail automatically applies to existing and newly added member accounts and also logs the management account according to its event selectors.",
      "Delegation does not move existing logs or rewrite the trail configuration; keep delivery in the log-archive account and restrict access there separately.",
    ],
  },
  {
    id: "FC-82",
    domainId: "governance",
    service: "Organizations Delegated Administration",
    prompt:
      "Account 444455556666 is the GuardDuty delegated administrator and assumes that this also makes it administrator for Inspector, Macie, Detective, Config, and Security Hub CSPM. Why do those consoles still show no organization?",
    answerTitle: "Delegate and configure each service explicitly",
    bullets: [
      "A delegated-administrator registration is service-specific; GuardDuty delegation grants no administrative authority in Inspector, Macie, Detective, Config, or Security Hub CSPM.",
      "Enable trusted access and designate the administrator through each service's supported Organizations workflow, using the management account where designation is required.",
      "Repeat regional setup for regional services and select the intended aggregation or home Regions rather than assuming one registration is global.",
      "Delegation alone does not enable detectors, standards, recording, or new-account enrollment. Configure each service's organization auto-enable or policy settings separately.",
    ],
  },
  {
    id: "FC-83",
    domainId: "governance",
    service: "AWS Control Tower",
    prompt:
      "A governed OU needs to deny public S3 policy changes, detect existing unencrypted buckets, and reject noncompliant buckets before CloudFormation creates them. Which Control Tower control behaviors fit?",
    answerTitle: "Use preventive, detective, and proactive controls for different stages",
    bullets: [
      "Preventive controls can use SCPs, RCPs, or AWS Organizations declarative policies, depending on the specific control. SCPs and RCPs filter authorization, while declarative policies enforce supported service configurations.",
      "Detective controls use AWS Config rules to evaluate deployed resources and report compliant or noncompliant state; they do not stop the original API call.",
      "Proactive controls use CloudFormation hooks to evaluate supported resources before provisioning and can fail a noncompliant CloudFormation operation.",
      "Proactive controls do not intercept resources created outside CloudFormation. Combine behaviors when the requirement includes prevention, existing-resource visibility, and IaC checks.",
    ],
  },
  {
    id: "FC-84",
    domainId: "governance",
    service: "Control Tower Account Factory",
    prompt:
      "With Control Tower auto-enrollment disabled, a platform script calls Organizations CreateAccount and places account 084 in an unregistered OU. The owner expects the landing-zone baseline and controls. Which provisioning path was skipped?",
    answerTitle: "Provision through Account Factory or explicitly enroll the account",
    bullets: [
      "Control Tower Account Factory provisions an account through the governed workflow and places it in the selected registered OU with the landing-zone baseline.",
      "An account created outside Control Tower is not governed merely because it belongs to the same organization when auto-enrollment is disabled and its OU is unregistered.",
      "To bring the existing account under governance, satisfy enrollment prerequisites such as AWSControlTowerExecution and enroll the account or register its OU.",
      "Use Account Factory for Terraform when a Terraform-based account pipeline and customizations are required; direct Organizations creation alone is not that governance workflow.",
    ],
  },
  {
    id: "FC-85",
    domainId: "governance",
    service: "Security Hub CSPM / Config / Trusted Advisor",
    prompt:
      "An auditor asks for a standards dashboard, yesterday's exact bucket configuration, and broad cost, quota, performance, resilience, and security recommendations. Should one service answer all three?",
    answerTitle: "Split standards, configuration history, and advisory checks",
    bullets: [
      "Use Security Hub CSPM for security-standard controls, ASFF findings, control compliance, and centralized security posture across configured accounts and Regions.",
      "Use AWS Config configuration history and snapshots for what a supported resource looked like at a point in time; Config rules can evaluate that recorded state.",
      "Use Trusted Advisor for its advisory check categories, including cost optimization, performance, fault tolerance, service quotas, and security; it is not a configuration timeline or API audit log.",
      "Some Security Hub CSPM controls depend on Config or other service checks, but aggregation does not merge the products into one source of truth and none of them automatically patches a resource.",
    ],
  },
  {
    id: "FC-86",
    domainId: "governance",
    service: "AWS Config Aggregator",
    prompt:
      "An organization configuration aggregator is created in the audit account, but account 111122223333 contributes no resources from us-west-2. The team assumes the aggregator turns recording on. What is missing?",
    answerTitle: "Enable recording at the source; aggregators only collect",
    bullets: [
      "A configuration aggregator provides a read-only cross-account, cross-Region view of Config data that source accounts already record; it does not create or start configuration recorders.",
      "Deploy and start a recorder with the required recording group in 111122223333 and configure its delivery channel or supported service-linked recording path.",
      "Include us-west-2 in the aggregator source and enable Organizations trusted access or the required source authorization for the aggregation model.",
      "An aggregator also does not deploy Config rules or remediate noncompliance. Use organization rules, conformance packs, or deployment automation for those functions.",
    ],
  },
  {
    id: "FC-87",
    domainId: "governance",
    service: "Security Hub CSPM",
    prompt:
      "Security Hub CSPM is delegated to account 444455556666. One OU must enable FSBP controls uniformly, while another remains self-managed. Findings must roll into us-east-1. Which two configurations are separate?",
    answerTitle: "Use a declarative policy plus finding aggregation",
    bullets: [
      "Enable the SECURITYHUB_CSPM_POLICY type and attach a Security Hub CSPM declarative policy to the governed OU that enables the required standard and controls in the specified Regions.",
      "Leave the other OU outside any inherited declarative-policy target only when local administrators are intended to manage it; declarative policies and legacy central configuration cannot be used together.",
      "Configure cross-Region finding aggregation into us-east-1 separately; a declarative policy controls service posture but does not by itself select the finding aggregation Region.",
      "The delegated administrator centralizes policy and findings but does not remediate failed controls. Use approved automation and preserve Workflow and Compliance field meanings.",
    ],
  },
  {
    id: "FC-88",
    domainId: "governance",
    service: "Security Services",
    prompt:
      "Security Hub CSPM is enabled organization-wide, yet it contains no Inspector CVEs, Macie sensitive-data findings, or GuardDuty threats. A manager says the aggregator should have run every detector. What must be enabled?",
    answerTitle: "Enable each finding producer; aggregation does not create detections",
    bullets: [
      "Enable and organization-configure GuardDuty for threat behavior, Inspector for supported workload vulnerabilities and exposure, and Macie for S3 discovery and sensitive-data classification.",
      "Configure each product's delegated administrator, members, Regions, and auto-enable settings; enabling Security Hub CSPM does not activate those producer services.",
      "GuardDuty and Inspector integrations activate automatically after Security Hub CSPM is enabled; Macie policy findings are automatic, while Macie sensitive-data findings require explicit integration configuration. Verify every producer and Region instead of treating all integrations identically.",
      "Use Detective to investigate relationships after relevant telemetry exists. It is not a patcher, blocker, vulnerability scanner, or substitute finding producer for the missing services.",
    ],
  },
  {
    id: "FC-89",
    domainId: "governance",
    service: "Artifact / Audit Manager",
    prompt:
      "An assessor requests AWS's SOC report and evidence that account 111122223333 operated its own access-review control for the last quarter. Choose Artifact, Audit Manager, or Security Hub CSPM for each deliverable.",
    answerTitle: "Artifact supplies AWS reports; Audit Manager collects customer evidence",
    bullets: [
      "Use AWS Artifact to download available AWS compliance reports and manage supported agreements; those reports describe AWS's controls, not the customer's quarterly operation.",
      "Use AWS Audit Manager with an appropriate or custom framework to collect and organize evidence from supported AWS sources for the customer's control assessment. It closed to new customers on April 30, 2026; AWS points new customers to AWS Config conformance packs.",
      "Audit Manager evidence collection assists an assessment but does not certify compliance or replace an assessor's review of scope, ownership, and exceptions.",
      "Security Hub CSPM findings can inform security posture and control evidence, while CloudTrail and Config remain the detailed activity and configuration sources for the review.",
    ],
  },
  {
    id: "FC-90",
    domainId: "governance",
    service: "Organizations SCPs",
    prompt:
      "An SCP denies every request when aws:RequestedRegion is not eu-west-1 or eu-central-1. IAM and Route 53 administration unexpectedly fail, and the team wants to add Allow * below the Deny. What is the correct repair?",
    answerTitle: "Exempt required global-service actions from the regional Deny",
    bullets: [
      "Global services can send control-plane requests through a fixed home Region, commonly us-east-1, so a blanket aws:RequestedRegion Deny can block them even though their resources are global.",
      "Use a reviewed NotAction list or separate conditions to exclude only required global-service actions from the Deny, while retaining the regional restriction for regional services.",
      "An Allow statement cannot override the matching explicit Deny, and the SCP grants no permission; identity and resource policies must still authorize each exempted action.",
      "Test global endpoints and cross-Region side effects before rollout. The SCP constrains member accounts, including their root users, but does not restrict principals in the Organizations management account.",
    ],
  },
];
