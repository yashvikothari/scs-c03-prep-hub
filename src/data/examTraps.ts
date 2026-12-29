import type { ExamTrap } from "../types/content";

export const examTraps: ExamTrap[] = [
  {
    id: "TRAP-01",
    title: "KMS key policy vs grants",
    columns: [
      {
        name: "Key policy",
        points: [
          "Required on every customer managed key. If it does not allow access, IAM cannot add it later.",
          "Best for durable admins and the app roles that use the key every day.",
          "Edited with PutKeyPolicy. A bad edit can lock IAM out and leave root as the recovery path.",
          "Supports conditions such as kms:ViaService and encryption context.",
        ],
      },
      {
        name: "Grant",
        points: [
          "Delegates specific operations to a grantee, including a principal in another account.",
          "Can be retired without editing the key policy. Fits a job that should last hours.",
          "Does not bypass an explicit deny in the key policy.",
          "Easy to leave behind if the job never calls RetireGrant. Name a retiring principal.",
        ],
      },
    ],
    rule: "Use the key policy for access that should still be there next quarter. Use a grant for access you intend to retire. Neither one should hand the caller ScheduleKeyDeletion unless that caller is a key administrator.",
    scenario:
      "A partner account needs kms:Decrypt on one key until 18:00 UTC today. You do not want a lasting statement in the key policy. What do you issue?",
    options: [
      {
        id: "a",
        text: "A grant for kms:Decrypt, retired when the job finishes.",
        correct: true,
        why: "A grant is the revocable delegation. The key policy stays the durable document.",
      },
      {
        id: "b",
        text: "Add the partner account root to the key policy with kms:*.",
        correct: false,
        why: "That is durable, far broader than Decrypt, and hard to notice after the job ends.",
      },
      {
        id: "c",
        text: "Email the imported key material so the partner can encrypt locally.",
        correct: false,
        why: "You do not export or share key material to avoid writing a grant.",
      },
    ],
  },
  {
    id: "TRAP-02",
    title: "SCP vs permissions boundary",
    columns: [
      {
        name: "Service control policy",
        points: [
          "Attached to an OU or account in Organizations. Filters member principals.",
          "Does not grant permissions. An explicit deny wins over AdministratorAccess.",
          "Does not apply to the management account.",
          "Does not apply to requests made by principals outside the org who are allowed by a resource policy.",
        ],
      },
      {
        name: "Permissions boundary",
        points: [
          "Attached to a specific IAM user or role. Caps that identity's identity-based policies.",
          "Does not grant permissions. The identity policy still has to allow the action.",
          "Useful when you let a team create roles but only inside a ceiling.",
          "An implicit deny in the boundary does not limit a same-account resource policy that grants an IAM user ARN. An explicit deny still wins.",
        ],
      },
    ],
    rule: "Reach for an SCP when every principal in a member account must be blocked from an API. Reach for a boundary when one delegation path, such as a role-vending machine, must not be able to mint a stronger principal than you intended.",
    scenario:
      "Every member account has a role with AdministratorAccess, and those roles keep calling cloudtrail:StopLogging. You are not allowed to edit each role this week. Which control stops the API?",
    options: [
      {
        id: "a",
        text: "An SCP on the member OU that denies cloudtrail:StopLogging.",
        correct: true,
        why: "One explicit deny covers every current and future role in those accounts, including AdministratorAccess.",
      },
      {
        id: "b",
        text: "A permissions boundary on the management account that allows StopLogging.",
        correct: false,
        why: "A boundary does not protect other accounts, and an allow in a boundary does not deny the API.",
      },
      {
        id: "c",
        text: "Remove FullAWSAccess and add no other SCP, so the deny is implicit for everything.",
        correct: false,
        why: "That would block the whole member account, not just StopLogging. The task is to stop one API.",
      },
    ],
  },
  {
    id: "TRAP-03",
    title: "GuardDuty vs Macie vs Inspector",
    columns: [
      {
        name: "GuardDuty",
        points: [
          "Threat detection from CloudTrail, VPC flow, DNS, S3 data events, EKS audit, and malware scans.",
          "Findings such as credential exfiltration and CloudTrail logging disabled.",
          "Does not classify the contents of an object and does not patch CVEs.",
        ],
      },
      {
        name: "Macie",
        points: [
          "Discovers sensitive data in S3, such as credentials and personal data.",
          "Tells you what is in the object, not who called GetObject.",
          "Not a real-time block on the bucket policy.",
        ],
      },
      {
        name: "Inspector",
        points: [
          "Vulnerability findings for EC2, ECR images, and Lambda.",
          "CVEs, network exposure, and package findings. Not an API audit log.",
          "Does not see S3 object contents or CloudTrail stealth events.",
        ],
      },
    ],
    rule: "Pick the service whose data source matches the question. Identity and anomaly questions point at GuardDuty. 'What kind of data is in this bucket' points at Macie. 'Which image has a CVE' points at Inspector.",
    scenario:
      "Legal wants to know which S3 buckets contain payment card data. They also want a separate control that alerts if those objects are read from a known-bad IP. Which pairing is right?",
    options: [
      {
        id: "a",
        text: "Macie for discovery, and GuardDuty S3 protection plus CloudTrail data events for the read.",
        correct: true,
        why: "Macie classifies. GuardDuty and data events cover suspicious and specific reads. Inspector scans compute, not cardholder objects.",
      },
      {
        id: "b",
        text: "Inspector for the card data, and Macie for the source IP of GetObject.",
        correct: false,
        why: "That swaps both jobs. Inspector does not parse S3 objects for card numbers, and Macie does not record the caller IP.",
      },
      {
        id: "c",
        text: "Shield Advanced for both, because payment data is internet-facing.",
        correct: false,
        why: "Shield Advanced is DDoS response and cost protection. It does not classify objects or replace GuardDuty.",
      },
    ],
  },
  {
    id: "TRAP-04",
    title: "NLB vs ALB TLS",
    columns: [
      {
        name: "Application Load Balancer",
        points: [
          "Terminates TLS, then routes HTTP by path and host.",
          "AWS WAF associates with it. Cognito or OIDC authentication can sit on a listener rule.",
          "Not a static-IP load balancer by itself.",
        ],
      },
      {
        name: "Network Load Balancer",
        points: [
          "Layer 4. Can pass TLS through to targets, or terminate TLS with an ACM certificate.",
          "Does not route on HTTP paths and cannot host AWS WAF.",
          "Gives static addresses and preserves source IP in the pass-through case.",
        ],
      },
    ],
    rule: "Terminating TLS is not the same as inspecting HTTP. If the question mentions WAF, path rules, or authentication, the HTTP device is an ALB or CloudFront. If it mentions static IPs or unbroken TLS to the target, start from an NLB.",
    scenario:
      "The requirement is a managed SQL-injection rule and a redirect from HTTP to HTTPS. The team has already deployed an NLB with a TLS listener. What do you change?",
    options: [
      {
        id: "a",
        text: "Put the web ACL on CloudFront or on an ALB. Keep the NLB only if you still need static IPs or pass-through.",
        correct: true,
        why: "WAF and HTTP redirects are layer 7. The NLB listener does not become those features because it has a certificate.",
      },
      {
        id: "b",
        text: "Associate the WAFv2 web ACL directly with the NLB and add a path rule there.",
        correct: false,
        why: "That association is not supported, and an NLB has no HTTP path rules.",
      },
      {
        id: "c",
        text: "Replace WAF with a security group that denies the User-Agent of common scanners.",
        correct: false,
        why: "Security groups cannot match a User-Agent or a SQL payload.",
      },
    ],
  },
  {
    id: "TRAP-05",
    title: "CloudFront OAC vs OAI",
    columns: [
      {
        name: "Origin Access Control",
        points: [
          "Current control for a private S3 origin.",
          "Bucket policy trusts cloudfront.amazonaws.com with a condition on AWS:SourceArn (and usually SourceAccount).",
          "Supports origins that use SSE-KMS, with the key policy allowing the distribution.",
        ],
      },
      {
        name: "Origin Access Identity",
        points: [
          "Legacy. The bucket policy trusts a special CloudFront canonical user.",
          "Still seen in old templates. Do not add it to a new design.",
          "Does not stop a second statement that allows Principal *.",
        ],
      },
    ],
    rule: "If both an OAI and Principal * are present, the bucket is public. Migrating to OAC means changing the origin and replacing the bucket policy, not adding a third Allow.",
    scenario:
      "A bucket policy allows Principal * and also allows an OAI. Objects are readable with a direct S3 URL. What is the fix?",
    options: [
      {
        id: "a",
        text: "Move the origin to OAC and replace the policy with one Allow for the CloudFront service principal, conditioned on this distribution's ARN.",
        correct: true,
        why: "That removes the anonymous allow and binds the bucket to one distribution.",
      },
      {
        id: "b",
        text: "Keep Principal * and deny requests whose Referer is not your domain.",
        correct: false,
        why: "Referer is not authentication. Anyone can send the header.",
      },
      {
        id: "c",
        text: "Create a second OAI. Two identities override Principal *.",
        correct: false,
        why: "Allows are unioned. Another OAI does not cancel Principal *.",
      },
    ],
  },
  {
    id: "TRAP-06",
    title: "CloudTrail vs Config vs Security Hub",
    columns: [
      {
        name: "CloudTrail",
        points: [
          "API history: who, when, from where, and which parameters.",
          "Management events are control plane. Data events cover GetObject and similar calls.",
          "Not a configuration compliance engine.",
        ],
      },
      {
        name: "AWS Config",
        points: [
          "Configuration items over time, plus rules and conformance packs.",
          "Answers what the resource looked like, not the full API transcript.",
          "Organization aggregator is the multi-account view.",
        ],
      },
      {
        name: "Security Hub",
        points: [
          "Aggregates findings from GuardDuty, Inspector, Macie, Config, and others.",
          "Standards such as FSBP score controls. It does not replace the trail.",
          "Delegated admin collects members into one queue.",
        ],
      },
    ],
    rule: "Who changed it is CloudTrail. Whether it is still wrong is Config. Where the failed control shows up next to the GuardDuty finding is Security Hub.",
    scenario:
      "You need the principal that called PutBucketPolicy yesterday, and a running check that the bucket does not become public again. Which two services do you wire up?",
    options: [
      {
        id: "a",
        text: "CloudTrail for the API identity, and a Config rule for public bucket settings.",
        correct: true,
        why: "Those are the system of record for the two questions. Security Hub can display the Config failure, but it is not the recorder.",
      },
      {
        id: "b",
        text: "Security Hub instead of CloudTrail, because a control includes the actor.",
        correct: false,
        why: "The actor and source IP are in the trail. A control finding does not replace that event.",
      },
      {
        id: "c",
        text: "Macie for the API call and Inspector for the bucket policy.",
        correct: false,
        why: "Neither service records PutBucketPolicy or evaluates bucket public access as its job.",
      },
    ],
  },
  {
    id: "TRAP-07",
    title: "WAF vs Shield Advanced vs Network Firewall",
    columns: [
      {
        name: "AWS WAF",
        points: [
          "Layer 7 rules on CloudFront, ALB, API Gateway, or AppSync.",
          "Managed rule groups, bot control, and rate-based rules.",
          "Does not sit on a NAT gateway or an NLB.",
        ],
      },
      {
        name: "Shield Advanced",
        points: [
          "DDoS protection and cost protection for resources you enroll, such as CloudFront, ALB, and EIPs.",
          "Access to the Shield Response Team during a large attack.",
          "Not a SQL-injection rule set. Shield Standard is already on for everyone.",
        ],
      },
      {
        name: "Network Firewall",
        points: [
          "VPC egress and east-west inspection, domain lists, and Suricata rules.",
          "Lives in a firewall subnet and must be in the route table.",
          "Does not replace WAF on a public HTTP app.",
        ],
      },
    ],
    rule: "HTTP application attacks at the edge are WAF. Volumetric DDoS and attack-cost protection are Shield Advanced. Outbound domain control from a private subnet is Network Firewall. A design often needs more than one.",
    scenario:
      "Private workloads exfiltrate data to arbitrary HTTPS domains over a NAT gateway. Separately, the public site needs a managed OWASP rule set. Which controls match?",
    options: [
      {
        id: "a",
        text: "Network Firewall on the egress path, and AWS WAF on CloudFront or the ALB.",
        correct: true,
        why: "Those are different paths. One control cannot see both the NAT flows and the public HTTP requests.",
      },
      {
        id: "b",
        text: "Shield Advanced only. It includes the OWASP rules and the domain allow list.",
        correct: false,
        why: "Shield Advanced does not provide WAF managed rules or a VPC domain list. WAF is a separate service you can subscribe alongside it.",
      },
      {
        id: "c",
        text: "One WAFv2 web ACL associated with the NAT gateway.",
        correct: false,
        why: "WAF cannot associate with NAT, and it would still miss nothing about the public site if that is where you meant to put it.",
      },
    ],
  },
  {
    id: "TRAP-08",
    title: "S3 encryption choices",
    columns: [
      {
        name: "SSE-S3",
        points: [
          "Amazon S3 owns and manages the AES-256 keys; new uploads receive this baseline server-side encryption automatically.",
          "Request it explicitly with x-amz-server-side-encryption: AES256, or set it as the bucket default.",
          "It has no customer KMS key policy, grant, or KMS API authorization step and produces no KMS API audit event.",
          "S3 receives the plaintext over TLS and encrypts it at the service boundary; use CloudTrail data events to audit object API calls.",
        ],
      },
      {
        name: "SSE-KMS",
        points: [
          "S3 encrypts each object with a data key protected by an AWS KMS key; a customer managed key gives policy, rotation, and disable controls.",
          "Use x-amz-server-side-encryption: aws:kms and, when needed, x-amz-server-side-encryption-aws-kms-key-id.",
          "For a customer managed key, uploads need kms:GenerateDataKey and downloads need kms:Decrypt in addition to S3 authorization.",
          "KMS requests are visible in CloudTrail; an S3 Bucket Key can reduce KMS request volume for ordinary SSE-KMS.",
          "Encryption is server-side, so plaintext still reaches S3 before encryption and the KMS key must be in the bucket's Region.",
        ],
      },
      {
        name: "SSE-C",
        points: [
          "The customer owns the key material and supplies it on every PUT and GET; S3 does not store the key.",
          "Requests carry the customer algorithm, key, and key-MD5 headers, and S3 rejects SSE-C over HTTP, so HTTPS is mandatory.",
          "Losing the object-to-key mapping loses the data; the customer also owns rotation and secure key distribution.",
          "KMS policies and KMS CloudTrail events do not apply because AWS KMS is not involved.",
          "S3 performs the encryption, so SSE-C is not client-side encryption and plaintext enters the S3 service boundary.",
        ],
      },
      {
        name: "DSSE-KMS",
        points: [
          "S3 applies two independent AES-256 layers: one uses a KMS-generated data key and one uses a separate S3-managed key.",
          "Request it with x-amz-server-side-encryption: aws:kms:dsse and authorize the KMS key as required for S3 use.",
          "It targets compliance requirements for dual-layer encryption and adds KMS cost, processing, and latency versus SSE-KMS.",
          "S3 Bucket Keys do not support DSSE-KMS; do not promise Bucket Key cost reduction in this design.",
          "Both layers are server-side, so DSSE-KMS does not keep plaintext outside S3.",
        ],
      },
      {
        name: "Client-side encryption",
        points: [
          "The application encrypts before PutObject, so only ciphertext crosses the S3 service boundary.",
          "The customer owns the client library, envelope format, key lifecycle, recovery, and decryption path.",
          "If the client calls KMS, that caller needs KMS authorization and those client KMS calls appear in CloudTrail.",
          "S3 cannot inspect the original plaintext; server-side encryption can still protect the uploaded ciphertext at rest.",
        ],
      },
    ],
    rule: "Choose first by the required plaintext boundary, then by key custody and audit needs. SSE-S3 is the managed baseline, SSE-KMS adds KMS control and audit, SSE-C supplies a customer key to S3, DSSE-KMS satisfies dual-layer mandates, and only client-side encryption keeps plaintext out of S3.",
    scenario:
      "A regulator requires two independent encryption layers for S3 objects, a customer managed KMS key, and centralized KMS audit without changing the uploader. The architect also proposes an S3 Bucket Key to cut KMS calls. What should you approve?",
    options: [
      {
        id: "a",
        text: "Use DSSE-KMS with the customer managed KMS key, and remove the S3 Bucket Key assumption.",
        correct: true,
        why: "DSSE-KMS supplies two server-side layers and KMS audit, but S3 Bucket Keys are not supported with it.",
      },
      {
        id: "b",
        text: "Use SSE-KMS with an S3 Bucket Key because each KMS call creates a second encryption layer.",
        correct: false,
        why: "A Bucket Key reduces KMS calls; it does not turn single-layer SSE-KMS into dual-layer encryption.",
      },
      {
        id: "c",
        text: "Use SSE-C because a customer-provided key automatically creates two server-side layers.",
        correct: false,
        why: "SSE-C uses customer-supplied key material for one server-side scheme and does not use KMS audit or DSSE layers.",
      },
      {
        id: "d",
        text: "Use client-side encryption only and let S3 inspect the plaintext for compliance.",
        correct: false,
        why: "Client-side encryption keeps plaintext from S3, but it requires uploader changes and does not itself provide the requested DSSE-KMS design.",
      },
    ],
  },
  {
    id: "TRAP-09",
    title: "AWS KMS standard key store vs custom key stores",
    columns: [
      {
        name: "AWS KMS standard key store",
        points: [
          "Applications and integrated AWS services use the normal KMS APIs, key policies, grants, aliases, and CloudTrail records.",
          "AWS KMS generates and protects KMS key material in its managed FIPS-validated HSM fleet; that KMS key material never leaves the HSMs unencrypted.",
          "AWS operates, scales, patches, and replicates the infrastructure, giving the highest throughput, lowest latency, and a KMS availability SLA.",
          "The customer controls logical use and lifecycle through policies and APIs, but does not own the underlying HSMs.",
          "This is the default choice for most workloads, including high-volume AWS service encryption.",
        ],
      },
      {
        name: "AWS CloudHSM custom key store",
        points: [
          "KMS requests use familiar KMS APIs and compatible AWS service integrations, then KMS forwards cryptographic operations to the custom store.",
          "Keys are generated, stored, and used in a single-tenant AWS CloudHSM cluster that the customer owns and administers.",
          "The customer controls the cluster and can disconnect the store, but the design does not expose raw key bytes from non-exportable HSM keys.",
          "Availability, durability, backups, cluster capacity, and performance are customer responsibilities; throughput is lower and latency higher than the standard store.",
          "Use it for an explicit single-tenant HSM requirement inside AWS, not as a general security upgrade.",
        ],
      },
      {
        name: "External Key Store (XKS)",
        points: [
          "KMS remains the API front door for compatible integrations, but sends cryptographic requests through a customer-operated XKS proxy.",
          "The external backing key material stays in a key manager or HSM outside AWS, under the external custodian's control.",
          "The customer can deny use externally, but also owns proxy, network, HSM, scaling, durability, and incident operations.",
          "XKS has the lowest throughput and highest latency, depends on the external path, and has no KMS availability SLA for the custom store.",
          "Choose it only for an explicit, unchangeable regulatory requirement that key material remain outside AWS.",
        ],
      },
    ],
    rule: "Start with the standard key store. Move to a CloudHSM custom key store only for customer-operated single-tenant HSM custody in AWS, and accept the operational burden. Use XKS only when external key custody is a hard regulatory condition that outweighs its latency and availability risk.",
    scenario:
      "A regulated low-volume database may use KMS-integrated encryption, but its governing authority will not allow the backing key material anywhere inside AWS. The company can operate an external HSM and redundant proxy. Which design meets the stated custody rule?",
    options: [
      {
        id: "a",
        text: "Use an External Key Store through its XKS proxy and engineer the external path for failure.",
        correct: true,
        why: "XKS preserves the KMS API integration while the backing key stays outside AWS; the company accepts availability and latency ownership.",
      },
      {
        id: "b",
        text: "Import key material into the KMS standard key store and delete the external copy.",
        correct: false,
        why: "Imported material is protected by KMS after import, but it is present inside AWS and therefore fails the explicit custody boundary.",
      },
      {
        id: "c",
        text: "Use a CloudHSM custom key store because a customer-owned CloudHSM cluster is outside AWS.",
        correct: false,
        why: "A CloudHSM cluster is customer controlled and single tenant, but it is hosted inside AWS.",
      },
      {
        id: "d",
        text: "Use the standard key store because every KMS key lets the customer retrieve its raw key bytes.",
        correct: false,
        why: "KMS does not provide raw plaintext key material; policies control use but do not satisfy an outside-AWS key-location mandate.",
      },
    ],
  },
  {
    id: "TRAP-10",
    title: "AWS Config Rules vs CloudTrail Lake vs Security Hub CSPM",
    columns: [
      {
        name: "AWS Config Rules",
        points: [
          "Config records supported resource configuration items and relationships, providing current state and a configuration timeline.",
          "Managed or custom rules evaluate that state on configuration changes or a schedule and mark resources compliant or noncompliant.",
          "A configuration item can show that a setting changed, but it is not the complete API event and is not the primary source for actor or source-IP attribution.",
          "Rules can attach Systems Manager Automation remediation; conformance packs and aggregators organize checks across accounts and Regions.",
          "Use Config when the question asks whether a resource is still misconfigured or what its configuration used to be.",
        ],
      },
      {
        name: "CloudTrail Lake",
        points: [
          "Event data stores retain selected management, data, network activity, Insights, or other supported event categories for analysis.",
          "SQL queries can search and correlate event fields across long retention periods, accounts, and Regions in an organization store.",
          "CloudTrail events provide actor identity, event time, source IP, API name, request parameters, and response details when recorded.",
          "Lake is an audit and investigation store; a query does not continuously evaluate resource compliance or repair a setting.",
          "Use it for API sequence analysis and attribution beyond the limited account-and-Region event history lookup.",
        ],
      },
      {
        name: "Security Hub CSPM",
        points: [
          "Security Hub CSPM evaluates security standards and aggregates normalized findings from controls and integrated security products.",
          "It provides posture scores, finding workflow, and centralized multi-account and multi-Region visibility through delegated administration.",
          "A failed control summarizes the posture problem; it does not replace configuration history or the underlying CloudTrail actor record.",
          "Automation rules can update finding fields, while EventBridge with Lambda or Systems Manager can drive actual remediation.",
          "Use it as the prioritized posture and findings layer, not as the raw API event store.",
        ],
      },
    ],
    rule: "Use Config Rules for resource state and recurring compliance, CloudTrail Lake for stored API activity and actor attribution, and Security Hub CSPM for standards-based posture and finding aggregation. Remediation must be wired to Config remediation or an event-driven action; none of these labels alone proves a resource was fixed.",
    scenario:
      "An investigator must run SQL across 18 months of organization activity to find AssumeRole sessions that later called DisableKey, including each principal and source IP. Which service is the primary evidence store?",
    options: [
      {
        id: "a",
        text: "CloudTrail Lake with an organization event data store containing the relevant management events.",
        correct: true,
        why: "Lake retains and queries the API events needed to correlate role sessions, callers, source IPs, and DisableKey operations.",
      },
      {
        id: "b",
        text: "AWS Config Rules because each rule stores the complete caller session for every key API.",
        correct: false,
        why: "Config evaluates and timelines resource configuration; it does not store the complete actor-level API sequence.",
      },
      {
        id: "c",
        text: "Security Hub CSPM because a posture score contains all raw CloudTrail parameters.",
        correct: false,
        why: "Security Hub CSPM aggregates controls and findings, but its score is not a queryable archive of raw API activity.",
      },
    ],
  },
  {
    id: "TRAP-11",
    title: "Session Manager vs EC2 Instance Connect paths",
    columns: [
      {
        name: "Systems Manager Session Manager",
        points: [
          "SSM Agent and an instance role establish an outbound TLS management channel to Systems Manager endpoints; no inbound SSH port, public IP, or bastion is required.",
          "IAM controls StartSession, and private instances can use Systems Manager VPC endpoints when they have no internet egress.",
          "Standard interactive shell commands and output can be sent to CloudWatch Logs or S3 when session preferences and prerequisites enable it.",
          "Session Manager can also tunnel SSH or arbitrary ports, but it cannot log session content for SSH or port-forwarding sessions because it sees only the tunnel.",
          "CloudTrail records Session Manager API activity, which is connection metadata rather than a substitute for standard-shell content logs.",
        ],
      },
      {
        name: "EC2 Instance Connect",
        points: [
          "IAM authorizes SendSSHPublicKey, which places a one-time SSH public key in instance metadata for 60 seconds.",
          "The instance needs EC2 Instance Connect support, while the client still proves possession of the private key and names a valid operating-system user.",
          "EIC does not create a network path; the client still needs IP reachability and the instance security group must allow inbound SSH.",
          "It replaces durable key distribution, not identity authorization: restrict the IAM action, target instance, and allowed OS user.",
          "CloudTrail can audit the key-push API, but EIC does not record SSH commands or shell output.",
        ],
      },
      {
        name: "EC2 Instance Connect Endpoint",
        points: [
          "An endpoint in the VPC supplies a managed private TCP path to an instance private IP without a public IP or bastion.",
          "IAM authorizes opening the tunnel, but the endpoint is not a host credential; use an EIC ephemeral key or existing SSH or RDP credentials.",
          "The target does not need SSM Agent or an outbound management channel merely to use the endpoint.",
          "Security groups must still permit the target port, such as SSH 22 or RDP 3389, from the endpoint path; the port is private, not eliminated.",
          "It provides reachability rather than command-content logging and can tunnel protocols supported by the endpoint workflow.",
        ],
      },
    ],
    rule: "Choose Session Manager when you want agent-based access with no inbound admin port and, for a standard shell, command-content logs. Choose EIC to avoid persistent SSH public keys when normal SSH reachability already exists. Add an EIC Endpoint when that SSH or RDP path must stay private, while retaining both IAM and host authentication.",
    scenario:
      "Private Linux instances must have no inbound port 22, and auditors require command and output capture for administrator shells. The VPC can reach Systems Manager through interface endpoints. Which access pattern fits?",
    options: [
      {
        id: "a",
        text: "Use standard Session Manager shell sessions with S3 or CloudWatch Logs session logging enabled.",
        correct: true,
        why: "The agent uses an outbound channel, so port 22 stays closed, and standard shell content can be captured when logging is configured.",
      },
      {
        id: "b",
        text: "Tunnel SSH through Session Manager and rely on Session Manager to record every SSH command.",
        correct: false,
        why: "The tunnel avoids inbound SSH, but Session Manager cannot log the encrypted SSH session content.",
      },
      {
        id: "c",
        text: "Use an EC2 Instance Connect Endpoint and remove every inbound SSH rule from the instance.",
        correct: false,
        why: "The endpoint keeps the path private but still needs security-group access to port 22 and does not capture shell commands.",
      },
      {
        id: "d",
        text: "Use EC2 Instance Connect alone; its one-time key creates private reachability and command logs.",
        correct: false,
        why: "EIC only delivers the ephemeral public key. It supplies neither a private network path nor SSH content logging.",
      },
    ],
  },
  {
    id: "TRAP-12",
    title: "Security Groups vs NACLs vs AWS Network Firewall",
    columns: [
      {
        name: "Security Groups",
        points: [
          "Stateful allow-only rules attach to elastic network interfaces and supported resources; security groups do not contain deny rules.",
          "All applicable rules are combined rather than processed by number, so rule order does not create a first-match result.",
          "Return traffic for an allowed connection is automatically allowed regardless of a missing reciprocal rule.",
          "Rules match protocol, port, and CIDR or security-group references, not domain names, Suricata signatures, or application payloads.",
          "Use them as the primary resource-level reachability control.",
        ],
      },
      {
        name: "Network ACLs",
        points: [
          "A NACL is a stateless subnet-boundary filter with separate inbound and outbound rule lists.",
          "Numbered rules are evaluated from lowest to highest, the first match wins, and both explicit allow and deny actions are available.",
          "Return traffic must match a rule in the opposite direction, which often requires the appropriate ephemeral-port range.",
          "A NACL matches network fields such as CIDR, protocol, and port; it cannot inspect domains or packet payloads.",
          "Use it as a coarse subnet guardrail, not as a stateful application inspection engine.",
        ],
      },
      {
        name: "AWS Network Firewall",
        points: [
          "Managed firewall endpoints apply stateless rules and stateful Suricata-compatible inspection to routed VPC or transit traffic.",
          "Stateful domain-list rules can match HTTP host names or TLS SNI; encrypted application payload remains opaque unless TLS inspection is configured.",
          "Rules can pass, drop, reject, or alert according to the configured rule-group and evaluation mode.",
          "Traffic must be routed through firewall endpoints, typically in dedicated subnets, and both directions need a symmetric inspection path.",
          "Use it for centralized domain, protocol, and signature inspection beyond security-group and NACL fields.",
        ],
      },
    ],
    rule: "Use security groups for stateful resource reachability and NACLs for ordered stateless subnet guardrails. Use Network Firewall only when the requirement needs routed, centralized domain or Suricata inspection, and verify route symmetry; deploying an endpoint without inserting it in the path inspects nothing.",
    scenario:
      "Several application VPCs connect through a transit inspection VPC. Security must drop a known exploit byte pattern in an unencrypted legacy protocol and keep both directions of each flow under stateful inspection. What should enforce it?",
    options: [
      {
        id: "a",
        text: "Route both directions through AWS Network Firewall endpoints and deploy an appropriate stateful Suricata rule.",
        correct: true,
        why: "Network Firewall can inspect the protocol content and flow state, but only when symmetric routes place the traffic through its endpoints.",
      },
      {
        id: "b",
        text: "Add a deny rule containing the byte pattern to each security group.",
        correct: false,
        why: "Security groups have allow rules only and cannot match payload bytes.",
      },
      {
        id: "c",
        text: "Put one inbound NACL deny on the inspection subnet; its state table will cover return traffic.",
        correct: false,
        why: "NACLs are stateless, cannot inspect the payload pattern, and require separate return-path rules.",
      },
    ],
  },
  {
    id: "TRAP-13",
    title: "Cognito User Pools vs Identity Pools vs IAM Identity Center",
    columns: [
      {
        name: "Cognito User Pools",
        points: [
          "A user pool is an application user directory and authentication service for sign-up, sign-in, recovery, MFA, and federation.",
          "Successful authentication returns ID, access, and refresh tokens for the application and its APIs.",
          "OAuth 2.0 and OIDC features, a managed login experience, and social or enterprise identity providers support customer-facing apps.",
          "User-pool JWTs are not AWS access keys and do not by themselves authorize direct S3 or DynamoDB API calls.",
          "A user pool token can be an identity provider input to an identity pool when the app also needs AWS credentials.",
        ],
      },
      {
        name: "Cognito Identity Pools",
        points: [
          "An identity pool accepts trusted login tokens from user pools and other providers, and can optionally support guest identities.",
          "It exchanges the identity for temporary, scoped AWS credentials associated with IAM roles.",
          "Role mappings and policy conditions can separate authenticated users, groups, tenants, or guests for direct AWS service access.",
          "It is a federation and credential broker, not the primary username-and-password directory or token-issuing login service.",
          "Combine it with a user pool when app users need both application tokens and temporary AWS credentials.",
        ],
      },
      {
        name: "IAM Identity Center",
        points: [
          "IAM Identity Center manages workforce access to multiple AWS accounts and assigned business applications.",
          "It can use its own directory or an external identity source such as an enterprise IdP or Active Directory.",
          "Permission sets provision IAM roles into AWS accounts, and the AWS access portal or CLI provides short-lived workforce credentials.",
          "It is not a customer-app user directory and does not replace Cognito tokens or identity-pool role mapping for app users.",
          "Keep workforce administration in Identity Center even when the same company separately uses Cognito for its customers.",
        ],
      },
    ],
    rule: "Use a user pool to authenticate application users and issue app tokens. Add an identity pool only when those users need temporary AWS credentials for direct service calls. Use IAM Identity Center for employees and contractors who need centrally assigned access to AWS accounts or workforce applications.",
    scenario:
      "Customers sign in to a mobile app with email and MFA, call an OIDC-protected API, and upload only to their own S3 prefix using short-lived AWS credentials. Which combination fits?",
    options: [
      {
        id: "a",
        text: "Use a Cognito user pool for sign-in and tokens, then an identity pool with scoped IAM role mappings for S3 credentials.",
        correct: true,
        why: "The user pool handles application authentication, while the identity pool exchanges the trusted token for restricted temporary AWS credentials.",
      },
      {
        id: "b",
        text: "Use a user pool alone because every user-pool access token is also an AWS access key.",
        correct: false,
        why: "User-pool JWTs authorize app APIs; they are not SigV4 credentials for direct S3 access.",
      },
      {
        id: "c",
        text: "Use an identity pool alone as the email-and-password directory and OIDC token issuer.",
        correct: false,
        why: "An identity pool brokers identities into AWS credentials; it does not provide the requested customer directory and login token service.",
      },
      {
        id: "d",
        text: "Put every customer in IAM Identity Center and assign an account permission set.",
        correct: false,
        why: "Identity Center targets workforce account and application access, not consumer sign-up or per-user mobile-app credentials.",
      },
    ],
  },
  {
    id: "TRAP-14",
    title: "DNS Firewall vs Traffic Mirroring vs VPC Flow Logs",
    columns: [
      {
        name: "Route 53 Resolver DNS Firewall",
        points: [
          "DNS Firewall evaluates DNS queries sent through the VPC Route 53 Resolver against prioritized domain lists and advanced protections.",
          "Rule actions can allow, block, or alert; BLOCK is preventive because it stops the matching DNS resolution.",
          "Firewall rule groups associate with VPCs, while Resolver query logging separately supplies detailed DNS query telemetry.",
          "It filters domain lookups, not arbitrary IP traffic, packet payloads, hard-coded destinations, or DNS-over-HTTPS that bypasses the VPC resolver.",
          "Use it when the control objective is domain-based DNS egress policy before a connection is made.",
        ],
      },
      {
        name: "VPC Traffic Mirroring",
        points: [
          "A mirror session copies selected packets from supported ENIs through a filter to a monitoring appliance target.",
          "The appliance can inspect packet headers and captured payload bytes; encrypted application content remains encrypted unless decrypted elsewhere.",
          "Mirroring is out of band, so the copied traffic can support IDS and forensics but does not itself block the original flow.",
          "Session filters and packet truncation control what is copied, and the mirrored stream adds bandwidth and appliance cost.",
          "Use it when a network analysis tool needs packet copies rather than summarized flow metadata.",
        ],
      },
      {
        name: "VPC Flow Logs",
        points: [
          "Flow Logs emit metadata such as source, destination, ports, protocol, bytes, packets, timestamps, and ACCEPT or REJECT action.",
          "They can be enabled at VPC, subnet, or ENI scope and delivered to CloudWatch Logs, S3, or Data Firehose.",
          "A flow record is not a packet capture and contains no application payload or DNS domain name from inside a query.",
          "Collection and delivery are detective and can be delayed; Flow Logs do not allow or deny traffic.",
          "Use them for connection inventory, anomaly analysis, and reachability troubleshooting at scale.",
        ],
      },
    ],
    rule: "Block domain lookups with DNS Firewall, send packet copies to an IDS with Traffic Mirroring, and analyze connection metadata with Flow Logs. Add Resolver query logging when investigators need the queried names; neither mirrored packets nor flow records become a preventive control by themselves.",
    scenario:
      "Malware on private instances uses the normal VPC resolver to look up newly registered command domains. Security must stop listed domains before resolution and retain the queried names for investigation. What should they deploy?",
    options: [
      {
        id: "a",
        text: "Associate a Route 53 Resolver DNS Firewall rule group with BLOCK rules, and enable Resolver query logging for the VPC.",
        correct: true,
        why: "DNS Firewall prevents matching resolutions, while query logging records domain-level evidence for investigators.",
      },
      {
        id: "b",
        text: "Enable VPC Flow Logs and create a reject filter for each domain name.",
        correct: false,
        why: "Flow Logs contain connection metadata rather than queried domains and cannot reject traffic.",
      },
      {
        id: "c",
        text: "Mirror DNS packets to an IDS and rely on the mirror session to drop the original queries.",
        correct: false,
        why: "The IDS can inspect copied DNS packets, but Traffic Mirroring is out of band and does not block the source flow.",
      },
    ],
  },
  {
    id: "TRAP-15",
    title: "S3 Object Lock vs Glacier Vault Lock vs MFA Delete",
    columns: [
      {
        name: "S3 Object Lock governance mode",
        points: [
          "Object Lock applies WORM retention or legal holds to individual versions in a versioning-enabled S3 bucket.",
          "During governance retention, ordinary users cannot overwrite or permanently delete the protected version.",
          "A principal with s3:BypassGovernanceRetention can shorten or bypass retention when the request explicitly invokes the bypass.",
          "Retention can be extended, and governance mode suits controlled testing or policies that permit an authorized break-glass bypass.",
          "A delete marker can hide the current key, but the retained object version remains protected.",
        ],
      },
      {
        name: "S3 Object Lock compliance mode",
        points: [
          "Compliance mode provides WORM retention for an object version until its retain-until date.",
          "No principal, including the AWS account root user, can delete the protected version or reduce its retention period before expiry.",
          "The retention period can be extended, and a separate legal hold can protect a version without a fixed expiry date.",
          "It requires S3 Versioning and protects versions; it does not make every unprotected object in the account immutable.",
          "Choose it when regulation forbids even administrators from shortening the required retention window.",
        ],
      },
      {
        name: "Standalone Glacier Vault Lock",
        points: [
          "Vault Lock belongs to the original standalone Amazon Glacier vault service, not S3 Glacier storage classes in an S3 bucket.",
          "It enforces controls such as WORM retention through a vault-level Vault Lock policy over standalone Glacier archives.",
          "A 24-hour in-progress period allows validation; after the lock is completed, the Vault Lock policy cannot be changed or deleted.",
          "The standalone vault service has separate APIs and is now relevant to existing customers, while new S3 archive designs use S3 storage classes and Object Lock.",
          "Do not select Vault Lock merely because an S3 object's storage class contains the word Glacier.",
        ],
      },
      {
        name: "S3 Versioning and MFA Delete",
        points: [
          "Versioning preserves prior versions for recovery, but versioning alone is not WORM and authorized permanent version deletion remains possible.",
          "MFA Delete requires MFA to permanently delete a specific version or change the bucket's versioning state; an ordinary delete can still create a delete marker.",
          "Only the bucket owner's root user can enable MFA Delete, using the API or CLI rather than the S3 console.",
          "An authorized operation with valid MFA can still delete a version, so MFA Delete is not a fixed retention period or compliance lock.",
          "MFA Delete cannot be used with S3 Lifecycle configurations, which limits automated retention designs.",
        ],
      },
    ],
    rule: "Use S3 Object Lock compliance mode for an unshortenable S3 retention mandate and governance mode only when named administrators may bypass it. Treat standalone Glacier Vault Lock as a different legacy vault service. Use Versioning and MFA Delete for recovery and deletion friction, never as a WORM substitute.",
    scenario:
      "A financial-records bucket must retain each object version for seven years, and no administrator or root user may shorten retention or permanently delete a protected version during that period. Which control meets the requirement?",
    options: [
      {
        id: "a",
        text: "Enable S3 Object Lock compliance mode with a seven-year retention period on the versions.",
        correct: true,
        why: "Compliance mode prevents every principal, including root, from deleting the protected version or reducing retention before expiry.",
      },
      {
        id: "b",
        text: "Use Object Lock governance mode and grant administrators s3:BypassGovernanceRetention.",
        correct: false,
        why: "That permission creates the exact administrative bypass the requirement forbids.",
      },
      {
        id: "c",
        text: "Enable S3 Versioning with MFA Delete because MFA turns every version into immutable WORM data.",
        correct: false,
        why: "Versioning supports recovery and MFA adds friction, but a valid MFA-authorized request can still permanently delete a version.",
      },
      {
        id: "d",
        text: "Apply standalone Glacier Vault Lock directly to the S3 bucket after moving objects to S3 Glacier Deep Archive.",
        correct: false,
        why: "Standalone Glacier Vault Lock does not apply to S3 buckets or S3 Glacier storage classes; S3 Object Lock is the S3 control.",
      },
    ],
  },
];
