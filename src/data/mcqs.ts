import type { Mcq } from "../types/content";

export const mcqs: Mcq[] = [
  {
    id: "MCQ-01",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["GuardDuty", "EC2", "IAM"],
    select: 1,
    prompt:
      "GuardDuty reports UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS for i-0ab9988776655. CloudTrail shows sts:AssumeRole from 203.0.113.77 using that instance role. The application is still running. Which action should you take first?",
    options: [
      {
        id: "A",
        text: "Terminate the instance so the metadata service stops, then rebuild it from the launch template.",
        rationale:
          "The credentials have already left the instance. Termination destroys local evidence and does not revoke the temporary credentials or the downstream role session.",
      },
      {
        id: "B",
        text: "Attach an explicit deny on the instance role for the abused actions, isolate the instance with a forensic security group, and snapshot the volume before you rebuild.",
        rationale:
          "A deny on the role takes effect for the stolen temporary credentials. Isolation and a snapshot preserve evidence while you move to IMDSv2.",
      },
      {
        id: "C",
        text: "Wait for the instance-role credentials to expire, then mark the finding resolved.",
        rationale:
          "The credentials remain valid until expiration, and the AssumeRole session in the other account has its own lifetime. Waiting is not containment.",
      },
      {
        id: "D",
        text: "Disable GuardDuty so the finding cannot be exported, and rotate the account root password.",
        rationale:
          "Disabling the detector hides the next event. Root is not the principal in this finding.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-02",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["IAM", "CloudTrail"],
    select: 2,
    prompt:
      "An access key for user payments-ops was used from 198.51.100.14 to create a second access key and to call iam:AttachUserPolicy. Which TWO actions belong in the first containment window?",
    options: [
      {
        id: "A",
        text: "Deactivate both access keys for payments-ops and attach a policy that denies all actions for that user.",
        rationale:
          "Deactivation kills the long-lived keys. A deny covers any session that is still live while you investigate what the new key did.",
      },
      {
        id: "B",
        text: "Delete the CloudTrail trail so the exposed key cannot read the investigation notes in the logs.",
        rationale:
          "Deleting the trail removes the evidence you need and is the same anti-forensic step seen in credential incidents.",
      },
      {
        id: "C",
        text: "Review CloudTrail for every event that used either key, including new users, roles, and trails, before you delete those resources.",
        rationale:
          "The second key is a persistence mechanism. You need the list of what it created before you start deleting, or you will miss a backdoor.",
      },
      {
        id: "D",
        text: "Create a new access key for the same user and email it to the on-call alias so the application keeps working.",
        rationale:
          "A new key on an identity you have not cleaned up continues the exposure. Restore the application with a scoped role after containment.",
      },
      {
        id: "E",
        text: "Turn off MFA for the account so investigators can share the console password.",
        rationale:
          "Sharing a console password and removing MFA widens the incident. Investigators use their own identities.",
      },
    ],
    correct: ["A", "C"],
  },
  {
    id: "MCQ-03",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["KMS", "EventBridge"],
    select: 1,
    prompt:
      "CloudTrail shows ScheduleKeyDeletion and DisableKey against alias/payments-data. The key origin is AWS_KMS and the deletion date is seven days away. Decrypt is failing. Which recovery preserves the existing ciphertext?",
    options: [
      {
        id: "A",
        text: "Create a new CMK, move alias/payments-data to it, and let the old key delete on schedule.",
        rationale:
          "Existing ciphertext is tied to the original key. A new key under the same alias does not decrypt it.",
      },
      {
        id: "B",
        text: "Call CancelKeyDeletion, call EnableKey, and restore the previous key policy. Then deny the caller the destructive KMS actions.",
        rationale:
          "The waiting period is still open, so cancellation and enablement restore the original key. The policy restore removes the attacker as the only admin.",
      },
      {
        id: "C",
        text: "Enable automatic key rotation. Rotation rewrites every object under a new key id immediately.",
        rationale:
          "Automatic rotation changes future key material for the same key id over time. It does not cancel a deletion schedule and it does not rewrite objects by itself.",
      },
      {
        id: "D",
        text: "Delete the key now so the scheduled deletion cannot be edited by the attacker.",
        rationale:
          "Completing deletion is the data-loss event. The response is to cancel it, not to hurry it.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-04",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["GuardDuty", "EventBridge", "Lambda"],
    select: 1,
    prompt:
      "High-severity GuardDuty findings must isolate the affected security group within one minute and open a ticket. Which design meets that?",
    options: [
      {
        id: "A",
        text: "A weekly Athena query over the CloudTrail bucket that emails a CSV.",
        rationale:
          "A weekly query is a hunt. It is not a one-minute response.",
      },
      {
        id: "B",
        text: "An EventBridge rule matching GuardDuty findings with severity 7 or higher, targeting a Lambda function that quarantines the security group and notifies the incident channel.",
        rationale:
          "GuardDuty publishes findings to EventBridge as they are produced. That is the event-driven containment path.",
      },
      {
        id: "C",
        text: "A Security Hub custom insight that an analyst opens each Monday.",
        rationale:
          "Insights are a review tool. They are not an automatic isolate action.",
      },
      {
        id: "D",
        text: "A CloudWatch dashboard of the GuardDuty finding count, with no alarm.",
        rationale:
          "A dashboard does not invoke a response and may not even be watched.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-05",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudTrail", "S3", "KMS"],
    select: 1,
    prompt:
      "Member account administrators have been calling cloudtrail:StopLogging and deleting objects from the account log bucket. Which design keeps an API history they cannot erase?",
    options: [
      {
        id: "A",
        text: "Turn on a one-region trail in each member account and store the logs in a bucket in that same account.",
        rationale:
          "The member administrator can stop that trail and delete that bucket. This is the design that already failed.",
      },
      {
        id: "B",
        text: "Create an organization trail that delivers to an Object Lock bucket in a log-archive account, encrypt it with a KMS key the members do not administer, enable log file validation, and deny StopLogging and DeleteTrail with an SCP.",
        rationale:
          "The org trail, a separate account, Object Lock, and an SCP are independent controls. A member admin does not get to delete that history.",
      },
      {
        id: "C",
        text: "Send only CloudWatch metrics, and turn CloudTrail off to reduce cost.",
        rationale:
          "Metrics do not preserve identity, source IP, or request parameters. Turning the trail off is the attack.",
      },
      {
        id: "D",
        text: "Rely on AWS Config configuration items as the only record of API calls.",
        rationale:
          "Config records resource state. It is not an API audit log and it will miss calls that do not change a recorded resource.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-06",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudTrail", "S3", "Macie"],
    select: 2,
    prompt:
      "You must investigate who downloaded payroll objects from s3://confidential-exports last Tuesday, and you must know whether those objects contain personal data. Which TWO services do you use?",
    options: [
      {
        id: "A",
        text: "CloudTrail data events for the bucket.",
        rationale:
          "Data events record GetObject with the principal, time, and key. Management events alone will not.",
      },
      {
        id: "B",
        text: "Amazon Macie for sensitive-data classification of the objects.",
        rationale:
          "Macie discovers personal data in S3. It does not record who called GetObject.",
      },
      {
        id: "C",
        text: "AWS Shield Advanced.",
        rationale:
          "Shield Advanced is a DDoS service. It does not classify objects or record S3 API identity.",
      },
      {
        id: "D",
        text: "Amazon Inspector EC2 assessment only.",
        rationale:
          "Inspector looks for vulnerabilities on compute and images. It does not answer either question about this bucket.",
      },
      {
        id: "E",
        text: "VPC Flow Logs alone.",
        rationale:
          "Flow logs show network tuples, not S3 object keys or data classification.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-07",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudTrail", "Config"],
    select: 1,
    prompt:
      "An auditor asks for the identity that changed a security group at 02:14Z and for the security group rules as they stood at 02:30Z. Which pairing is correct?",
    options: [
      {
        id: "A",
        text: "CloudTrail for the identity and the API call. AWS Config for the configuration item at 02:30Z.",
        rationale:
          "CloudTrail answers who did it. Config answers what the resource looked like over time.",
      },
      {
        id: "B",
        text: "AWS Config for the identity. CloudTrail for the configuration timeline.",
        rationale:
          "That reverses the two services. Config does not replace the API identity record.",
      },
      {
        id: "C",
        text: "Amazon Macie for both, because the security group is sensitive configuration.",
        rationale:
          "Macie classifies data in S3. It does not record security group history.",
      },
      {
        id: "D",
        text: "Security Hub alone, because a control failure includes the actor and the full before-image.",
        rationale:
          "Security Hub aggregates findings. The actor is in CloudTrail and the before-image is in Config.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-08",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudTrail", "CloudWatch"],
    select: 1,
    prompt:
      "Root console sign-in and cloudtrail:StopLogging must page the security channel within minutes. The organization trail already writes to CloudWatch Logs. What should you add?",
    options: [
      {
        id: "A",
        text: "A CloudWatch Logs metric filter for those events, bound to an alarm and a notification.",
        rationale:
          "The events are already in the log group. A metric filter turns them into an alarm without a second trail.",
      },
      {
        id: "B",
        text: "A new account-local trail with log file validation disabled, and no alarm.",
        rationale:
          "Another trail without an alarm does not page anyone, and disabling validation weakens integrity.",
      },
      {
        id: "C",
        text: "An Amazon Inspector assessment template scheduled weekly.",
        rationale:
          "Inspector does not watch CloudTrail management events.",
      },
      {
        id: "D",
        text: "S3 Inventory on the log bucket.",
        rationale:
          "Inventory lists objects. It does not parse events or page on root sign-in.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-09",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["EC2", "IAM"],
    select: 1,
    prompt:
      "A public web tier was exploited through SSRF against the instance metadata service. Metadata options show HttpTokens optional and HttpPutResponseHopLimit 2. Which change closes the metadata path?",
    options: [
      {
        id: "A",
        text: "Set HttpTokens to required and set the hop limit to 1. Add an SCP so new instances cannot launch with tokens optional.",
        rationale:
          "IMDSv2 requires a session token from a PUT. Hop limit 1 keeps that token on the instance. The SCP stops the launch template from drifting back.",
      },
      {
        id: "B",
        text: "Remove the instance profile and put the database password in the user-data script.",
        rationale:
          "User data is readable from the instance and often from the API. It is not a safer secret store, and it does not fix SSRF.",
      },
      {
        id: "C",
        text: "Open security group port 22 only to 203.0.113.0/24 so administrators can patch the app.",
        rationale:
          "The theft happened through the application port, not SSH. Narrowing SSH does not stop IMDSv1 SSRF.",
      },
      {
        id: "D",
        text: "Move the instance to a private subnet but leave HttpTokens optional, because private subnets cannot reach 169.254.169.254.",
        rationale:
          "The metadata address is link-local on the instance. A private subnet does not disable it.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-10",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["WAF", "CloudFront", "EC2"],
    select: 2,
    prompt:
      "You need AWS WAF managed rules and TLS for a public HTTPS application. The network team wants to keep a Network Load Balancer for static addresses. Which TWO statements are correct?",
    options: [
      {
        id: "A",
        text: "Associate the web ACL with CloudFront or with an Application Load Balancer. Do not associate it with the NLB.",
        rationale:
          "Those are supported WAF resources. An NLB is not.",
      },
      {
        id: "B",
        text: "An NLB TLS listener inspects HTTP paths, so WAF on the NLB is redundant.",
        rationale:
          "An NLB can terminate TLS and still does not understand HTTP. It is not a WAF stand-in.",
      },
      {
        id: "C",
        text: "You can put CloudFront in front of the NLB, attach WAF to the distribution, and keep the NLB for the origin.",
        rationale:
          "CloudFront is a valid WAF attachment and can use a load balancer as an origin. Static addressing and WAF are then both available.",
      },
      {
        id: "D",
        text: "AWS WAF on an NLB works if the certificate is in us-east-1.",
        rationale:
          "us-east-1 matters for CloudFront certificates. It does not make an NLB a valid web ACL association.",
      },
      {
        id: "E",
        text: "Shield Standard is the same control as a managed rule group for SQL injection.",
        rationale:
          "Shield Standard is automatic DDoS protection for the transport layers AWS provides. SQL injection rules are WAF.",
      },
    ],
    correct: ["A", "C"],
  },
  {
    id: "MCQ-11",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["Network Firewall", "VPC"],
    select: 1,
    prompt:
      "Instances in a private subnet have no public IP. The route table sends 0.0.0.0/0 to a NAT gateway and the security group allows TCP 443 to 0.0.0.0/0. You need a domain allow list. What should you deploy?",
    options: [
      {
        id: "A",
        text: "AWS Network Firewall in the egress route, with a domain allow list, and logs that show denied flows.",
        rationale:
          "Network Firewall is the VPC egress control for domain filtering. It must be in the route path, not only created.",
      },
      {
        id: "B",
        text: "AWS WAF associated with the NAT gateway.",
        rationale:
          "WAF does not associate with a NAT gateway and does not see arbitrary egress from instances.",
      },
      {
        id: "C",
        text: "Remove the NAT gateway and assign public IPs so the security group can list domain names.",
        rationale:
          "Security groups do not filter on DNS names. Public IPs add inbound exposure.",
      },
      {
        id: "D",
        text: "A stateless NACL that allows port 443 to 0.0.0.0/0.",
        rationale:
          "That NACL permits the same broad egress. It is not a domain list.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-12",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["CloudFront", "S3"],
    select: 1,
    prompt:
      "A CloudFront distribution uses a legacy origin access identity. The S3 bucket policy also allows Principal * to call s3:GetObject. Viewers can read objects by calling S3 directly. Which change closes the bypass?",
    options: [
      {
        id: "A",
        text: "Add a bucket policy Deny for any request whose Referer header is not the site hostname.",
        rationale:
          "Referer is attacker-controlled. It is not an origin access control.",
      },
      {
        id: "B",
        text: "Switch the origin to Origin Access Control and allow only the CloudFront service principal, conditioned on AWS:SourceArn for this distribution. Remove the Principal * allow.",
        rationale:
          "OAC with a source-ARN condition is the current way to make the bucket answer only that distribution.",
      },
      {
        id: "C",
        text: "Enable CloudFront access logs. Logging will block the direct S3 calls.",
        rationale:
          "Access logs record viewer requests that reached CloudFront. They do not change the bucket policy.",
      },
      {
        id: "D",
        text: "Move the distribution to a Network Load Balancer origin and keep the public bucket as a fallback.",
        rationale:
          "A fallback public bucket is the bypass. Changing the origin type does not remove Principal *.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-13",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM", "Lambda"],
    select: 1,
    prompt:
      "Developers need to deploy one known Lambda function. Their identity policy has lambda:* and iam:PassRole on *. They passed role/lambda-admin-exec, which has AdministratorAccess. Which policy change stops the escalation and still allows that deploy?",
    options: [
      {
        id: "A",
        text: "Remove the Lambda resource-based policy. Trust policies are what authorize PassRole.",
        rationale:
          "PassRole is authorized by the caller's identity policy. The role trust decides whether Lambda may assume the role, not which human may pass it.",
      },
      {
        id: "B",
        text: "Limit iam:PassRole to the known role ARN and require iam:PassedToService to be lambda.amazonaws.com. Remove AdministratorAccess from the execution role.",
        rationale:
          "The caller can no longer pass an arbitrary admin role, and the role they can pass is no longer an admin. The condition stops the role being passed to a different service.",
      },
      {
        id: "C",
        text: "Add AdministratorAccess to the developer users so the pipeline does not need PassRole.",
        rationale:
          "That grants the developers the privilege the incident escalated to. It is the opposite of the fix.",
      },
      {
        id: "D",
        text: "Deny sts:AssumeRole for lambda.amazonaws.com in the developers' policy.",
        rationale:
          "The developers are not assuming the execution role. Lambda is. Denying AssumeRole on the user does not remove iam:PassRole.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-14",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM", "Organizations"],
    select: 2,
    prompt:
      "A platform admin asks which TWO statements about SCPs and permissions boundaries are true.",
    options: [
      {
        id: "A",
        text: "An SCP can grant a member role permission that its identity policy does not allow.",
        rationale:
          "SCPs do not grant permissions. They only filter them.",
      },
      {
        id: "B",
        text: "An explicit deny in an SCP overrides an identity allow in a member account.",
        rationale:
          "Explicit deny wins. AdministratorAccess in the member does not beat the SCP.",
      },
      {
        id: "C",
        text: "A permissions boundary grants every action it lists, even when the identity policy does not allow those actions.",
        rationale:
          "A boundary is a ceiling. It does not grant. The identity policy still has to allow the action.",
      },
      {
        id: "D",
        text: "SCPs do not constrain users and roles in the management account.",
        rationale:
          "That is why the management account must not hold workloads. Guardrails apply to members.",
      },
      {
        id: "E",
        text: "A session policy can add permissions that the role's identity policy denies.",
        rationale:
          "A session policy can only reduce a session. It cannot override an explicit deny or add permissions the role lacks.",
      },
    ],
    correct: ["B", "D"],
  },
  {
    id: "MCQ-15",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["STS", "IAM"],
    select: 1,
    prompt:
      "Account 444455556666 has a role that trusts a specific role in a vendor account. You are worried the vendor's software can be coerced into assuming your role on behalf of someone else. Which trust-policy control is the standard mitigation?",
    options: [
      {
        id: "A",
        text: "An sts:ExternalId condition with a value the vendor generates uniquely for you and passes on every AssumeRole call.",
        rationale:
          "External ID is the confused-deputy control for cross-account AssumeRole. The vendor sends it and your trust policy requires it. It works because it is unique to each customer; AWS does not treat it as a secret.",
      },
      {
        id: "B",
        text: "Removing the vendor principal and allowing Principal * with a Referer condition.",
        rationale:
          "Principal * widens the trust. Referer is not an STS condition you should rely on for AssumeRole.",
      },
      {
        id: "C",
        text: "A permissions boundary on your account root.",
        rationale:
          "You do not attach a boundary to root to fix a vendor trust policy. Boundaries also do not apply this way.",
      },
      {
        id: "D",
        text: "Disabling CloudTrail in the vendor account.",
        rationale:
          "You cannot protect your role by turning off someone else's trail, and you should not turn off your own.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-16",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM"],
    select: 1,
    prompt:
      "User dev has an identity policy that allows iam:CreateUser and s3:*. A permissions boundary on dev allows only s3:GetObject and s3:ListBucket. There is no resource-based policy involved. dev calls iam:CreateUser. What is the result?",
    options: [
      {
        id: "A",
        text: "Explicit allow, because the identity policy allows iam:CreateUser.",
        rationale:
          "The identity allow is necessary and not sufficient. The boundary does not allow the action.",
      },
      {
        id: "B",
        text: "Implicit deny. The boundary does not grant iam:CreateUser, and effective identity permissions are the intersection.",
        rationale:
          "No applicable allow remains after the boundary is applied, and there is no explicit deny statement either. The decision is an implicit deny.",
      },
      {
        id: "C",
        text: "Explicit deny, because every omitted action in a boundary is stored as an explicit deny.",
        rationale:
          "An action the boundary simply does not allow is an implicit deny, not an explicit deny. An explicit deny is a statement with Effect Deny.",
      },
      {
        id: "D",
        text: "Allow, because a boundary replaces the identity policy.",
        rationale:
          "The boundary does not replace the identity policy and does not grant on its own.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-17",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS", "S3"],
    select: 1,
    prompt:
      "A bucket in account 444455556666 must use a customer managed key in account 111122223333. Writers in 444455556666 are denied kms:GenerateDataKey even though their IAM policy allows it. The key policy allows only the security account root. Which change fixes encryption with least privilege?",
    options: [
      {
        id: "A",
        text: "Add the writer role to the key policy for kms:GenerateDataKey and kms:Decrypt, limited with kms:ViaService to S3. Keep kms:ScheduleKeyDeletion off that role.",
        rationale:
          "The key policy must name the cross-account principal or the call never gets to the IAM allow. ViaService keeps the key tied to S3. Admin APIs stay behind.",
      },
      {
        id: "B",
        text: "Switch the bucket to SSE-S3. It uses the same customer managed key automatically.",
        rationale:
          "SSE-S3 uses an AWS-owned key. It does not use the CMK in 111122223333.",
      },
      {
        id: "C",
        text: "Grant the writer role kms:* on * in its IAM policy only. Do not change the key policy.",
        rationale:
          "A broader identity policy cannot authorize a key when the key policy does not allow that principal.",
      },
      {
        id: "D",
        text: "Make the key public with Principal * so every account can encrypt.",
        rationale:
          "Principal * on a KMS key is a serious data-exposure risk and is far wider than the one writer role.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-18",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS"],
    select: 2,
    prompt:
      "A customer managed key has imported key material that expires in ten days. The application encrypts regulated archives with it. Which TWO statements are correct?",
    options: [
      {
        id: "A",
        text: "When the material expires, AWS KMS deletes that material. Existing ciphertext cannot be decrypted until the same material is imported again.",
        rationale:
          "Expiration removes the material and leaves the key object. Recovery is reimport of the same bytes, which you must still have offline.",
      },
      {
        id: "B",
        text: "Automatic rotation of AWS-generated material covers imported keys, so the expiration date can be ignored.",
        rationale:
          "Imported material is not replaced by the automatic AWS-generated rotation schedule. You import material yourself.",
      },
      {
        id: "C",
        text: "You should alarm before the expiration and keep an offline copy of the material.",
        rationale:
          "Without the original material, expired imported keys leave ciphertext unreadable. An alarm is what gives you time to reimport.",
      },
      {
        id: "D",
        text: "ScheduleKeyDeletion and material expiration are the same API and both wait at least seven days.",
        rationale:
          "ScheduleKeyDeletion has a waiting period and deletes the key. Material expiration is separate and deletes the imported bytes on the ValidTo date.",
      },
      {
        id: "E",
        text: "You can export the AWS-stored copy of the imported material any time from the console if you lose the offline file.",
        rationale:
          "KMS does not let you export the material. If you lose the only copy, you cannot reimport it.",
      },
    ],
    correct: ["A", "C"],
  },
  {
    id: "MCQ-19",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS"],
    select: 1,
    prompt:
      "A six-hour partner job in another account needs kms:Decrypt on one key. You want to remove that access at the end of the job without editing the long-lived key policy. What should you use?",
    options: [
      {
        id: "A",
        text: "A KMS grant for Decrypt that you retire when the job ends.",
        rationale:
          "Grants are the revocable, least-privilege delegation. Retiring the grant removes the access without a key-policy deploy.",
      },
      {
        id: "B",
        text: "Add the partner account root to the key policy with kms:* and delete the key after the job.",
        rationale:
          "That gives the partner full key administration and then destroys the key everyone else uses.",
      },
      {
        id: "C",
        text: "A session policy on your own admin role. Session policies change the partner account's IAM.",
        rationale:
          "A session policy only limits the session that passes it. It does not grant the partner account anything.",
      },
      {
        id: "D",
        text: "An S3 bucket ACL granting READ to the partner. KMS will follow the ACL.",
        rationale:
          "An ACL does not authorize kms:Decrypt, and ACLs are not the KMS delegation tool.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-20",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["S3", "KMS"],
    select: 1,
    prompt:
      "A bucket policy denies s3:* when aws:SecureTransport is false. A role whose identity policy allows s3:GetObject calls the bucket over HTTP. What is the decision?",
    options: [
      {
        id: "A",
        text: "Explicit allow. The identity policy allows GetObject, and HTTP is inside the VPC.",
        rationale:
          "The identity allow loses to the bucket's explicit deny when the condition matches.",
      },
      {
        id: "B",
        text: "Explicit deny. The bucket policy's deny matches the request because SecureTransport is false.",
        rationale:
          "An explicit deny in the bucket policy ends evaluation. TLS is the condition, not whether the client is inside a VPC.",
      },
      {
        id: "C",
        text: "Implicit deny, because HTTP requests are not evaluated against bucket policies.",
        rationale:
          "The request is evaluated. The matching statement is Effect Deny, so the outcome is explicit.",
      },
      {
        id: "D",
        text: "Allow, because a deny condition can only be enforced by an SCP.",
        rationale:
          "Resource policies can explicit-deny. An SCP is not required for this control.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-21",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["GuardDuty", "Organizations"],
    select: 1,
    prompt:
      "GuardDuty is enabled only in the management account. New member accounts have no detector. Which design enrolls members, including accounts created next week, without running the detector console in the management account every day?",
    options: [
      {
        id: "A",
        text: "Register a security tooling account as the GuardDuty delegated administrator and turn on organization auto-enable.",
        rationale:
          "Delegated admin is the operating model. Auto-enable covers current and future member accounts.",
      },
      {
        id: "B",
        text: "Attach an SCP that allows guardduty:CreateDetector. The SCP will turn the detector on.",
        rationale:
          "SCPs do not grant permission and do not call APIs. An allow in an SCP enables nothing by itself.",
      },
      {
        id: "C",
        text: "Turn on GuardDuty in the management account. Members inherit the detector because SCPs do not apply to management.",
        rationale:
          "Members do not inherit the management detector. The SCP fact is true and does not enroll members.",
      },
      {
        id: "D",
        text: "Share the management account root credentials with each member so they can enable GuardDuty.",
        rationale:
          "Root credentials are not a delegation mechanism. Delegated admin exists so you never do this.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-22",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Organizations", "CloudTrail"],
    select: 1,
    prompt:
      "Member roles have AdministratorAccess and keep calling cloudtrail:StopLogging. You must stop that API and you must not remove AdministratorAccess from those roles this quarter. What works?",
    options: [
      {
        id: "A",
        text: "An SCP on the member OU that explicitly denies cloudtrail:StopLogging and cloudtrail:DeleteTrail.",
        rationale:
          "The SCP explicit deny wins against AdministratorAccess in member accounts. The identity policy can stay broad.",
      },
      {
        id: "B",
        text: "A permissions boundary that allows cloudtrail:StopLogging, attached to the management account root.",
        rationale:
          "A boundary does not attach to root that way, and an allow in a boundary would not deny the API.",
      },
      {
        id: "C",
        text: "Turn off CloudTrail so there is nothing to stop.",
        rationale:
          "That completes the action you are trying to prevent.",
      },
      {
        id: "D",
        text: "An S3 bucket policy on the application bucket. Bucket policies are evaluated as SCPs.",
        rationale:
          "A bucket policy is not an SCP and does not govern cloudtrail:StopLogging.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-23",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Security Hub", "Config", "CloudTrail"],
    select: 3,
    prompt:
      "You are designing the log and posture stack for an organization. Which THREE controls belong in the design?",
    options: [
      {
        id: "A",
        text: "An organization CloudTrail delivered to a log-archive account bucket with Object Lock.",
        rationale:
          "That is the API evidence plane members should not own or delete.",
      },
      {
        id: "B",
        text: "Security Hub delegated admin with findings aggregated from member accounts.",
        rationale:
          "Central findings are how you avoid logging into every account to see control failures.",
      },
      {
        id: "C",
        text: "AWS Config organization rules or conformance packs, with a configuration aggregator.",
        rationale:
          "Config is what evaluates resource state continuously. The aggregator is the single view.",
      },
      {
        id: "D",
        text: "Store the only copy of CloudTrail events in the management account and allow member admins to be the bucket owner.",
        rationale:
          "The management account is the wrong blast radius, and member ownership of the log bucket defeats the control.",
      },
      {
        id: "E",
        text: "Disable log file validation to save the cost of digest files.",
        rationale:
          "Digest files are how you detect tampering. Cost is not a reason to drop integrity.",
      },
      {
        id: "F",
        text: "Use Amazon Macie as the organization trail, because classification replaces API logging.",
        rationale:
          "Macie does not record the API history. It is not a trail.",
      },
    ],
    correct: ["A", "B", "C"],
  },
  {
    id: "MCQ-24",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["IAM", "Organizations"],
    select: 1,
    prompt:
      "The identity provider was unavailable last quarter and operators shared the root password from a ticket to recover. Which replacement matches least privilege and still works when the IdP is down?",
    options: [
      {
        id: "A",
        text: "A named break-glass role that requires hardware MFA, is alarmed on every assume, and is tested on a schedule. Root keeps its own MFA and has no access keys.",
        rationale:
          "Break-glass is a role you can audit and alert on. Root remains the last resort, not the shared application password.",
      },
      {
        id: "B",
        text: "Store the root password and an access key in the same repository as the application so any developer can recover.",
        rationale:
          "That multiplies the credential and puts an access key on root, which you should not create.",
      },
      {
        id: "C",
        text: "Attach AdministratorAccess to every developer and rely on CloudTrail after the fact.",
        rationale:
          "Standing admin for every developer is not break-glass. Detection without a limit is how the original incident grows.",
      },
      {
        id: "D",
        text: "Disable CloudTrail during IdP outages so failed sign-in events do not page anyone.",
        rationale:
          "An outage is when you most need the trail. Failed sign-ins are a signal, not noise to delete.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-25",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["EC2", "EBS", "Systems Manager"],
    select: 1,
    prompt:
      "An incident responder confirms that an EC2 instance at 10.20.4.18 is running fileless malware that keeps command data only in memory. The instance is still communicating with 203.0.113.91, and the legal team requires evidence preservation. Which response best contains the host without destroying the most volatile evidence?",
    options: [
      {
        id: "A",
        text: "Stop the instance immediately, then capture its memory and create an EBS snapshot after it stops.",
        rationale:
          "Stopping the instance clears RAM before it can be captured. The later snapshot preserves disk state but cannot recover the fileless process, network connections, or in-memory command data required as evidence.",
      },
      {
        id: "B",
        text: "Add narrowly scoped inbound and outbound network ACL denies for 203.0.113.91 to break the tracked C2 flow, replace the instance security groups with a forensic security group, capture memory through an approved response channel, and then snapshot the attached EBS volumes before stopping the instance.",
        rationale:
          "Stateless NACL denies scoped to the attacker address cut the already-established flow that security-group connection tracking might preserve. The forensic security group retains only the responder path, RAM is captured before any stop clears it, and EBS snapshots then preserve disk evidence with limited subnet blast radius.",
      },
      {
        id: "C",
        text: "Terminate the instance and launch a clean replacement from the same AMI so the Auto Scaling group remains healthy.",
        rationale:
          "Termination contains the running host but destroys its memory and can delete volumes configured for delete-on-termination. Restoring availability before collecting evidence fails the legal-preservation constraint.",
      },
      {
        id: "D",
        text: "Leave the current security groups attached and run an overnight malware scan so the process remains observable.",
        rationale:
          "Keeping unrestricted command-and-control connectivity permits further attacker actions and exfiltration. A delayed scan neither provides immediate containment nor guarantees capture of volatile process state.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-26",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["IAM", "STS", "CloudTrail"],
    select: 2,
    prompt:
      "A deployment role in account 111122223333 issued several one-hour STS sessions before its pipeline was compromised. The role has since been removed from the pipeline, but CloudTrail shows those older sessions changing production resources. Investigators must invalidate the existing sessions and retain a complete timeline while allowing newly approved sessions after recovery. Which TWO actions should the team take? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Use the IAM console's Revoke active sessions action, or PutRolePolicy with iam:PutRolePolicy permission, so IAM attaches the AWSRevokeOlderSessions inline policy with an aws:TokenIssueTime cutoff.",
        rationale:
          "The generated explicit deny invalidates role sessions issued before the revocation time while allowing sessions issued after the cutoff. This contains the stolen sessions without permanently disabling the recovered deployment role or granting broader permissions.",
      },
      {
        id: "B",
        text: "Delete the role and immediately recreate a role with the same name and trust policy.",
        rationale:
          "Deletion is operationally disruptive and complicates evidence and dependent-resource recovery. Recreating the name does not provide the targeted, auditable cutoff that AWSRevokeOlderSessions supplies for older credentials.",
      },
      {
        id: "C",
        text: "Preserve the relevant organization-trail events and resource logs in the evidence account, and correlate events by access key ID and session issuer before remediation changes are removed.",
        rationale:
          "The access key ID and session issuer identify activity from each temporary session. Retaining those logs outside the affected account preserves the incident timeline for compliance while revocation handles containment with low operational overhead.",
      },
      {
        id: "D",
        text: "Rotate the role's console password and require the role to enroll a hardware MFA device.",
        rationale:
          "Roles do not have console passwords or directly enroll MFA devices. These steps cannot invalidate already issued STS credentials, so the active attack path remains usable.",
      },
      {
        id: "E",
        text: "Shorten MaxSessionDuration to 15 minutes and wait for all previously issued sessions to adopt the new duration.",
        rationale:
          "Changing MaxSessionDuration affects later AssumeRole requests; it does not shorten credentials that STS already issued. The setting also cannot go below one hour. Waiting leaves the observed production changes uncontained.",
      },
    ],
    correct: ["A", "C"],
  },
  {
    id: "MCQ-27",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["GuardDuty", "Detective", "CloudTrail"],
    select: 1,
    prompt:
      "GuardDuty reports credential discovery followed by unusual API calls from 198.51.100.42 across three member accounts. The SOC needs a fast view of related principals, IP addresses, API activity, and finding history before deciding the scope of containment. It does not want to build and maintain a custom graph pipeline. Which service best meets this investigation requirement?",
    options: [
      {
        id: "A",
        text: "Amazon Detective, using its behavior graph and investigation views for the involved entities.",
        rationale:
          "Detective correlates GuardDuty findings with historical activity and related entities so analysts can investigate scope without operating a graph pipeline. It supports the investigation decision while GuardDuty remains the finding source; it does not grant responders unnecessary remediation access.",
      },
      {
        id: "B",
        text: "Amazon Inspector, because it reconstructs every API call associated with a compromised access key.",
        rationale:
          "Inspector assesses software vulnerabilities and unintended network exposure for supported compute workloads. It does not build an identity-and-IP behavior graph or reconstruct cross-account API activity for credential investigations.",
      },
      {
        id: "C",
        text: "Amazon Macie, because sensitive-data discovery identifies the principal that issued each API request.",
        rationale:
          "Macie classifies sensitive data in S3 and produces data-security findings. It does not attribute general AWS API calls or correlate principals across the three accounts.",
      },
      {
        id: "D",
        text: "AWS Trusted Advisor, because its checks contain a forensic timeline for every security finding.",
        rationale:
          "Trusted Advisor provides account recommendations and checks, not an incident behavior graph or event-level forensic timeline. It cannot supply the required entity correlation.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-28",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["Inspector", "ECR", "Lambda"],
    select: 1,
    prompt:
      "Amazon Inspector reports a critical, remotely exploitable package in an ECR image used by a production Lambda function. The function has immutable versions and an alias that receives all traffic. The security team must stop use of the vulnerable code quickly, preserve the image for investigation, and minimize downtime. Which action is most appropriate?",
    options: [
      {
        id: "A",
        text: "Delete the Inspector finding and keep the alias on the vulnerable version until the next monthly release.",
        rationale:
          "Suppressing or closing a finding does not patch the package or remove the exploitable runtime. Waiting violates the urgent containment requirement and leaves production exposed.",
      },
      {
        id: "B",
        text: "Build and scan a patched image, publish a new immutable function version, shift the alias to it after a focused test, and retain the vulnerable image digest in a restricted evidence repository.",
        rationale:
          "The new version removes the vulnerable package while the alias permits a fast, reversible traffic shift with little downtime. Retaining the exact digest preserves evidence, and scoped repository access avoids giving investigators or developers unnecessary production privileges.",
      },
      {
        id: "C",
        text: "Enable GuardDuty Runtime Monitoring and assume it automatically patches the package in the existing image.",
        rationale:
          "Runtime Monitoring detects suspicious runtime behavior; GuardDuty does not rebuild or patch container images. The known vulnerable package therefore remains in service.",
      },
      {
        id: "D",
        text: "Edit the package files inside the published Lambda version so its image digest and version ARN remain unchanged.",
        rationale:
          "Published Lambda versions and container image digests are immutable. This action is not a valid remediation path and would also undermine evidence integrity if mutation were possible.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-29",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["S3", "IAM", "CloudTrail"],
    select: 3,
    prompt:
      "A federated role session is encrypting and deleting objects in a versioned S3 evidence bucket. Object Lock governance mode is enabled for retained versions, and the affected role is also used by legitimate analysts. The response must stop the current session, preserve reconstructable evidence, and avoid erasing legitimate retained versions. Which THREE actions should responders take first? (Choose THREE.)",
    options: [
      {
        id: "A",
        text: "Revoke sessions issued before the containment time by applying the AWSRevokeOlderSessions policy to the role.",
        rationale:
          "The aws:TokenIssueTime-based explicit deny stops the malicious pre-cutoff session while allowing newly authenticated analysts after recovery. This is narrower and less disruptive than permanently disabling every analyst identity.",
      },
      {
        id: "B",
        text: "Add a temporary explicit deny for destructive S3 actions to the affected role, while permitting the dedicated incident-response role to inventory versions.",
        rationale:
          "The explicit deny immediately blocks DeleteObject, DeleteObjectVersion, and further overwrite paths for the compromised role. The scoped responder exception preserves least-privilege evidence access and keeps protected versions available for reconstruction.",
      },
      {
        id: "C",
        text: "Export and retain CloudTrail S3 data events, identity-provider logs, and the bucket's version inventory in the isolated evidence account.",
        rationale:
          "These records connect the role session to object-level actions and enumerate recoverable versions. Keeping copies outside the affected account supports chain of custody and compliance without changing the protected source evidence.",
      },
      {
        id: "D",
        text: "Permanently delete every noncurrent version so investigators see only the latest object state.",
        rationale:
          "Noncurrent versions are the recovery source and evidence of the attack sequence. Deleting them destroys evidence, may be blocked by Object Lock, and directly violates the preservation requirement.",
      },
      {
        id: "E",
        text: "Disable versioning and Object Lock before containment so no additional versions increase storage cost.",
        rationale:
          "Object Lock cannot simply be disabled for protected versions, and suspending versioning does not stop an authorized destructive session. The change weakens recovery and compliance controls to save cost during an active incident.",
      },
      {
        id: "F",
        text: "Delete the organization trail after exporting its most recent log file so the attacker cannot add misleading events.",
        rationale:
          "CloudTrail events are generated by AWS activity, and deleting the trail removes future evidence rather than containing S3 access. A single exported file cannot provide the complete incident timeline.",
      },
    ],
    correct: ["A", "B", "C"],
  },
  {
    id: "MCQ-30",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["GuardDuty", "EventBridge"],
    select: 1,
    prompt:
      "A research VPC intentionally contacts a controlled malware sink at 192.0.2.44, producing a known GuardDuty finding every hour. The SOC must reduce this single source of noise without disabling detection for the account or hiding similar traffic from other workloads. Which configuration has the smallest detection gap?",
    options: [
      {
        id: "A",
        text: "Disable the GuardDuty detector in the research account until the experiment finishes.",
        rationale:
          "Disabling the detector removes all GuardDuty coverage in the account, including unrelated credential, S3, Kubernetes, and runtime threats. That blast radius exceeds the one known test flow.",
      },
      {
        id: "B",
        text: "Create a narrowly scoped GuardDuty suppression rule that matches the approved test resource, finding type, and sink, then review the automatically archived findings during GuardDuty's retention period.",
        rationale:
          "A precise suppression rule auto-archives only the expected finding pattern while GuardDuty continues analyzing other resources and destinations. GuardDuty retains the archived records for review, but does not export suppressed findings; use separate audit telemetry if the experiment needs longer retention.",
      },
      {
        id: "C",
        text: "Remove the sink IP from VPC Flow Logs so GuardDuty no longer receives any network telemetry from the VPC.",
        rationale:
          "Flow Logs do not support excluding one destination in this manner, and GuardDuty consumes independent AWS data sources. Attempting to remove telemetry would create a wider visibility gap without reliably suppressing the finding.",
      },
      {
        id: "D",
        text: "Mark the first finding as archived and assume future findings with the same type will never be generated.",
        rationale:
          "Archiving one finding changes that finding's status; it does not define a rule for later occurrences. The hourly noise therefore continues and still requires manual handling.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-31",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["EC2", "EBS", "KMS"],
    select: 2,
    prompt:
      "Responders in account 444455556666 must preserve an EC2 data volume as evidence and let a forensic role in account 111122223333 analyze a copy. The source volume is encrypted with a customer managed KMS key, production administrators must not be able to alter the evidence copy, and the original workload must remain available. Which TWO actions meet these requirements? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Create a crash-consistent EBS snapshot, record its identifiers and timestamps, and copy the snapshot into the isolated evidence account encrypted under an evidence-account customer managed key.",
        rationale:
          "The snapshot preserves disk state without taking ownership away from the running workload, and the cross-account copy creates an evidence-controlled artifact. Re-encryption under the evidence key removes production administrators from the evidence cryptographic boundary and supports retention controls.",
      },
      {
        id: "B",
        text: "Grant only the evidence transfer principal the source-key permissions needed to copy the encrypted snapshot, then remove that temporary grant after the copy is verified.",
        rationale:
          "A narrowly scoped, temporary KMS grant supplies the required decrypt path for the copy without making the forensic team key administrators. Retiring it after checksum and copy verification limits standing cross-account access and operational risk.",
      },
      {
        id: "C",
        text: "Share the running encrypted EBS volume directly with account 111122223333 and mount it read-write from both accounts.",
        rationale:
          "EBS volumes are not cross-account shared and concurrently mounted this way. Read-write analysis would also modify the evidence instead of preserving an immutable copy.",
      },
      {
        id: "D",
        text: "Make the encrypted snapshot public and rely on its KMS encryption to prevent every unauthorized restore.",
        rationale:
          "Encrypted EBS snapshots cannot be made public, and public sharing would violate the evidence-access constraint. KMS encryption is not a reason to expose snapshot metadata or attempt broad sharing.",
      },
      {
        id: "E",
        text: "Give the production administrator kms:* on the evidence key so the administrator can troubleshoot any failed copy.",
        rationale:
          "Full KMS administration would let the production team disable, re-policy, or schedule deletion of the evidence key. That defeats the required separation of duties and is far broader than copy operations need.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-32",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["RDS", "CloudTrail", "KMS"],
    select: 1,
    prompt:
      "CloudTrail shows that an unencrypted manual RDS snapshot was modified to add the all restore attribute, making it public. An unknown account began restoring it before the finding reached the SOC. The database is still serving production traffic, and investigators must preserve evidence while ending further exposure. Which response should be taken first?",
    options: [
      {
        id: "A",
        text: "Remove all from the snapshot's restore attribute immediately, preserve the relevant CloudTrail events, and create a controlled encrypted evidence copy before rotating exposed database secrets.",
        rationale:
          "Removing public restore permission stops additional accounts from obtaining the snapshot without disrupting the live database. The trail and encrypted evidence copy preserve the incident record, while subsequent secret rotation addresses data already restored under a least-disruption, compliance-aware sequence.",
      },
      {
        id: "B",
        text: "Delete the production database and every snapshot before reviewing CloudTrail so no one can restore another copy.",
        rationale:
          "Deleting the database causes avoidable downtime and destroys evidence without recalling copies an external account already restored. It fails both availability and investigation requirements.",
      },
      {
        id: "C",
        text: "Encrypt the public snapshot in place and assume its existing public restore permission disappears automatically.",
        rationale:
          "RDS does not encrypt an existing snapshot in place; encryption requires a copy. The responder must explicitly remove the public restore attribute rather than wait for an unsupported conversion.",
      },
      {
        id: "D",
        text: "Add a security-group rule that denies 203.0.113.0/24 access to the production database and leave the snapshot public.",
        rationale:
          "Snapshot restore authorization is an RDS control-plane permission, not traffic to the production security group. A network rule does not stop other accounts from restoring the exposed data.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-33",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["Security Hub", "GuardDuty", "Detective"],
    select: 1,
    prompt:
      "A central SOC wants one queue for findings from GuardDuty, Inspector, and Macie, with normalized severity and workflow status. Analysts must then pivot from a suspicious GuardDuty finding into linked historical entities during an investigation. Which architecture assigns the correct job to each service?",
    options: [
      {
        id: "A",
        text: "Use Security Hub to aggregate and normalize findings, and use Detective for entity-based investigation of the GuardDuty activity.",
        rationale:
          "Security Hub provides the central findings and posture workflow, while Detective supplies correlated investigation context. This managed split avoids a custom normalization pipeline and grants analysts only the service access needed for triage and investigation.",
      },
      {
        id: "B",
        text: "Use Detective to patch vulnerable packages, and use Inspector to normalize Macie and GuardDuty findings.",
        rationale:
          "Detective does not patch workloads, and Inspector produces vulnerability findings rather than acting as the cross-service finding aggregator. Neither component fulfills the stated central workflow.",
      },
      {
        id: "C",
        text: "Use Macie as the cross-service SIEM, and use GuardDuty to classify sensitive fields in S3 objects.",
        rationale:
          "Macie focuses on S3 sensitive-data discovery, and GuardDuty detects threats from telemetry. Their roles are reversed and they do not provide the requested normalized multi-service queue.",
      },
      {
        id: "D",
        text: "Use Trusted Advisor for event-level entity graphs, and disable Security Hub to avoid duplicate findings.",
        rationale:
          "Trusted Advisor provides recommendations rather than entity-level incident graphs. Disabling Security Hub removes the requested aggregation and workflow layer instead of controlling duplicate ingestion.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-34",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["Lambda", "EventBridge", "CloudWatch Logs"],
    select: 1,
    prompt:
      "A Lambda function that processes partner uploads begins sending decoded secrets to 192.0.2.88. The security team must stop new invocations within minutes, retain the deployed artifact and logs, and avoid deleting the S3 uploads needed for replay after remediation. Which response best meets all constraints?",
    options: [
      {
        id: "A",
        text: "Set the function's reserved concurrency to zero and disable its event source or EventBridge rule, then preserve the function version, configuration, and log streams before deploying a clean version and replaying retained objects.",
        rationale:
          "Zero concurrency and a disabled trigger stop execution without deleting source records. Preserving the immutable version, configuration, and logs supports investigation, while replay into a clean version restores service with controlled cost and no unnecessary data loss.",
      },
      {
        id: "B",
        text: "Delete the function, its CloudWatch log group, and every unprocessed upload before opening an incident ticket.",
        rationale:
          "Deletion stops execution but destroys the artifact, logs, and replay source. It fails both evidence-preservation and availability-recovery requirements.",
      },
      {
        id: "C",
        text: "Leave the function active and add the destination IP to an AWS WAF web ACL associated with the upload bucket.",
        rationale:
          "AWS WAF does not associate with S3 buckets and does not filter Lambda egress. The compromised code would continue invoking and exfiltrating data.",
      },
      {
        id: "D",
        text: "Rotate the function name while keeping the same compromised version and triggers attached.",
        rationale:
          "A name change does not alter code, permissions, or network behavior. Keeping the triggers active leaves the malicious version processing new uploads.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-35",
    domainId: "threat-detection",
    officialDomainId: "incident-response",
    services: ["EventBridge", "Step Functions", "Systems Manager"],
    select: 1,
    prompt:
      "The SOC wants automatic containment for high-confidence GuardDuty findings, but production owners require human approval before any instance is stopped. Security-group isolation may run immediately, every action must be auditable, and a failed step must not leave the workflow untracked. Which design best balances response speed and operational safety?",
    options: [
      {
        id: "A",
        text: "Route matching findings through EventBridge to a Step Functions response workflow that applies the forensic security group, records outputs, waits for an approval callback, and only then invokes the approved stop or snapshot runbook.",
        rationale:
          "EventBridge starts containment promptly, while Step Functions records state, retries, and the approval boundary before disruptive actions. Scoped automation roles enforce least privilege, and managed workflow history meets audit requirements without a continuously running coordinator.",
      },
      {
        id: "B",
        text: "Run a daily Lambda function that stops every instance mentioned in any GuardDuty finding, regardless of severity or owner approval.",
        rationale:
          "Daily execution misses the containment window, and unconditional stopping violates the approval requirement and can cause broad production outages from low-confidence findings.",
      },
      {
        id: "C",
        text: "Send findings only to an email distribution list and ask an analyst to reconstruct all actions in a spreadsheet afterward.",
        rationale:
          "Email provides neither immediate isolation nor reliable workflow state and retries. A later spreadsheet cannot guarantee that failed containment steps are visible or auditable in real time.",
      },
      {
        id: "D",
        text: "Give the EventBridge service principal AdministratorAccess so it can perform any future remediation directly.",
        rationale:
          "EventBridge uses target roles and does not need unrestricted administrative access. Broad permissions violate least privilege and still do not implement approval, state tracking, or failure handling.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-36",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudTrail", "Organizations", "S3"],
    select: 1,
    prompt:
      "A 200-account organization needs one audit trail for management activity in every enabled AWS Region. It must also record object reads only for two regulated S3 buckets and invocations only for a small set of payment Lambda functions; recording all data events would exceed the logging budget. Which configuration satisfies the coverage and cost constraints?",
    options: [
      {
        id: "A",
        text: "Create a multi-Region organization trail whose advanced event selectors include all management events plus data-event selectors scoped to the named S3 resources and Lambda function ARNs, delivering to the log-archive account.",
        rationale:
          "The organization trail enrolls current and future member accounts, and its multi-Region scope covers regional management activity. Advanced selectors must explicitly retain eventCategory Management when they replace basic selectors; separate resource-scoped Data selectors collect only the required high-volume events and control cost.",
      },
      {
        id: "B",
        text: "Create one single-Region account trail in the management account and enable every S3 and Lambda data event there.",
        rationale:
          "An account trail does not inherit events from member accounts, and a single-Region trail misses activity elsewhere. Enabling every data event also violates the stated cost constraint.",
      },
      {
        id: "C",
        text: "Use AWS Config configuration recorders as the sole API log and disable CloudTrail data events.",
        rationale:
          "Config records supported resource state and changes, not each GetObject or Invoke API call with request identity. It cannot replace the required data-event audit trail.",
      },
      {
        id: "D",
        text: "Enable S3 server access logging on the two buckets and assume it records management APIs for every account and Region.",
        rationale:
          "S3 access logs apply only to bucket requests and do not capture organization-wide management events or Lambda invocations. They cannot provide the unified required coverage.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-37",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["GuardDuty", "Inspector", "Security Hub"],
    select: 2,
    prompt:
      "A security team must detect suspicious use of EC2 role credentials and separately identify known critical CVEs in the packages installed on supported EC2 instances and ECR images. Findings should flow to the existing central findings queue, and the team does not want to operate custom scanners. Which TWO services provide the underlying detections? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Amazon GuardDuty for anomalous credential and threat activity.",
        rationale:
          "GuardDuty analyzes AWS telemetry and threat intelligence to find suspicious credential use without customer-managed detection infrastructure. Its findings integrate with the central queue while it leaves remediation under controlled responder permissions.",
      },
      {
        id: "B",
        text: "Amazon Inspector for continuous vulnerability assessment of supported EC2, ECR, and Lambda workloads.",
        rationale:
          "Inspector maps software inventory to vulnerability intelligence and produces CVE findings for the supported compute targets. It supplies the requested managed vulnerability signal without granting it a patching role or requiring a custom scanner fleet.",
      },
      {
        id: "C",
        text: "Amazon Macie for patching vulnerable EC2 packages and revoking stolen role sessions.",
        rationale:
          "Macie discovers sensitive data in S3; it neither inventories compute packages nor patches hosts or revokes STS sessions. It does not meet either detection requirement.",
      },
      {
        id: "D",
        text: "AWS Config for identifying malicious source IP addresses from packet payloads.",
        rationale:
          "Config evaluates and records resource configuration. It does not inspect packet payloads or perform threat-intelligence matching for source IP activity.",
      },
      {
        id: "E",
        text: "AWS Shield Advanced for enumerating CVEs in container image layers.",
        rationale:
          "Shield Advanced provides enhanced DDoS protection and response features. It does not scan ECR layers or map installed packages to CVEs.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-38",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudTrail Lake", "Organizations"],
    select: 1,
    prompt:
      "Auditors frequently run SQL investigations across management and selected data events from every account for the prior five years. They need an organization-wide managed event store with fixed retention and query support, rather than repeatedly crawling compressed S3 files with a separately maintained catalog. Which solution has the lowest operational overhead?",
    options: [
      {
        id: "A",
        text: "From the CloudTrail delegated administrator, create and manage an organization CloudTrail Lake event data store that is owned by the Organizations management account, select the required events, and set the retention period.",
        rationale:
          "CloudTrail Lake provides managed ingestion, normalized storage, SQL queries, and retention for organization events. Delegated administration avoids routine management-account access, while the organization event data store remains owned by the management account and scoped selectors balance audit coverage and cost. Lake closed to new customers on May 31, 2026, so this fits organizations that already use it; AWS points new customers to CloudWatch.",
      },
      {
        id: "B",
        text: "Place VPC Flow Logs in a local text file on every EC2 instance and query them with operating-system grep commands.",
        rationale:
          "Flow Logs do not contain the required AWS API history, and instance-local files are fragmented and mutable. This approach cannot provide organization coverage or durable five-year audit retention.",
      },
      {
        id: "C",
        text: "Use CloudWatch metric retention as the event archive because every metric contains the original API request and response.",
        rationale:
          "Metrics aggregate numeric observations and do not preserve full CloudTrail request identity, parameters, and response fields. Metric retention therefore cannot answer detailed SQL audit questions.",
      },
      {
        id: "D",
        text: "Run Amazon Macie classification jobs over all accounts and use the classification result as the API event store.",
        rationale:
          "Macie analyzes S3 objects for sensitive data; it is not an organization API-event repository or SQL audit engine. Classification findings omit the required management-event timeline.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-39",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudTrail Insights", "GuardDuty"],
    select: 1,
    prompt:
      "A platform team wants an alert when the rate of normally infrequent iam:CreateRole calls suddenly deviates from the account's historical baseline. It does not have a fixed threshold and wants an AWS-managed analysis of unusual management API volume. Which capability directly addresses this requirement?",
    options: [
      {
        id: "A",
        text: "Enable CloudTrail Insights for write management events on the relevant trail or event data store.",
        rationale:
          "CloudTrail Insights establishes a baseline for management API call rates and emits insight events for unusual activity. It fits the variable baseline with low operating overhead and avoids granting a detector any permission to modify IAM resources.",
      },
      {
        id: "B",
        text: "Enable S3 Inventory on the CloudTrail bucket and treat every new log object as an anomalous IAM call.",
        rationale:
          "S3 Inventory lists stored objects on a schedule and does not baseline or parse API call frequency. New trail files are expected and do not identify a CreateRole anomaly.",
      },
      {
        id: "C",
        text: "Use Amazon Macie to classify the CreateRole request parameters as sensitive data.",
        rationale:
          "Macie classifies data stored in S3 and does not baseline management API volume. It cannot generate the requested behavioral rate anomaly.",
      },
      {
        id: "D",
        text: "Use AWS Shield Advanced because an increase in IAM API calls is a network-layer DDoS event.",
        rationale:
          "Shield Advanced protects supported resources from DDoS attacks; it does not analyze IAM control-plane call baselines. The API behavior requires an audit-activity detector.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-40",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["Macie", "Security Hub", "Config", "Trusted Advisor"],
    select: 3,
    prompt:
      "A new security operations design has three independent requirements: discover sensitive personal data in S3, continuously assess resources against enabled security standards in a central findings service, and reconstruct a supported resource's configuration at a past point in time. Which THREE service assignments are technically correct? (Choose THREE.)",
    options: [
      {
        id: "A",
        text: "Use Amazon Macie discovery jobs and automated sensitive-data discovery for the S3 classification requirement.",
        rationale:
          "Macie inspects S3 objects and reports sensitive-data locations and categories. It fulfills classification with managed discovery while bucket and KMS policies can keep access least privileged and auditable.",
      },
      {
        id: "B",
        text: "Use AWS Security Hub CSPM controls and standards for the centralized security-posture assessment requirement.",
        rationale:
          "Security Hub CSPM evaluates enabled controls and consolidates their findings across enrolled accounts and Regions. Delegated administration and organization-wide declarative policies reduce operating overhead while preserving account-level remediation ownership.",
      },
      {
        id: "C",
        text: "Use AWS Config configuration history and a configuration aggregator for the historical resource-state requirement.",
        rationale:
          "Config configuration items record supported resource state over time, and an aggregator provides a central view. This supplies historical configuration without falsely treating Config as the actor-identity audit log.",
      },
      {
        id: "D",
        text: "Use GuardDuty to block every read of an object that Macie labels as sensitive.",
        rationale:
          "GuardDuty detects threats and does not enforce S3 authorization or automatically block Macie-classified reads. Bucket policies, IAM, and preventive controls must enforce access.",
      },
      {
        id: "E",
        text: "Use Trusted Advisor as the source of the exact principal and request parameters for every historical API call.",
        rationale:
          "Trusted Advisor produces recommendations and checks, not event-level identity records. CloudTrail is required for the principal and request details of API activity.",
      },
      {
        id: "F",
        text: "Use Amazon Inspector to reconstruct the full configuration timeline of an S3 bucket policy.",
        rationale:
          "Inspector assesses supported compute workloads for vulnerabilities and exposure; it does not retain S3 policy configuration history. Config is the appropriate state-history service.",
      },
    ],
    correct: ["A", "B", "C"],
  },
  {
    id: "MCQ-41",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["VPC Flow Logs", "Route 53 Resolver", "CloudWatch Logs"],
    select: 1,
    prompt:
      "Workloads in private subnets are making intermittent outbound connections after resolving suspicious domain names. Investigators need the queried domain, the requesting VPC resource, and the accepted or rejected network tuple. Packet payload capture is not required. Which logging design supplies both views?",
    options: [
      {
        id: "A",
        text: "Enable Route 53 Resolver query logging for DNS questions and VPC Flow Logs for the relevant interfaces or subnets, then correlate timestamps and resource metadata centrally.",
        rationale:
          "Resolver query logs record domain queries and originating resources, while Flow Logs record network tuples and accept or reject decisions. Together they meet the investigation need using managed metadata logs, without the cost and sensitivity of full packet capture.",
      },
      {
        id: "B",
        text: "Enable only VPC Flow Logs because their dstaddr field always contains the original DNS name and full TLS request body.",
        rationale:
          "Flow Logs contain IP-level metadata, not the queried domain or packet payload. DNS names and TLS contents cannot be reconstructed reliably from dstaddr alone.",
      },
      {
        id: "C",
        text: "Enable only Route 53 Resolver query logging because it records whether every subsequent TCP connection was accepted by a security group.",
        rationale:
          "Resolver logs describe DNS queries, not later network acceptance, ports, or byte counts. Without Flow Logs, investigators lack the connection tuple and accept or reject result.",
      },
      {
        id: "D",
        text: "Use AWS Config snapshots because each configuration item includes every DNS query and packet decision.",
        rationale:
          "Config records resource configuration rather than runtime DNS and flow telemetry. It cannot supply either event stream requested here.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-42",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudWatch Logs", "Data Firehose", "S3"],
    select: 2,
    prompt:
      "Application log groups in 80 member accounts must stream to a security account within minutes and then enter a seven-year, write-once archive. Member administrators may manage their own application log groups, but they must not be able to overwrite the central copy. Which TWO design elements meet these requirements? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Create a cross-account CloudWatch Logs destination in the security account with a resource policy limited to the organization, and attach subscription filters in the source accounts.",
        rationale:
          "The destination and subscriptions provide near-real-time cross-account delivery without sharing security-account credentials. Organization-scoped authorization limits who can send, and source administrators receive no permission to edit the delivered archive.",
      },
      {
        id: "B",
        text: "Deliver the centralized stream through Amazon Data Firehose to an S3 bucket with versioning and Object Lock compliance-mode retention administered only by the security account.",
        rationale:
          "Firehose provides managed buffering and delivery, while compliance-mode Object Lock enforces the seven-year write-once requirement even against ordinary administrators. Separate ownership prevents member accounts from deleting the authoritative copy and keeps archival operations low maintenance.",
      },
      {
        id: "C",
        text: "Give every member administrator s3:DeleteObjectVersion on the archive so failed deliveries can be cleaned up manually.",
        rationale:
          "Delete authority in source accounts defeats immutability and separation of duties. Delivery retries do not require members to delete protected archive versions.",
      },
      {
        id: "D",
        text: "Export each log group to a workstation once per year and rely on workstation disk permissions for retention.",
        rationale:
          "Annual exports fail the within-minutes requirement, and a workstation is neither centrally durable nor write-once. Manual exports add substantial operational and chain-of-custody risk.",
      },
      {
        id: "E",
        text: "Share one security-account IAM user's access keys with all member accounts so agents can write directly to the archive bucket.",
        rationale:
          "Shared long-lived credentials prevent attribution, expand the compromise blast radius, and are unnecessary for cross-account subscriptions. They also risk granting unintended archive mutation rights.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-43",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudTrail", "KMS", "S3"],
    select: 1,
    prompt:
      "A newly created organization trail can write its bucket test object but reports an InsufficientEncryptionPolicyException when configured with a customer managed KMS key. The key policy currently allows only the log-archive administrator. The trail must encrypt log files without granting CloudTrail key administration. What is the least-privilege fix?",
    options: [
      {
        id: "A",
        text: "Add key-policy statements for cloudtrail.amazonaws.com allowing kms:GenerateDataKey* under the trail's aws:SourceArn and CloudTrail encryption-context conditions, plus kms:DescribeKey on this key under the same SourceArn.",
        rationale:
          "CloudTrail needs data-key generation to encrypt delivered log files and DescribeKey to inspect key properties, but it does not need KMS administration. Binding both permissions to the trail ARN, and GenerateDataKey to the log encryption context, satisfies least privilege without broadening key control.",
      },
      {
        id: "B",
        text: "Give cloudtrail.amazonaws.com kms:* and permission to schedule key deletion so delivery can recover from any error.",
        rationale:
          "CloudTrail does not need key administration or deletion. Granting kms:* creates a destructive privilege unrelated to encryption and violates the stated least-privilege boundary.",
      },
      {
        id: "C",
        text: "Add kms:GenerateDataKey only to the log-archive administrator's identity policy and leave the key policy unchanged.",
        rationale:
          "The service principal, not the human administrator, performs log-file encryption. An administrator identity allow does not authorize CloudTrail's call through the restrictive key policy.",
      },
      {
        id: "D",
        text: "Replace SSE-KMS with public-read ACLs on the log bucket so encryption is no longer required.",
        rationale:
          "A public ACL exposes audit evidence and does not solve the encryption requirement. Access control and server-side encryption are separate mechanisms.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-44",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["S3", "Athena", "IAM"],
    select: 1,
    prompt:
      "A central log bucket denies requests when aws:SourceVpce is not vpce-0abc1234. Direct analyst GetObject calls outside that endpoint should remain blocked, but Athena queries launched by approved analysts now fail when Athena uses a forward access session to read the logs. Which policy adjustment preserves both controls?",
    options: [
      {
        id: "A",
        text: "Apply the SourceVpce-based deny only when aws:ViaAWSService is false, while keeping the analyst and Athena permissions narrowly scoped to the log prefixes.",
        rationale:
          "For direct requests outside the endpoint, ViaAWSService is false and the deny still applies. Athena's forward access session has ViaAWSService true, so approved service-mediated reads can proceed; scoped identity and bucket permissions still enforce least privilege without opening public access.",
      },
      {
        id: "B",
        text: "Remove the SourceVpce condition and allow Principal * to read the bucket so both analysts and Athena succeed.",
        rationale:
          "Principal * discards the network perimeter and exposes logs far beyond approved analysts. It resolves the failure by removing the required control rather than handling the forward-access context.",
      },
      {
        id: "C",
        text: "Require aws:ViaAWSService to be false for every allowed request, including Athena forward access sessions.",
        rationale:
          "That condition explicitly excludes the service-mediated path the requirement needs. Athena's FAS read remains denied even when the initiating analyst is authorized.",
      },
      {
        id: "D",
        text: "Replace aws:SourceVpce with an s3:prefix condition containing the endpoint ID.",
        rationale:
          "s3:prefix filters object key listing and does not identify the network endpoint used by a request. It cannot preserve the VPC endpoint perimeter.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-45",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["CloudWatch Logs", "Macie"],
    select: 1,
    prompt:
      "A payment application occasionally writes email addresses and payment-card patterns into CloudWatch Logs. Security must detect configured sensitive-data identifiers, mask matching values for ordinary log viewers, preserve an audit finding, and allow only a tightly controlled role to reveal unmasked values during an investigation. Which feature directly meets this log-specific requirement?",
    options: [
      {
        id: "A",
        text: "Apply a CloudWatch Logs data protection policy with the required managed data identifiers and limit logs:Unmask to the approved investigation role.",
        rationale:
          "The data protection policy audits and masks matching sensitive fields in log events, while the separate Unmask permission preserves least-privilege investigative access. It addresses the existing log workflow without operating a custom redaction pipeline or granting broad log administration.",
      },
      {
        id: "B",
        text: "Run an Amazon Macie classification job directly against the CloudWatch log group and assume Macie rewrites every matching event.",
        rationale:
          "Macie discovers sensitive data in S3 and does not apply masking policies to CloudWatch log events. It cannot provide the requested viewer-time masking and Unmask authorization.",
      },
      {
        id: "C",
        text: "Delete the entire log group whenever a card pattern appears so no investigator can retrieve the value.",
        rationale:
          "Deleting the group destroys unrelated audit evidence and violates the preservation requirement. It also provides no controlled unmask path or durable detection record.",
      },
      {
        id: "D",
        text: "Use a CloudWatch metric filter to replace matching substrings in stored log events with zeros.",
        rationale:
          "Metric filters derive numeric metrics and do not mutate or mask the original event text. Ordinary viewers would still see the sensitive value in the log event.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-46",
    domainId: "logging-monitoring",
    officialDomainId: "detection",
    services: ["Security Hub", "Config", "Trusted Advisor"],
    select: 1,
    prompt:
      "A company enables an AWS Security Hub CSPM standard but disables AWS Config recording in several Regions to reduce cost. Controls that depend on resource configuration begin returning no data. The company still needs continuous standardized control findings in those Regions. What should it do?",
    options: [
      {
        id: "A",
        text: "Enable AWS Config recording for the resource types required by the enabled Security Hub controls, using central configuration and scoped recording where supported.",
        rationale:
          "Configuration-based Security Hub controls require Config items in the evaluated Region. Recording the required types restores evidence while scoped central settings limit unnecessary cost and operational drift; Security Hub can then aggregate the resulting findings.",
      },
      {
        id: "B",
        text: "Enable Trusted Advisor and assume its periodic recommendations populate every Security Hub control that depends on Config.",
        rationale:
          "Trusted Advisor checks are a separate recommendation set and do not replace Config recording for Security Hub controls. The affected controls remain without configuration evidence.",
      },
      {
        id: "C",
        text: "Enable Macie automated discovery because classifying S3 data reconstructs all missing resource configuration items.",
        rationale:
          "Macie classification does not record general AWS resource configuration. It cannot provide the state evidence those controls require.",
      },
      {
        id: "D",
        text: "Suppress every no-data control and report the Regions as compliant because no failing finding exists.",
        rationale:
          "No data is not proof of compliance. Suppression hides the monitoring gap and fails the requirement for continuous standardized assessment.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-47",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["CloudFront", "ALB", "WAF", "EC2"],
    select: 1,
    prompt:
      "A public CloudFront distribution uses an internet-facing Application Load Balancer as a custom origin. Attackers have discovered the ALB DNS name and can bypass CloudFront and its web ACL. The application must keep the ALB origin, accept only CloudFront-origin traffic, and avoid maintaining CloudFront IP ranges manually. Which design best cloaks the origin?",
    options: [
      {
        id: "A",
        text: "Restrict the ALB security group to the AWS-managed CloudFront origin-facing prefix list and have CloudFront add a secret custom origin header that an ALB-associated AWS WAF rule requires.",
        rationale:
          "The managed prefix list limits network sources without manual IP updates, and the secret header check distinguishes this distribution from other CloudFront traffic. Together they close direct-origin bypass with managed, low-overhead controls while keeping WAF enforcement and origin permissions narrowly scoped.",
      },
      {
        id: "B",
        text: "Create a CloudFront origin access control for the ALB and assume OAC signs arbitrary custom-origin requests with the ALB's TLS certificate.",
        rationale:
          "CloudFront OAC is not a general authentication mechanism for arbitrary custom ALB origins. It cannot replace ALB network restriction and an origin-verification control in this design.",
      },
      {
        id: "C",
        text: "Leave the ALB security group open to 0.0.0.0/0 and rely on an unvalidated Host header sent by viewers.",
        rationale:
          "A viewer can send or reproduce a Host header directly to the public ALB. The open security group leaves the discovered origin reachable and preserves the bypass.",
      },
      {
        id: "D",
        text: "Move the WAF web ACL from CloudFront to the ALB but continue accepting every internet source at the origin.",
        rationale:
          "An ALB web ACL can inspect direct requests but does not force traffic through CloudFront or preserve CloudFront-only controls and caching. The origin remains publicly reachable by attackers.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-48",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["CloudFront", "S3", "KMS"],
    select: 2,
    prompt:
      "A team is migrating a CloudFront S3 origin from a legacy origin access identity to origin access control. The distribution must upload as well as download objects, and the bucket uses SSE-KMS with a customer managed key. Direct S3 access must remain blocked during and after migration. Which TWO statements describe required capabilities or policy changes? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Use OAC signing behavior that signs origin requests with SigV4, and grant the CloudFront service principal only the required S3 actions conditioned on this distribution's AWS:SourceArn.",
        rationale:
          "OAC supports signed dynamic S3 requests, including permitted writes, and the distribution SourceArn binds bucket access to the intended CloudFront resource. Removing broad or legacy-only access after deployment preserves least privilege and prevents direct viewer bypass.",
      },
      {
        id: "B",
        text: "Update the KMS key policy to allow cloudfront.amazonaws.com the required KMS operations, constrained by the distribution's AWS:SourceArn.",
        rationale:
          "CloudFront needs authorized KMS use for the SSE-KMS origin workflow, and the key policy must permit the service principal. SourceArn scoping avoids granting every distribution access and keeps key administration separate from data-plane use.",
      },
      {
        id: "C",
        text: "Keep Principal * with s3:GetObject in the bucket policy because OAC authentication is applied only after S3 authorization.",
        rationale:
          "A public allow lets clients bypass CloudFront entirely. OAC is useful precisely because the bucket can authorize the signed CloudFront service request instead of anonymous principals.",
      },
      {
        id: "D",
        text: "Continue using OAI for uploads because OAI supports SigV4 write methods and SSE-KMS more completely than OAC.",
        rationale:
          "OAC is the current mechanism with broader method and SSE-KMS support. Retaining OAI for required dynamic writes fails the migration objective and its policy model.",
      },
      {
        id: "E",
        text: "Reference the KMS alias in a cross-account bucket policy and assume aliases resolve to the same key in every account.",
        rationale:
          "KMS aliases are account- and Region-scoped and cannot be used as a cross-account key identity this way. The key policy must identify and authorize the actual service use of the key.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-49",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["WAF", "Shield Advanced", "CloudFront"],
    select: 1,
    prompt:
      "A revenue-critical CloudFront application is experiencing two different attacks: SQL injection attempts in query strings and a large distributed volumetric flood. The company needs managed layer-7 filtering, enhanced DDoS response support, and potential DDoS cost protection for protected resources. Which design assigns the controls correctly?",
    options: [
      {
        id: "A",
        text: "Associate an AWS WAF web ACL with managed and tuned SQL injection rules, and subscribe to Shield Advanced with the distribution configured as a protected resource.",
        rationale:
          "WAF inspects application-layer request fields and blocks injection patterns, while Shield Advanced adds enhanced DDoS detection, response-team features, and eligible cost protection. The layered design meets both attack mechanisms without granting either service application-administration permissions.",
      },
      {
        id: "B",
        text: "Use Shield Standard alone because it parses SQL syntax and provides Shield Response Team engagement and cost protection by default.",
        rationale:
          "Shield Standard provides baseline DDoS protection but does not inspect SQL injection and does not include the Advanced response and cost-protection features. It leaves both stated enhancements unmet.",
      },
      {
        id: "C",
        text: "Use AWS WAF alone because web ACL rules absorb every volumetric attack and reimburse all scaling charges.",
        rationale:
          "WAF handles layer-7 requests but is not the full enhanced DDoS support and cost-protection service. It cannot satisfy the Shield Advanced operational requirements by itself.",
      },
      {
        id: "D",
        text: "Deploy Amazon Inspector on CloudFront edge locations to patch malicious viewer requests before they reach the cache.",
        rationale:
          "Inspector scans supported compute workloads for vulnerabilities; customers cannot deploy it to CloudFront edge locations. It neither filters viewer requests nor supplies DDoS response support.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-50",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["Network Firewall", "Gateway Load Balancer", "WAF"],
    select: 3,
    prompt:
      "An enterprise is standardizing network controls. It needs a managed stateful firewall in routed VPC paths with Suricata-compatible rules, transparent and scalable insertion of licensed third-party virtual appliances, and HTTP request filtering for an internet-facing ALB. Which THREE service assignments are correct? (Choose THREE.)",
    options: [
      {
        id: "A",
        text: "Use AWS Network Firewall for the managed stateful inspection and Suricata-compatible rule requirement.",
        rationale:
          "Network Firewall provides managed VPC routing endpoints, stateful inspection, and compatible rule groups. It meets the native-firewall requirement without operating appliance instances and can be scoped through deliberate routing and logging.",
      },
      {
        id: "B",
        text: "Use Gateway Load Balancer to distribute flows transparently across the third-party virtual appliance fleet.",
        rationale:
          "Gateway Load Balancer combines transparent bump-in-the-wire behavior with health checking and scaling for virtual appliances. It preserves the chosen vendor inspection while reducing custom appliance-routing overhead.",
      },
      {
        id: "C",
        text: "Associate AWS WAF with the ALB for HTTP-layer rules such as path, header, and injection inspection.",
        rationale:
          "WAF is the supported application-layer control for an ALB and evaluates HTTP request attributes. This places layer-7 filtering at the application entry point without giving the network firewalls responsibility for application authorization.",
      },
      {
        id: "D",
        text: "Associate AWS WAF directly with every NAT gateway to filter arbitrary outbound TCP sessions.",
        rationale:
          "NAT gateways are not WAF association targets, and WAF does not inspect arbitrary egress TCP flows. A routed firewall or appliance is required for that traffic path.",
      },
      {
        id: "E",
        text: "Use Gateway Load Balancer as an AWS-managed SQL injection rule engine with no appliances behind it.",
        rationale:
          "Gateway Load Balancer transports and balances flows to appliances; it does not supply its own application rule engine. Without appliances, it cannot perform the requested inspection.",
      },
      {
        id: "F",
        text: "Use Network Firewall to attach a web ACL to CloudFront and inspect decrypted viewer cookies at the edge.",
        rationale:
          "Network Firewall operates in VPC routing paths and is not a CloudFront web ACL service. AWS WAF provides edge-compatible HTTP inspection for CloudFront.",
      },
    ],
    correct: ["A", "B", "C"],
  },
  {
    id: "MCQ-51",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["VPC", "EC2"],
    select: 1,
    prompt:
      "An application instance at 10.30.2.25 initiates HTTPS connections through a custom network ACL. The outbound rule allows destination TCP 443, but return traffic is rejected. The instance security group already allows the outbound connection and has no inbound ephemeral-port rule. Which change explains and fixes the failure with the narrowest subnet-level adjustment?",
    options: [
      {
        id: "A",
        text: "Add a network ACL inbound allow for the operating system's expected ephemeral destination-port range from the required remote CIDRs, while retaining explicit deny rules elsewhere.",
        rationale:
          "Network ACLs are stateless, so response packets need a separate inbound ephemeral-port allow. Scoping the source and port range fixes return traffic at the subnet layer; the stateful security group automatically permits responses and needs no matching inbound rule.",
      },
      {
        id: "B",
        text: "Add an inbound security-group rule for every ephemeral port from 0.0.0.0/0 because security groups are stateless.",
        rationale:
          "Security groups are stateful and already allow response traffic for an initiated connection. A broad inbound rule adds exposure and does not address the stateless network ACL rejection.",
      },
      {
        id: "C",
        text: "Change the network ACL outbound rule to allow source port 443 only, because HTTPS clients always originate on port 443.",
        rationale:
          "Clients normally use ephemeral source ports and connect to destination port 443. Matching only source port 443 models the tuple backward and continues blocking valid traffic.",
      },
      {
        id: "D",
        text: "Replace the network ACL with AWS WAF because a web ACL tracks all TCP return flows for a subnet.",
        rationale:
          "WAF is not a subnet routing control and does not track arbitrary instance TCP flows. It cannot replace network ACL behavior in this path.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-52",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["VPC", "S3", "IAM"],
    select: 1,
    prompt:
      "Instances in private subnets must read only s3://approved-artifacts through an S3 gateway VPC endpoint. Their role identity policy currently allows that bucket, but the endpoint policy allows s3:* on *. Security wants the endpoint itself to prevent use for any other bucket without assuming that the endpoint policy grants access. What should be changed?",
    options: [
      {
        id: "A",
        text: "Restrict the endpoint policy to the required S3 actions on the approved bucket and object ARNs, and retain the scoped role and bucket permissions as separate required allows.",
        rationale:
          "A VPC endpoint policy is a resource-level filter, not a grant. Narrowing it prevents this endpoint from carrying requests to other buckets, while IAM and the bucket policy still must authorize the approved access, preserving layered least privilege at no added appliance cost.",
      },
      {
        id: "B",
        text: "Remove all S3 permissions from the instance role because an Allow in the endpoint policy independently grants GetObject.",
        rationale:
          "Endpoint policies do not grant permissions to principals. Without an applicable IAM or resource-policy allow, the approved reads are implicitly denied.",
      },
      {
        id: "C",
        text: "Keep the full-access endpoint policy and add a DNS record that names only approved-artifacts.",
        rationale:
          "DNS naming does not constrain S3 authorization, and callers can address other buckets through the endpoint. The broad endpoint policy leaves the exfiltration path available to any otherwise authorized role.",
      },
      {
        id: "D",
        text: "Attach a security group to the S3 gateway endpoint that lists the approved bucket ARN as a destination.",
        rationale:
          "Gateway endpoints do not use security groups, and security-group rules cannot contain S3 bucket ARNs. The endpoint policy is the control that filters service resources.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-53",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["API Gateway", "VPC", "IAM"],
    select: 2,
    prompt:
      "A private API Gateway REST API should be callable only through interface endpoint vpce-0def5678 and only by two application roles in account 111122223333. DNS reachability alone must not authorize requests. Which TWO policy layers should enforce these restrictions? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Use the API resource policy to allow the two role principals and restrict requests with aws:SourceVpce equal to vpce-0def5678.",
        rationale:
          "The resource policy binds invocation to both approved identities and the expected private endpoint context. This prevents another reachable endpoint or unapproved principal from using the API and expresses the service-side least-privilege boundary.",
      },
      {
        id: "B",
        text: "Use the interface endpoint policy to allow execute-api:Invoke only for the intended API and approved principals, with their IAM policies also granting the required method access.",
        rationale:
          "The endpoint policy filters what may traverse that endpoint but does not grant invocation by itself. Combining its scoped filter with principal IAM authorization and the API policy creates layered enforcement without a proxy fleet.",
      },
      {
        id: "C",
        text: "Set private DNS to true and remove all API and IAM authorization because successful name resolution proves identity.",
        rationale:
          "Private DNS controls name resolution, not caller authorization. Any principal with network reachability could attempt invocation if the policy layers were removed.",
      },
      {
        id: "D",
        text: "Allow Principal * in the API resource policy and rely only on the VPC CIDR 10.0.0.0/8 as a user identity.",
        rationale:
          "A private source address does not identify one of the two roles, and broad RFC1918 ranges may span many untrusted workloads. This fails the principal constraint.",
      },
      {
        id: "E",
        text: "Attach an S3 gateway endpoint policy to the API because all VPC endpoint policies apply globally to every AWS service.",
        rationale:
          "Endpoint policies are attached to a specific endpoint and service. An S3 gateway endpoint cannot govern execute-api traffic or the private API.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-54",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["Network Firewall", "VPC", "Transit Gateway"],
    select: 1,
    prompt:
      "A centralized inspection VPC routes branch traffic through AWS Network Firewall before a transit gateway. Intermittent sessions fail because forward traffic crosses firewall endpoint A while return traffic crosses endpoint B in another Availability Zone. The stateful rules are correct. Which architectural change addresses the actual cause?",
    options: [
      {
        id: "A",
        text: "Correct the route tables and transit-gateway appliance-mode design so both directions of each flow traverse the same stateful firewall endpoint, using zonal paths where appropriate.",
        rationale:
          "Stateful inspection requires symmetric flow visibility. Appliance mode and aligned zonal routing preserve flow affinity, fixing the failures without weakening rules or overprovisioning broad permits.",
      },
      {
        id: "B",
        text: "Change every stateful rule to PASS for all protocols so either endpoint can infer the missing half of a session.",
        rationale:
          "A permissive rule does not give an endpoint state for packets that traversed another endpoint. It also removes the required inspection boundary and expands exposure.",
      },
      {
        id: "C",
        text: "Attach AWS WAF to the transit gateway so it can synchronize TCP state across Availability Zones.",
        rationale:
          "WAF cannot associate with a transit gateway and does not manage arbitrary network flow symmetry. The route architecture, not HTTP rules, is failing.",
      },
      {
        id: "D",
        text: "Disable Network Firewall logging because writing logs causes asymmetric packet delivery.",
        rationale:
          "Logging does not select the return endpoint. Disabling it removes diagnostic and compliance evidence while leaving asymmetric routes unchanged.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-55",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["Route 53 Resolver DNS Firewall", "Network Firewall"],
    select: 1,
    prompt:
      "Private workloads use Route 53 Resolver and must be prevented from resolving known command-and-control domains. The company also needs separate inspection of non-DNS egress flows at the VPC boundary. It prefers managed controls and wants to avoid pretending that DNS filtering inspects encrypted application payloads. Which design is correct?",
    options: [
      {
        id: "A",
        text: "Associate Route 53 Resolver DNS Firewall rule groups with the VPCs for domain-list enforcement, and route the required egress paths through AWS Network Firewall for network inspection.",
        rationale:
          "DNS Firewall blocks or alerts on Resolver queries using domain rules, while Network Firewall handles routed non-DNS flows. Separating the mechanisms meets both requirements with managed controls and avoids granting either service capabilities it does not have.",
      },
      {
        id: "B",
        text: "Use DNS Firewall alone because a blocked DNS query decrypts and inspects every later HTTPS payload to that destination.",
        rationale:
          "DNS Firewall evaluates DNS questions, not subsequent TLS payloads or connections made directly to IP addresses. It cannot satisfy the broader egress-inspection requirement alone.",
      },
      {
        id: "C",
        text: "Use Network Firewall only as a Route 53 hosted-zone service that changes authoritative DNS records for malicious domains.",
        rationale:
          "Network Firewall is a routed VPC firewall and does not manage hosted-zone records. This assignment omits the purpose-built Resolver query control.",
      },
      {
        id: "D",
        text: "Use an ALB security group to deny domain names in outbound rules for every private instance.",
        rationale:
          "Security groups use IP addresses, prefix lists, and ports rather than arbitrary DNS-name deny lists, and an ALB security group does not govern all workload egress.",
      },
    ],
    correct: ["A"],
  },
  {
    "id": "MCQ-56",
    "domainId": "infrastructure",
    "officialDomainId": "infrastructure-security",
    "services": [
      "PrivateLink",
      "VPC",
      "NLB"
    ],
    "select": 1,
    "prompt": "A service provider in account 111122223333 must expose one internal HTTPS service to application VPCs in account 444455556666. Some consumer VPCs have CIDR ranges that overlap the provider VPC, no consumer should receive general network reachability, and the service must stay off the public internet. Which architecture meets these constraints with the least routing overhead?",
    "options": [
      {
        "id": "A",
        "text": "Publish the service through an AWS PrivateLink endpoint service backed by a Network Load Balancer, allow only the approved consumer principals, and create interface endpoints with scoped security groups in the consumer VPCs.",
        "rationale": "PrivateLink places service interfaces inside each consumer VPC and does not require routable, nonoverlapping CIDRs between VPCs. Principal acceptance and endpoint security groups limit access to the one service, while the managed endpoint path avoids public exposure and broad peering-route operations."
      },
      {
        "id": "B",
        "text": "Create VPC peering connections and add routes for every provider and consumer subnet, including the overlapping CIDR ranges.",
        "rationale": "VPC peering does not support overlapping CIDR ranges and would provide broader network-level connectivity than the single service requires. Route maintenance also grows with every consumer VPC."
      },
      {
        "id": "C",
        "text": "Attach all VPCs to one transit gateway and assume it translates overlapping addresses automatically.",
        "rationale": "A transit gateway does not perform the address translation needed to resolve overlapping CIDRs. It also creates a routed network domain rather than the narrowly published service boundary."
      },
      {
        "id": "D",
        "text": "Make the Network Load Balancer internet-facing and permit 0.0.0.0/0 so consumers do not need routes.",
        "rationale": "A public listener violates the private-service requirement and exposes the origin beyond the approved accounts. Broad source access also removes the principal and network restrictions required by least privilege."
      }
    ],
    "correct": [
      "A"
    ]
  },
  {
    id: "MCQ-57",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["Inspector", "EC2", "ECR", "Lambda"],
    select: 1,
    prompt:
      "The vulnerability program needs one managed service to continuously assess supported EC2 instances, scan ECR container images, and inspect supported Lambda functions for software vulnerabilities. The service may report exposure and CVEs, but application owners must retain approval over patch deployment. Which choice fits?",
    options: [
      {
        id: "A",
        text: "Amazon Inspector, integrated with the organization's central finding workflow and remediation process.",
        rationale:
          "Inspector continuously inventories and assesses the supported EC2, ECR, and Lambda targets and produces prioritized vulnerability findings. It does not silently patch workloads, so owners can use least-privilege deployment roles and existing change approvals for remediation.",
      },
      {
        id: "B",
        text: "Amazon GuardDuty, configured to automatically replace every package that has a CVE.",
        rationale:
          "GuardDuty detects threats from telemetry and does not act as a package vulnerability scanner or patch engine. It cannot provide the requested three-target CVE program.",
      },
      {
        id: "C",
        text: "Amazon Macie, configured to classify executable packages in EC2 memory and rebuild ECR images.",
        rationale:
          "Macie discovers sensitive data in S3; it neither scans EC2 memory for CVEs nor rebuilds container images. The workload and mechanism do not match.",
      },
      {
        id: "D",
        text: "AWS WAF, attached to ECR repositories and Lambda versions to enumerate their installed libraries.",
        rationale:
          "WAF filters web requests for supported front ends and cannot attach to repositories or inspect deployed package inventories. It does not fulfill vulnerability management.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-58",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM", "Organizations", "S3"],
    select: 1,
    prompt:
      "A role in member account 111122223333 has an identity policy that allows s3:PutObject to a deployment bucket. Its permissions boundary also allows that action, and the bucket policy allows the role. An SCP attached to the account's OU explicitly denies s3:PutObject. There are no other policies. What is the authorization result?",
    options: [
      {
        id: "A",
        text: "Allow, because three policy types allow the request and only one policy type denies it.",
        rationale:
          "IAM evaluation does not count matching policies or use a majority. One applicable explicit deny is decisive regardless of the identity, boundary, and resource-policy allows.",
      },
      {
        id: "B",
        text: "Explicit deny, because the SCP deny limits the member-account role and overrides every applicable allow.",
        rationale:
          "The role is a principal in a member account governed by the SCP, so the explicit deny ends evaluation. The boundary is only a ceiling and the other allows cannot override the organization guardrail, preserving the centrally required restriction.",
      },
      {
        id: "C",
        text: "Implicit deny, because an SCP never participates in a request that also has a bucket policy.",
        rationale:
          "SCPs limit member principals even when a resource policy is involved. Because a matching Effect Deny statement exists, the result is explicit rather than implicit denial.",
      },
      {
        id: "D",
        text: "Allow, because the permissions boundary grants PutObject independently of the SCP.",
        rationale:
          "A boundary does not grant permission and cannot neutralize an SCP. It only limits permissions that another policy grants.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-59",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM", "S3"],
    select: 2,
    prompt:
      "A same-account S3 bucket policy is being reviewed. No applicable policy contains an explicit deny and no organization policy blocks the request. The policy team is comparing a resource-policy grant to IAM user ARN arn:aws:iam::111122223333:user/Ana with a grant to IAM role ARN arn:aws:iam::111122223333:role/ReportRole. Both principals have permissions boundaries that omit s3:GetObject. Which TWO statements are correct? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "A direct same-account resource-policy allow to Ana's IAM user ARN can grant GetObject despite the implicit deny created by omission from her identity policy or boundary.",
        rationale:
          "For an IAM user ARN in the same account, the resource-based grant is not limited by implicit denies in the user's identity policy or permissions boundary. The absence of any explicit deny is essential; the bucket grant supplies only the scoped object access requested.",
      },
      {
        id: "B",
        text: "A resource-policy allow to the ReportRole IAM role ARN remains limited by the role's permissions boundary, so the omitted GetObject action is not effective.",
        rationale:
          "A grant to the role ARN is evaluated within the role principal's permission limits. Because the boundary does not allow GetObject, the role-ARN grant does not bypass that ceiling, preserving the administrator's least-privilege boundary.",
      },
      {
        id: "C",
        text: "Either resource-policy grant would override a matching explicit deny in an SCP because resource policies are evaluated last.",
        rationale:
          "Policy order does not let an allow override an explicit deny. An applicable SCP deny would still block the member principal regardless of the bucket policy.",
      },
      {
        id: "D",
        text: "A permissions boundary grants every action it mentions, so neither principal needs an identity or resource-policy allow.",
        rationale:
          "A boundary defines a maximum permission set and never grants access. An allow must still come from an identity- or resource-based policy.",
      },
      {
        id: "E",
        text: "All resource-policy principal forms have identical interactions with implicit denies, so user ARNs, role ARNs, and role-session ARNs are interchangeable.",
        rationale:
          "The principal form changes evaluation behavior: direct grants to users, roles, and role sessions do not all interact with implicit identity, boundary, and session limits in the same way. Treating them as interchangeable creates authorization errors.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-60",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM", "S3"],
    select: 1,
    prompt:
      "A bucket policy uses an Effect Deny statement with NotPrincipal to exclude everyone except arn:aws:iam::111122223333:role/BackupRole. After a permissions boundary is attached to BackupRole, its otherwise authorized backup requests are denied. The team must retain an explicit deny for all unapproved principals without triggering the permissions-boundary NotPrincipal trap. What should it do?",
    options: [
      {
        id: "A",
        text: "Keep Deny with NotPrincipal and add BackupRole to more identity policies until one allow outranks the deny.",
        rationale:
          "An allow cannot outrank an explicit deny. AWS warns that a resource-policy Deny with NotPrincipal always denies IAM principals with permissions boundaries, regardless of the listed exception.",
      },
      {
        id: "B",
        text: "Replace NotPrincipal with Principal * and an ArnNotEquals condition on aws:PrincipalArn for the approved BackupRole ARN.",
        rationale:
          "The condition-based deny excludes the approved role by its request-context principal ARN without the boundary interaction of NotPrincipal. Everyone else still meets the explicit deny, preserving the restrictive control and the role's least-privilege boundary.",
      },
      {
        id: "C",
        text: "Remove the permissions boundary because boundaries are grants and therefore conflict with every resource policy deny.",
        rationale:
          "Boundaries are permission ceilings, not grants, and they do not conflict with every deny. Removing the boundary discards an independent least-privilege safeguard instead of correcting the known NotPrincipal pattern.",
      },
      {
        id: "D",
        text: "Change the statement to Allow with NotPrincipal so all principals except BackupRole receive backup access.",
        rationale:
          "That reverses the intended authorization and broadly permits unapproved principals while potentially excluding the backup role. It does not implement the required explicit-deny guardrail.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-61",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM", "STS", "Organizations", "VPC"],
    select: 3,
    prompt:
      "An architect is documenting how a role session in a member account is authorized when it calls an AWS service through a VPC endpoint. The design uses a role identity policy, a permissions boundary, an STS session policy, an SCP, an endpoint policy, and a resource policy that grants to the IAM role ARN rather than directly to a role-session ARN. Which THREE statements accurately describe this evaluation? (Choose THREE.)",
    options: [
      {
        id: "A",
        text: "The STS session policy can narrow the session but cannot add an action that the role's identity-based permissions do not provide.",
        rationale:
          "For identity-policy permissions and resource grants to the IAM role ARN, session permissions are intersected with the session policy, so it can only reduce access and cannot overcome an explicit deny. A direct same-account grant to a role-session ARN is a separate edge case deliberately excluded by the prompt.",
      },
      {
        id: "B",
        text: "The VPC endpoint policy filters requests that use that endpoint and does not independently grant the role permission to call the service.",
        rationale:
          "Endpoint policies define what may traverse the endpoint, while IAM and resource policies still must authorize the API. This layered filter can reduce exfiltration paths without becoming a substitute identity policy.",
      },
      {
        id: "C",
        text: "An explicit deny in the SCP governing the member-account role overrides applicable allows in the identity and resource policies.",
        rationale:
          "SCPs cap permissions for principals in member accounts, and their explicit denies are decisive. Neither a session policy nor a resource-policy allow can restore the denied operation.",
      },
      {
        id: "D",
        text: "A permissions boundary grants every listed action to the role session even if no identity or resource policy allows it.",
        rationale:
          "A boundary only limits potential permissions. Listing an action in it supplies no grant, so the request remains implicitly denied without an allow.",
      },
      {
        id: "E",
        text: "A resource-policy allow always overrides an explicit endpoint-policy deny because the endpoint is only a network device.",
        rationale:
          "An endpoint policy is an authorization filter for traffic through that endpoint. Its applicable explicit deny blocks the path even when a resource policy allows the principal.",
      },
      {
        id: "F",
        text: "The SCP also constrains roles in the Organizations management account in exactly the same way as member roles.",
        rationale:
          "SCPs do not restrict principals in the management account. The organization must minimize workloads and standing access there rather than assuming member-account SCP coverage.",
      },
    ],
    correct: ["A", "B", "C"],
  },
  {
    id: "MCQ-62",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["STS", "IAM", "CloudTrail"],
    select: 1,
    prompt:
      "A workforce broker assumes a support role and may then chain into account-specific roles. Auditors need the original workforce user ID to persist in CloudTrail through role chaining, and users must not be able to change that ID after the first assumption. Which STS feature should the trust design require?",
    options: [
      {
        id: "A",
        text: "Require sts:SourceIdentity on the initial assumption, and authorize sts:SetSourceIdentity in the caller permissions and target trust policy at every role-chaining hop.",
        rationale:
          "SourceIdentity is recorded in CloudTrail, persists through role chaining, and cannot be changed after it is set. The initial target must require the value, and each later hop must permit sts:SetSourceIdentity in both the calling role's permissions and the next role's trust policy or the chained assumption fails.",
      },
      {
        id: "B",
        text: "Put the workforce user ID only in RoleSessionName and allow each chained user to replace it freely.",
        rationale:
          "RoleSessionName is useful context but can be selected again on later assumptions and does not provide the immutable, transitive identity requirement. Allowing replacement undermines audit attribution.",
      },
      {
        id: "C",
        text: "Use sts:ExternalId as the employee's display name because ExternalId is automatically copied through every role chain.",
        rationale:
          "ExternalId is a cross-account confused-deputy control supplied on an AssumeRole request, not a persistent workforce identity field. It is not automatically propagated through role chains.",
      },
      {
        id: "D",
        text: "Store the user ID in an S3 object and infer the actor from the object's last-modified time.",
        rationale:
          "A mutable side file is not cryptographically tied to STS sessions and cannot reliably attribute individual API calls. It adds operational overhead without satisfying immutable propagation.",
      },
    ],
    correct: ["A"],
  },
  {
    "id": "MCQ-63",
    "domainId": "iam",
    "officialDomainId": "identity-access-management",
    "services": [
      "IAM",
      "STS"
    ],
    "select": 2,
    "prompt": "A target role in account 111122223333 trusts the exact ARN of a deployment role in account 444455556666. The deployment role was deleted and recreated with the same name, and AssumeRole now fails even though its identity policy still allows the target ARN and no organization policy denies the request. Which TWO statements explain and safely correct the failure? (Choose TWO.)",
    "options": [
      {
        "id": "A",
        "text": "Deleting the trusted role invalidated the principal-ID mapping stored in the target trust policy; recreating the same role name and ARN text did not restore that relationship.",
        "rationale": "IAM translates a role ARN in a Principal element to the role unique principal ID when the policy is saved. The recreated role has a new principal ID, so the stale trust entry no longer authorizes it despite the familiar ARN text."
      },
      {
        "id": "B",
        "text": "Update the target trust policy by selecting the newly created deployment role ARN again, and keep the trust limited to that role after verifying its source-account permissions.",
        "rationale": "Saving the new exact ARN resolves it to the new principal ID and restores only the intended cross-account trust. The source identity allow and target trust must both permit AssumeRole, preserving least privilege without wildcard principals or additional infrastructure."
      },
      {
        "id": "C",
        "text": "Change Principal to the entire 444455556666 account root because an account principal can never delegate trust to other identities.",
        "rationale": "Trusting the account principal delegates authority to that account and is broader than the one deployment role. Account administrators can use identity policies to select principals, so this change expands the trust boundary unnecessarily."
      },
      {
        "id": "D",
        "text": "Attach a permissions boundary that allows sts:AssumeRole to the target role and remove the target trust policy.",
        "rationale": "A permissions boundary does not grant access or replace a role trust policy. Cross-account AssumeRole still requires both source-side permission and target-side trust."
      },
      {
        "id": "E",
        "text": "Reuse the former RoleSessionName because STS resolves a deleted role unique principal ID from the session name.",
        "rationale": "RoleSessionName labels a newly issued session and does not restore a deleted principal identity. The stale principal-ID relationship in the trust policy remains unresolved."
      }
    ],
    "correct": [
      "A",
      "B"
    ]
  },
  {
    id: "MCQ-64",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM", "STS", "S3"],
    select: 1,
    prompt:
      "A bucket policy in account 111122223333 grants s3:GetObject directly to the specific session principal arn:aws:sts::111122223333:assumed-role/ReportRole/run-42. The role identity policy and permissions boundary omit GetObject. The governing SCP and RCP both permit s3:GetObject, and no identity policy, boundary, session policy, or bucket policy contains an applicable explicit deny. What is the result for that exact session?",
    options: [
      {
        id: "A",
        text: "Allow, because the resource policy grants directly to the role-session principal and the omitted permissions are only implicit denies.",
        rationale:
          "A same-account grant directly to a role-session ARN is not limited by implicit denies in the parent role's identity policy, permissions boundary, or session policy. The narrowly named session therefore receives the object permission, though any applicable explicit deny would still win.",
      },
      {
        id: "B",
        text: "Explicit deny, because every action omitted from a permissions boundary becomes an Effect Deny statement.",
        rationale:
          "Omission from a boundary is an implicit deny, not an explicit-deny statement. The distinction matters for a resource grant made directly to this role-session principal.",
      },
      {
        id: "C",
        text: "Implicit deny, because resource policies can grant only to IAM role ARNs and never to assumed-role session principals.",
        rationale:
          "Resource policies can name role-session principals, although doing so is operationally brittle because session ARNs are specific. The stated direct grant is valid for run-42.",
      },
      {
        id: "D",
        text: "Allow for every session of ReportRole because a grant to one assumed-role session automatically expands to the parent role.",
        rationale:
          "The grant names one session principal and does not become a wildcard grant to all role sessions. Other sessions need their own applicable authorization.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-65",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM", "S3", "Organizations"],
    select: 1,
    prompt:
      "A data bucket should deny direct access by principals outside organization o-a1b2c3d4e5, except for one audited vendor role arn:aws:iam::444455556666:role/ApprovedExchange. AWS service principals that deliver required logs must continue working. Which resource-policy pattern best implements the perimeter without using a broad external allow?",
    options: [
      {
        id: "A",
        text: "Use a Principal * explicit deny for requests outside aws:PrincipalOrgID o-a1b2c3d4e5, with a separate ArnNotEquals exception for the ApprovedExchange aws:PrincipalArn and an exception for aws:PrincipalIsAWSService; grant the vendor only required object actions in a separate allow.",
        rationale:
          "The deny blocks unapproved external identities even if another allow appears, while the ARN exception preserves the single vendor path and the service-principal exception preserves log delivery. A separate narrow allow still must authorize the vendor, keeping data access least privileged and auditable.",
      },
      {
        id: "B",
        text: "Allow Principal * whenever aws:PrincipalOrgID is absent because external vendors do not have the organization key.",
        rationale:
          "Most external principals lack the key, so this condition broadly authorizes the population the perimeter is meant to deny. It is not limited to the approved vendor.",
      },
      {
        id: "C",
        text: "Use aws:ResourceOrgID to identify the vendor's principal account and omit all principal conditions.",
        rationale:
          "aws:ResourceOrgID describes the organization that owns the requested resource, not the caller. It cannot distinguish the approved vendor from other external principals.",
      },
      {
        id: "D",
        text: "Place the external vendor under an SCP in o-a1b2c3d4e5 without inviting its account to the organization.",
        rationale:
          "SCPs cannot be attached to an account outside the organization and do not govern an external principal merely because it accesses an organization resource. The bucket resource policy must enforce this perimeter.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-66",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["Organizations", "IAM"],
    select: 2,
    prompt:
      "A security architect is deciding whether to use service control policies or resource control policies in AWS Organizations. The design must distinguish controls on organization principals from controls on supported resources, including requests made by external principals. Which TWO statements are correct? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "An SCP limits the maximum permissions of principals in governed member accounts, but it does not restrict an external principal solely because that principal accesses a resource in a member account.",
        rationale:
          "SCP evaluation follows the member-account principal, so it can cap that principal's requests even to external resources. It is not the resource-side organization guardrail for an unrelated external caller.",
      },
      {
        id: "B",
        text: "An RCP limits the maximum permissions available on supported resources in governed member accounts and can restrict access from principals outside the organization.",
        rationale:
          "RCPs attach on the resource-owning side and remain relevant when an external principal calls a supported member resource. This closes a gap an SCP alone cannot cover, while still requiring ordinary policies to grant legitimate access.",
      },
      {
        id: "C",
        text: "Both SCPs and RCPs grant every listed action, so account policies are optional when either policy contains Allow.",
        rationale:
          "Both policy families establish maximum permissions and do not grant access. Identity and resource policies still need applicable allows, and explicit denies still prevail.",
      },
      {
        id: "D",
        text: "SCPs restrict the Organizations management account, so workloads there receive the same guardrails as member workloads.",
        rationale:
          "SCPs do not apply to principals in the management account. Placing workloads there would bypass the expected member guardrail and expand risk.",
      },
      {
        id: "E",
        text: "An RCP changes the permissions boundary attached to every role and has no effect on resource-based authorization.",
        rationale:
          "RCPs are organization policies for supported resources, not IAM permissions boundaries. Their purpose is to constrain resource-side effective permission, including resource-policy access.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-67",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["STS", "IAM"],
    select: 1,
    prompt:
      "An operator has a 10-hour federated session and uses it to assume an incident role, then chains from that role into a workload role. The operator requests a four-hour workload-role session because that role's MaxSessionDuration is eight hours. STS rejects the requested duration. What limit caused the rejection?",
    options: [
      {
        id: "A",
        text: "Role chaining limits the chained AssumeRole session to a maximum of one hour, regardless of the workload role's longer MaxSessionDuration.",
        rationale:
          "The second assumption is role chaining, for which STS permits at most 3,600 seconds. Requesting one hour or less meets the API constraint and limits incident standing time without changing the role's normal direct-assumption setting.",
      },
      {
        id: "B",
        text: "Every STS session is limited to 15 minutes whenever the original user authenticated through federation.",
        rationale:
          "Federation does not impose a universal 15-minute maximum. The relevant special constraint is the one-hour role-chaining limit.",
      },
      {
        id: "C",
        text: "MaxSessionDuration is ignored only because the incident role has a permissions boundary.",
        rationale:
          "Permissions boundaries govern allowed actions, not STS credential duration. The rejection occurs even without a boundary when a chained request exceeds one hour.",
      },
      {
        id: "D",
        text: "The workload role must allow iam:PassRole for itself before STS can issue a session longer than one hour.",
        rationale:
          "iam:PassRole applies when passing a role to an AWS service and does not control AssumeRole duration. Self-PassRole cannot remove the chaining limit.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-68",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["VPC", "S3", "IAM"],
    select: 1,
    prompt:
      "A role's identity policy and an S3 bucket policy both allow s3:GetObject for a report. The request goes through gateway endpoint vpce-0123456789abcdef0, whose endpoint policy contains an explicit deny for GetObject on that report prefix. No other route to S3 is available from the subnet. What happens to this request?",
    options: [
      {
        id: "A",
        text: "It is explicitly denied on this path because the matching endpoint-policy deny overrides the identity and bucket allows.",
        rationale:
          "The endpoint policy participates as an authorization filter for requests using the endpoint. Its explicit deny is decisive, so the report remains blocked without changing broader bucket access from other approved paths.",
      },
      {
        id: "B",
        text: "It is allowed because endpoint policies control routing only and are not part of authorization.",
        rationale:
          "Gateway endpoint policies filter service requests and can explicitly deny actions or resources. Route availability does not bypass that policy evaluation.",
      },
      {
        id: "C",
        text: "It is allowed because a bucket resource policy always has higher precedence than a VPC endpoint policy.",
        rationale:
          "AWS policy evaluation does not assign resource-policy allows precedence over explicit denies. The bucket allow cannot neutralize the endpoint deny.",
      },
      {
        id: "D",
        text: "It is implicitly denied because endpoint policies cannot contain explicit Deny statements.",
        rationale:
          "Endpoint policies can contain explicit denies. Because one matches this request, the outcome is explicit rather than an absence-of-allow implicit deny.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-69",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS", "IAM"],
    select: 1,
    prompt:
      "A customer managed KMS key in account 111122223333 has a key policy that names only a key-administration role and omits the account-principal delegation statement. An application role in the same account has an IAM policy allowing kms:Decrypt on the key, but decrypt calls are denied. Security wants to continue managing application usage through narrowly scoped IAM policies rather than editing the key policy for every role. What should be changed?",
    options: [
      {
        id: "A",
        text: "Add the account principal arn:aws:iam::111122223333:root to the key policy in the standard statement that enables IAM policies, then retain a scoped kms:Decrypt allow on the application role.",
        rationale:
          "The account-principal statement delegates authorization management to the account's IAM policies; it does not give every role automatic key use. The role's resource-scoped IAM allow then supplies least-privilege Decrypt, while key administration remains separate and onboarding avoids repeated key-policy edits.",
      },
      {
        id: "B",
        text: "Attach AdministratorAccess to the application role because identity policies always override a restrictive KMS key policy.",
        rationale:
          "Without key-policy delegation or a direct key-policy grant, a broader IAM allow is ineffective. AdministratorAccess also gives unrelated destructive permissions and fails least privilege.",
      },
      {
        id: "C",
        text: "Create an alias with the same name as the key and grant Decrypt on the alias only.",
        rationale:
          "An alias does not alter the key's authorization model and is not a resource that independently grants cryptographic use. The missing key-policy delegation remains unresolved.",
      },
      {
        id: "D",
        text: "Make the key policy Principal * for kms:* so IAM evaluation is no longer needed.",
        rationale:
          "A wildcard full-access key policy exposes both data-plane and administrative operations far beyond the application. It discards the required centralized least-privilege model.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-70",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS", "EBS", "IAM"],
    select: 2,
    prompt:
      "An autoscaling service integration creates encrypted EBS resources under one customer managed KMS key. It needs short-lived delegated cryptographic permissions for AWS resources and occasionally must use a newly created grant before KMS eventual consistency converges. The deployment role must not receive general key administration. Which TWO controls address these requirements? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Allow kms:CreateGrant only on the required key and require the kms:GrantIsForAWSResource condition to be true for the service-integrated workflow.",
        rationale:
          "The key scope and GrantIsForAWSResource condition confine grant creation to an AWS-resource integration rather than arbitrary delegation. The service gets only the operations encoded in each grant, avoiding broad key-administrator access and reducing manual policy churn during scaling.",
      },
      {
        id: "B",
        text: "Pass the grant token returned by CreateGrant with immediate cryptographic requests that cannot wait for eventual consistency.",
        rationale:
          "A grant token lets KMS recognize the new grant immediately while it propagates. This meets the timing requirement without retrying with elevated permissions or opening a long-lived key-policy allow.",
      },
      {
        id: "C",
        text: "Grant the deployment role kms:* because a KMS grant cannot restrict operations or encryption context.",
        rationale:
          "Grants explicitly enumerate allowed operations and can use supported constraints. kms:* would add policy, deletion, disablement, and unrelated administrative powers that autoscaling does not need.",
      },
      {
        id: "D",
        text: "Use an S3 bucket ACL as the grant token because all AWS resource grants are stored in S3.",
        rationale:
          "KMS grants are KMS authorization objects, and their tokens come from KMS APIs. S3 ACLs neither represent KMS permissions nor address propagation.",
      },
      {
        id: "E",
        text: "Schedule the KMS key for deletion after every scale-in event so all grants are automatically retired.",
        rationale:
          "Key deletion threatens every remaining encrypted volume and is not grant lifecycle management. Grants can be retired or revoked without destroying the encryption key.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-71",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS"],
    select: 1,
    prompt:
      "A regulated workload uses a symmetric customer managed KMS key with imported key material. Policy requires a controlled cryptographic rotation now, but the team must not claim that AWS will generate and rotate imported material on an automatic annual schedule. Which statement is accurate?",
    options: [
      {
        id: "A",
        text: "Use the supported on-demand rotation workflow for eligible imported symmetric key material; EnableKeyRotation automatic rotation is not supported for a key with imported material.",
        rationale:
          "Imported symmetric material supports controlled on-demand rotation, while automatic rotation through EnableKeyRotation applies to supported AWS KMS-generated material rather than this origin. The on-demand workflow gives the team an auditable rotation event without misstating key custody or automation.",
      },
      {
        id: "B",
        text: "Call EnableKeyRotation and KMS will automatically generate replacement imported material every year without customer input.",
        rationale:
          "KMS does not enable automatic rotation for imported key material or generate customer-imported bytes on the customer's behalf. The API does not satisfy this key-origin constraint.",
      },
      {
        id: "C",
        text: "Move the alias to a new key and assume all old ciphertext is transparently re-encrypted under the alias target.",
        rationale:
          "Aliases route future API requests but are not embedded as cryptographic key material and do not rewrite ciphertext. Existing ciphertext still depends on the original key material.",
      },
      {
        id: "D",
        text: "Export the currently stored material from KMS, modify it, and upload it again as an automatic rotation.",
        rationale:
          "KMS does not export imported key material after import. Rotation must use retained customer material and supported import or on-demand procedures, not an export from KMS.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-72",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS"],
    select: 3,
    prompt:
      "A disaster-recovery design uses an AWS KMS multi-Region primary key in us-east-1 and a related replica in us-west-2. The application expects ciphertext portability but security teams in each Region need independent authorization and naming. Which THREE statements about related multi-Region keys are correct? (Choose THREE.)",
    options: [
      {
        id: "A",
        text: "The related primary and replica share the same key ID and key material, enabling compatible ciphertext to be decrypted in either Region when authorization permits.",
        rationale:
          "Shared key material and key ID provide the cryptographic interoperability needed for regional recovery. Decryption still requires a request to an available regional KMS endpoint and applicable permissions, so portability does not bypass access control.",
      },
      {
        id: "B",
        text: "Each related key has an independent key policy and independent grants that must be administered in its own Region.",
        rationale:
          "KMS does not synchronize policies or grants between related keys. Independent regional authorization lets teams enforce least privilege and compliance separately, but the DR runbook must configure both to avoid recovery failures.",
      },
      {
        id: "C",
        text: "Aliases are regional and independent; creating or changing an alias for the primary does not create or update an alias for the replica.",
        rationale:
          "Aliases are separate regional resources and are not shared properties of related keys. Managing them explicitly avoids incorrect cross-Region references and keeps naming changes from silently altering the recovery environment.",
      },
      {
        id: "D",
        text: "The primary key policy is automatically copied to every replica and cannot differ for compliance reasons.",
        rationale:
          "Policies are independent, so a replica can and must have its own authorization configuration. Assuming synchronization can leave either an outage or excessive regional access.",
      },
      {
        id: "E",
        text: "A multi-Region key creates one global KMS endpoint that automatically fails every API request over to another Region.",
        rationale:
          "KMS API endpoints remain regional, and applications or infrastructure must direct requests to the intended related key. Multi-Region keys provide material portability, not automatic endpoint failover.",
      },
      {
        id: "F",
        text: "A grant created on the primary is globally effective on the replica because grants are embedded in shared key material.",
        rationale:
          "Grants are authorization metadata, not key material, and remain regional to the key where they are created. A replica needs its own least-privilege grant when that access is required.",
      },
    ],
    correct: ["A", "B", "C"],
  },
  {
    id: "MCQ-73",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS", "S3"],
    select: 1,
    prompt:
      "A role in account 444455556666 writes to a bucket that must use a customer managed KMS key in account 111122223333. The application passes alias/regulatory-data as the key identifier, but KMS resolves the alias in the caller's account and encryption fails. How should the cross-account key be identified?",
    options: [
      {
        id: "A",
        text: "Use the full cross-account key ARN for the key in 111122223333, and authorize the role in both the key policy and its IAM policy.",
        rationale:
          "The unqualified alias name is resolved in the requester's account, whereas the full key ARN unambiguously selects the bucket owner's account and Region and is the recommended S3 cross-account identifier. A fully qualified alias ARN can be supported by KMS APIs, but matching alias names never synchronize keys or authorization. The scoped key-policy and IAM allows provide the two-sided authorization without granting key administration.",
      },
      {
        id: "B",
        text: "Create the same alias text in both accounts and assume AWS synchronizes the aliases and key policies.",
        rationale:
          "Aliases are independent account-and-Region resources and can point to unrelated keys. Matching names neither selects the external key nor synchronizes authorization.",
      },
      {
        id: "C",
        text: "Use the bucket ARN as the KMS key identifier because S3 derives the external account from the object path.",
        rationale:
          "A bucket ARN is not a KMS key identifier. S3 cannot infer the intended external customer managed key without a valid key ARN or supported identifier.",
      },
      {
        id: "D",
        text: "Use Principal * in the key policy so any alias in any account resolves to this key.",
        rationale:
          "A broad principal does not change alias resolution and would expose key use or administration beyond the approved role. It fails both functionality and least privilege.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-74",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["S3", "KMS"],
    select: 2,
    prompt:
      "A high-request S3 bucket uses SSE-KMS with one customer managed key. The team plans to enable S3 Bucket Keys to lower KMS request cost. Existing key policies constrain kms:Decrypt by an encryption-context object ARN, and compliance requires the team to understand any authorization change before rollout. Which TWO statements are correct? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "S3 Bucket Keys can reduce direct KMS request volume and cost by using a bucket-level key for a limited period instead of calling KMS for every object operation.",
        rationale:
          "The cached bucket-level key reduces per-object KMS calls while objects remain protected with SSE-KMS. This directly addresses cost and request scaling without giving callers additional KMS administrative permissions.",
      },
      {
        id: "B",
        text: "The KMS encryption context uses the bucket ARN when an S3 Bucket Key is used, so policies that require an individual object ARN context must be reviewed and adjusted deliberately.",
        rationale:
          "Bucket Keys change the relevant encryption-context granularity from the object to the bucket. Reviewing that condition prevents an outage or accidental policy broadening and preserves the intended compliance boundary.",
      },
      {
        id: "C",
        text: "Enabling Bucket Keys retroactively rewrites every existing object and removes all prior KMS data keys at no request cost.",
        rationale:
          "The setting does not automatically re-encrypt existing objects; they use a Bucket Key only after a copy, a rewrite, or an UpdateObjectEncryption call that enables it. Each bulk option also has request cost.",
      },
      {
        id: "D",
        text: "Bucket Keys eliminate the need for callers and S3 to be authorized to use the customer managed KMS key.",
        rationale:
          "SSE-KMS authorization still applies. Bucket Keys reduce call frequency rather than replacing key policy, IAM permissions, or KMS access checks.",
      },
      {
        id: "E",
        text: "Bucket Keys are mandatory for DSSE-KMS and transparently cache both layers of DSSE encryption.",
        rationale:
          "S3 Bucket Keys are not supported with DSSE-KMS. This design claim would fail and understates the dual-layer mode's KMS behavior.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-75",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["S3", "KMS"],
    select: 1,
    prompt:
      "A compliance standard requires dual-layer server-side encryption with AWS KMS for a new S3 archive, so the team selects DSSE-KMS. Finance also asks to enable S3 Bucket Keys to reduce the resulting KMS request charges. What should the security architect explain?",
    options: [
      {
        id: "A",
        text: "S3 Bucket Keys are not supported with DSSE-KMS, so the design must budget for the DSSE-KMS request pattern or reconsider the encryption mode only if compliance permits.",
        rationale:
          "DSSE-KMS provides the required dual encryption layers but cannot use the Bucket Key cost optimization. Explicitly accepting the cost preserves the compliance requirement without claiming an unsupported feature or weakening key permissions.",
      },
      {
        id: "B",
        text: "Enable a Bucket Key and S3 will cache both DSSE-KMS layers under one unencrypted bucket secret.",
        rationale:
          "The feature combination is unsupported, and S3 Bucket Keys do not turn KMS protection into an unencrypted secret. This configuration cannot meet the stated design.",
      },
      {
        id: "C",
        text: "Replace DSSE-KMS with SSE-S3 silently because every S3 encryption mode provides identical compliance evidence and key control.",
        rationale:
          "SSE-S3 does not provide the required dual KMS-based layers or customer managed key controls. Changing modes without compliance approval violates the explicit standard.",
      },
      {
        id: "D",
        text: "Create a KMS alias named bucket-key because aliases automatically enable S3 Bucket Keys for DSSE-KMS.",
        rationale:
          "A KMS alias is only a friendly key reference and does not enable an S3 optimization or alter DSSE-KMS compatibility. The unsupported combination remains unsupported.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-76",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["S3", "KMS", "S3 Batch Operations"],
    select: 1,
    prompt:
      "A bucket containing ten million existing SSE-S3 objects changes its default encryption to SSE-KMS with a customer managed key. Compliance requires every existing object to use the KMS key by quarter end, but the team assumes the default setting rewrites stored data automatically. Which plan actually meets the requirement?",
    options: [
      {
        id: "A",
        text: "Use an inventory-driven S3 Batch Operations copy job to copy each existing object onto itself with SSE-KMS headers, after testing key permissions, throughput, versioning impact, and request cost.",
        rationale:
          "Default encryption affects new writes and does not retroactively re-encrypt stored objects. A controlled copy rewrites each object under the KMS key; inventory, staged testing, and cost planning make the large compliance migration measurable and operationally safe. S3 Batch Operations can also run UpdateObjectEncryption, which moves SSE-S3 objects to SSE-KMS without copying the data.",
      },
      {
        id: "B",
        text: "Wait for S3 to re-encrypt all prior versions automatically when the default-encryption API call propagates.",
        rationale:
          "S3 does not rewrite existing objects or versions after a default-encryption change. Waiting leaves the historical population on SSE-S3 past the deadline.",
      },
      {
        id: "C",
        text: "Move a KMS alias to the bucket ARN so every existing SSE-S3 data key becomes a KMS ciphertext.",
        rationale:
          "Aliases point to KMS keys, not buckets, and cannot transform encryption metadata or object ciphertext. Existing objects need an UpdateObjectEncryption call or a copy.",
      },
      {
        id: "D",
        text: "Disable versioning and delete all noncurrent versions before checking whether they meet the retention policy.",
        rationale:
          "Deleting versions can violate retention and destroys data rather than re-encrypting it. Versioning must be included in the migration plan, not removed as a shortcut.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-77",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS", "IAM"],
    select: 1,
    prompt:
      "A processing role in account 444455556666 needs kms:Decrypt on one key owned by account 111122223333. The key policy names the external role for Decrypt, but the role has no identity policy that permits use of the external key. The security team wants no wildcard key access. What is still required?",
    options: [
      {
        id: "A",
        text: "Add a resource-scoped kms:Decrypt allow for the key ARN to the role in 444455556666, while retaining the principal-scoped allow in the key policy.",
        rationale:
          "Cross-account KMS use requires authorization in both the key-owning account and the caller's account. The two narrow allows meet that dual check without granting administration, other keys, or other principals.",
      },
      {
        id: "B",
        text: "Remove the key-policy statement because an external role's identity policy alone always authorizes a KMS key in another account.",
        rationale:
          "An external IAM allow cannot make the other account's KMS key trust the role. Removing the key-policy side leaves the cross-account request unauthorized.",
      },
      {
        id: "C",
        text: "Attach kms:* on * to the role and rely on the role's account root to override the external key policy.",
        rationale:
          "The caller account cannot override a key policy in the owning account, and kms:* on * is unnecessarily broad. It still does not replace owner-side trust.",
      },
      {
        id: "D",
        text: "Create the same key alias in 444455556666 because matching aliases establish cross-account trust automatically.",
        rationale:
          "Aliases are local references and do not establish trust or synchronize keys. Authorization must explicitly cover the external key ARN on both sides.",
      },
    ],
    correct: ["A"],
  },
  {
    "id": "MCQ-78",
    "domainId": "data-protection",
    "officialDomainId": "data-protection",
    "services": [
      "Secrets Manager",
      "KMS",
      "RDS"
    ],
    "select": 2,
    "prompt": "An application uses an RDS database credential that must rotate every 30 days without a code redeployment. The plaintext value must not appear in source control or deployment parameters; only the production application role and the tightly scoped rotation mechanism may retrieve it, and rotation failures must be observable. Which TWO design choices meet these requirements? (Choose TWO.)",
    "options": [
      {
        "id": "A",
        "text": "Store the credential in AWS Secrets Manager, configure supported automatic rotation with a tested rotation function or managed rotation strategy, and alarm on failed rotation events.",
        "rationale": "Secrets Manager manages staged secret versions and scheduled rotation without placing plaintext in deployment artifacts. Testing the rotation path and alarming on failures meets the availability and audit constraints with less recurring manual work than operator-driven password changes."
      },
      {
        "id": "B",
        "text": "Allow the application role secretsmanager:GetSecretValue only on the named secret; give the rotation execution role only the secret and database actions its rotation strategy requires; and constrain customer-key kms:Decrypt use through Secrets Manager where appropriate.",
        "rationale": "The application and rotation identities receive separate, resource-scoped permissions, so the rotation mechanism can read and update staged versions without exposing the credential to other roles. Narrow KMS and database permissions preserve separation of duties while the application fetches the current value without redeployment."
      },
      {
        "id": "C",
        "text": "Enable automatic KMS key rotation and assume it changes the RDS password value stored in every secret.",
        "rationale": "KMS key rotation changes backing cryptographic material while preserving the KMS key identity; it does not generate a new database password or update RDS authentication. The credential would remain unchanged."
      },
      {
        "id": "D",
        "text": "Place the password in a Lambda environment variable shared by all stages and update it manually during each release.",
        "rationale": "A shared deployment value broadens disclosure, couples rotation to code releases, and cannot satisfy the 30-day no-redeployment requirement. It also weakens per-role access control."
      },
      {
        "id": "E",
        "text": "Grant Principal * permission to retrieve the secret because encryption prevents unauthorized callers from seeing plaintext.",
        "rationale": "Secrets Manager authorizes retrieval before returning decrypted data, and broad resource access can combine with KMS permissions or service behavior to expose the credential. Encryption does not replace least-privilege secret authorization."
      }
    ],
    "correct": [
      "A",
      "B"
    ]
  },
  {
    id: "MCQ-79",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS"],
    select: 1,
    prompt:
      "A multi-tenant application uses KMS envelope encryption and supplies tenantId as an encryption-context pair. The team wants ciphertext from tenant-a to fail decryption when a request supplies tenant-b, and it wants key policy or grant conditions to restrict permitted context values. The tenant ID is not confidential. Which statement is correct?",
    options: [
      {
        id: "A",
        text: "Use the encryption context as nonsecret additional authenticated data and require the matching tenant value in KMS policy or grant constraints where supported.",
        rationale:
          "KMS cryptographically binds the context to the ciphertext, so a mismatched tenant value causes decryption failure. Context conditions add tenant-scoped least privilege and audit detail without treating the visible context as a secret or requiring a separate key for every request.",
      },
      {
        id: "B",
        text: "Store a tenant password in the encryption context because KMS encrypts and hides every context value in ciphertext.",
        rationale:
          "Encryption context is logged and is not secret; sensitive values must not be placed there. Its role is authenticated binding and authorization context, not confidential storage.",
      },
      {
        id: "C",
        text: "Omit the context during Decrypt because KMS can recover it secretly from the ciphertext header.",
        rationale:
          "For symmetric KMS operations that used an encryption context, the caller must supply the exact matching pairs for decryption. KMS does not infer and substitute a missing context.",
      },
      {
        id: "D",
        text: "Use a KMS alias as the tenant context because changing the alias automatically invalidates old ciphertext.",
        rationale:
          "Aliases are key references and are not authenticated encryption-context fields. Moving an alias does not invalidate or rebind ciphertext created under the original key.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-80",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Control Tower", "CloudFormation"],
    select: 1,
    prompt:
      "A landing-zone team must reject a noncompliant CloudFormation deployment before it creates resources. The rule checks resource properties in the template, and the team wants the control applied during provisioning rather than discovering the violation afterward or denying unrelated console APIs. Which AWS Control Tower control behavior is required?",
    options: [
      {
        id: "A",
        text: "A proactive control implemented through CloudFormation hooks that evaluates resources before provisioning completes.",
        rationale:
          "Proactive controls inspect supported CloudFormation resources before deployment and fail noncompliant provisioning. This prevents the bad state with less remediation cost while targeting template-based changes rather than granting a broad administrative enforcement role.",
      },
      {
        id: "B",
        text: "A detective control that creates an AWS Config finding only after the resource is running.",
        rationale:
          "A detective control reports deployed noncompliance and supports remediation, but it does not satisfy the requirement to reject the template before resource creation.",
      },
      {
        id: "C",
        text: "A preventive SCP control that edits the CloudFormation template into compliance automatically.",
        rationale:
          "Preventive controls can deny governed API actions but do not rewrite templates. The required property validation before provisioning is the proactive-control mechanism.",
      },
      {
        id: "D",
        text: "A Trusted Advisor check that blocks the stack operation whenever it produces a recommendation.",
        rationale:
          "Trusted Advisor provides recommendations and does not act as a CloudFormation admission control. It cannot reject a stack based on template properties.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-81",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Control Tower", "Organizations", "Config"],
    select: 2,
    prompt:
      "A Control Tower environment needs two guardrails: member-account principals must be prevented from disabling required audit services, and security must continuously identify existing EBS volumes that violate an encryption rule. The first guardrail should deny the API; the second should report state for remediation. Which TWO control descriptions are correct? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Use an applicable preventive control backed by an SCP for the prohibited audit-service APIs in governed member accounts.",
        rationale:
          "A preventive SCP control denies the selected API operations before they succeed for governed member principals, even if local identity policies allow them. It supplies centralized enforcement without granting a scanner or changing workload roles.",
      },
      {
        id: "B",
        text: "Use an applicable detective control backed by AWS Config evaluation for the EBS encryption state and route noncompliance to the remediation workflow.",
        rationale:
          "A detective control evaluates deployed resource state and reports noncompliance, which fits existing volumes and an approval-based remediation process. Central Config and findings reduce manual account checks while preserving change control.",
      },
      {
        id: "C",
        text: "Use a detective control to guarantee that cloudtrail:StopLogging is denied before IAM evaluates it.",
        rationale:
          "Detective controls identify state after evaluation and do not provide an API authorization deny. They cannot guarantee preventive blocking of StopLogging.",
      },
      {
        id: "D",
        text: "Use a preventive control to re-encrypt every existing unencrypted EBS volume automatically without snapshots or downtime planning.",
        rationale:
          "Preventive controls block future prohibited actions; they do not transform existing volumes. EBS remediation requires a deliberate snapshot, copy, replacement, and availability plan.",
      },
      {
        id: "E",
        text: "Apply the SCP control to workloads in the Organizations management account and assume it constrains its root user.",
        rationale:
          "SCPs do not restrict principals in the management account. Sensitive workloads should remain in governed member accounts rather than relying on nonexistent management-account SCP coverage.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-82",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Organizations", "IAM", "S3"],
    select: 1,
    prompt:
      "A data-perimeter policy attached to workload roles must prevent writes to S3 resources owned outside organization o-a1b2c3d4e5, even when a developer adds an identity-policy allow. Security needs a request-context key that describes the organization of the account that owns the target resource, not the caller. Which key addresses that distinction?",
    options: [
      {
        id: "A",
        text: "aws:ResourceOrgID, used in a carefully tested explicit-deny condition with documented service and unsupported-action exceptions.",
        rationale:
          "aws:ResourceOrgID identifies the organization that owns the requested resource, so an explicit deny can enforce the destination perimeter despite later allows. Testing availability and service paths avoids blocking legitimate operations while retaining centralized exfiltration control.",
      },
      {
        id: "B",
        text: "aws:PrincipalOrgID, because it identifies the organization that owns every target resource.",
        rationale:
          "aws:PrincipalOrgID describes the caller's account organization, not the resource owner's organization. It cannot by itself distinguish an internal bucket from an external destination.",
      },
      {
        id: "C",
        text: "aws:SourceVpce, because a VPC endpoint ID proves the owning organization of any AWS resource.",
        rationale:
          "SourceVpce identifies the endpoint used by a request and says nothing definitive about the target resource's owning account or organization.",
      },
      {
        id: "D",
        text: "aws:ViaAWSService, because a forward access session always means the resource belongs to the same organization.",
        rationale:
          "ViaAWSService indicates a service-mediated forward access session, not resource ownership. AWS services can access resources inside or outside the organization.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-83",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["IAM", "Organizations", "VPC"],
    select: 3,
    prompt:
      "A governance team is reviewing condition keys for organization and network data perimeters. It must avoid using a caller-organization key as a resource-ownership key or treating a network path as an identity. Which THREE key-to-meaning mappings are correct? (Choose THREE.)",
    options: [
      {
        id: "A",
        text: "aws:PrincipalOrgID identifies the AWS Organizations organization of the account that owns the requesting principal when the key is present.",
        rationale:
          "This key supports principal-side organization trust in resource policies, such as limiting access to callers from one organization. It does not grant access by itself, so ordinary least-privilege permissions remain required.",
      },
      {
        id: "B",
        text: "aws:ResourceOrgID identifies the organization of the account that owns the requested resource when the key is available for the action.",
        rationale:
          "This resource-side context supports destination guardrails and exfiltration controls. Policies must account for services or actions where the key is unavailable, avoiding accidental broad outages.",
      },
      {
        id: "C",
        text: "aws:SourceVpce identifies the VPC endpoint through which the request reached the service.",
        rationale:
          "SourceVpce can enforce an approved private network path, but it is not user identity or resource ownership. Combining it with IAM and resource policies preserves layered authorization.",
      },
      {
        id: "D",
        text: "aws:SourceVpce identifies the IAM role that signed the request, so principal conditions are redundant.",
        rationale:
          "Multiple principals can use the same endpoint. The key proves a path, not which role made the request, so removing principal authorization would create excess access.",
      },
      {
        id: "E",
        text: "aws:PrincipalOrgID identifies the organization that owns the target bucket regardless of who calls it.",
        rationale:
          "That reverses caller and resource context. ResourceOrgID, not PrincipalOrgID, describes target-resource ownership.",
      },
      {
        id: "F",
        text: "aws:ResourceOrgID contains a VPC ID and can replace route tables and endpoint policies.",
        rationale:
          "The value is an organization ID when supported, not a VPC identifier. It cannot enforce network routing or endpoint-level filtering.",
      },
    ],
    correct: ["A", "B", "C"],
  },
  {
    id: "MCQ-84",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Security Hub", "Organizations"],
    select: 1,
    prompt:
      "A company wants a security tooling account, rather than the Organizations management account, to administer Security Hub CSPM across OUs and Regions. Enabled standards and controls must be applied consistently to existing and newly enrolled accounts with minimal per-account setup. Which operating model best fits?",
    options: [
      {
        id: "A",
        text: "Designate the security tooling account as the Security Hub CSPM delegated administrator, enable the SECURITYHUB_CSPM_POLICY type, delegate policy management, and attach declarative policies to the required roots, OUs, or accounts with the intended regional settings.",
        rationale:
          "Security Hub CSPM declarative policies are the recommended organization-wide model and are inherited by existing and newly enrolled accounts under each target. Delegated administration moves daily operations out of the management account, while the policy defines Regions, standards, controls, and parameters without per-account drift.",
      },
      {
        id: "B",
        text: "Create local administrator users with identical passwords in every account and configure standards manually after each account launch.",
        rationale:
          "Shared passwords remove attribution and increase credential risk, while manual setup creates drift and misses future accounts. It ignores the organization-native operating model.",
      },
      {
        id: "C",
        text: "Attach an SCP that allows securityhub:* and assume the Allow statement automatically enables every standard and control.",
        rationale:
          "SCPs do not grant permissions or invoke service configuration APIs. An Allow in an SCP cannot enroll accounts or configure Security Hub.",
      },
      {
        id: "D",
        text: "Run all production workloads in the management account so one local Security Hub configuration sees every member resource.",
        rationale:
          "Member resources are not inherited into the management account, and concentrating workloads there increases blast radius while bypassing SCP protections. It does not solve distributed enrollment.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-85",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Config", "Trusted Advisor", "CloudTrail"],
    select: 2,
    prompt:
      "Governance needs continuous evaluation of a custom rule that security groups must not expose an internal administration port, and it also wants AWS recommendations about account service limits, cost optimization, resilience, and supported security checks. The team understands that neither service replaces the API actor log. Which TWO assignments are correct? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Use an AWS Config managed or custom rule with organization deployment and aggregation for the security-group state requirement.",
        rationale:
          "Config evaluates recorded resource configuration against a rule and can aggregate compliance across accounts. It supplies continuous state governance without granting the evaluator permission to alter security groups automatically.",
      },
      {
        id: "B",
        text: "Use AWS Trusted Advisor for its recommendation categories and account checks, while using CloudTrail separately when the identity behind an API change is required.",
        rationale:
          "Trusted Advisor supplies recommendations across supported cost, performance, resilience, service-limit, and security areas. CloudTrail remains the event-level identity source, so this assignment does not overstate Trusted Advisor or Config capabilities.",
      },
      {
        id: "C",
        text: "Use AWS Config as the authoritative record of the human actor and source IP for every API call, including calls that do not change a resource.",
        rationale:
          "Config records supported resource state and relationships, not every API event or actor. CloudTrail is needed for identity, source IP, and calls without a recorded configuration change.",
      },
      {
        id: "D",
        text: "Use Trusted Advisor to enforce an inline network deny on every noncompliant security group before creation.",
        rationale:
          "Trusted Advisor recommendations are not preventive authorization controls and do not act as a security-group admission engine. It cannot guarantee pre-creation blocking.",
      },
      {
        id: "E",
        text: "Use Amazon Macie for service-limit recommendations because S3 classification includes all quota utilization.",
        rationale:
          "Macie classifies sensitive data and assesses S3 data security; it does not provide general service-quota, cost, or resilience recommendations.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-86",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["CloudTrail", "Organizations"],
    select: 1,
    prompt:
      "The organization wants the log-archive security account to create and administer organization trails without using management-account credentials for routine work. Trails must apply to current and future member accounts, while member administrators must not be able to convert the organization trail into an account-only trail. What should the organization do?",
    options: [
      {
        id: "A",
        text: "Register the security account as a CloudTrail delegated administrator and create the organization trail from an authorized organization-level administrator, delivering logs to the protected archive.",
        rationale:
          "CloudTrail delegated administration supports routine organization-trail management outside the management account, and organization scope enrolls current and future members. Members can view but cannot unilaterally redefine the organization resource, preserving separation with low operating overhead.",
      },
      {
        id: "B",
        text: "Give a member-account administrator the management account root password so the trail remains centrally owned.",
        rationale:
          "Sharing root credentials destroys attribution and grants unrestricted organization control. Delegated administration exists to avoid this credential and blast-radius risk.",
      },
      {
        id: "C",
        text: "Create independent local trails only and rely on identical names to make them an organization trail.",
        rationale:
          "Matching names do not create organization enrollment or central authority. Local administrators can stop or delete their own trails, and new accounts require manual setup.",
      },
      {
        id: "D",
        text: "Use an SCP Allow for cloudtrail:CreateTrail because an SCP automatically invokes the API in every account.",
        rationale:
          "An SCP is a permission ceiling and does not call APIs or grant permissions. It cannot create or centrally administer trails.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-87",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Audit Manager", "Artifact", "Config"],
    select: 1,
    prompt:
      "A compliance team must map AWS evidence to a control framework, collect evidence from services such as AWS Config and Security Hub on a schedule, assign controls to owners for review, and produce an assessment report. Downloading AWS's own certifications and agreements alone does not satisfy the engagement. Which service best fits the required workflow?",
    options: [
      {
        id: "A",
        text: "AWS Audit Manager with an assessment based on the required framework and delegated evidence-review roles.",
        rationale:
          "Audit Manager maps automated and manual evidence to framework controls, supports control-owner review, and produces assessment reports. Delegated review roles preserve separation of duties and reduce recurring evidence-collection overhead without granting auditors workload administration. Audit Manager closed to new customers on April 30, 2026, so this fits accounts that already use it; AWS points new customers to AWS Config conformance packs.",
      },
      {
        id: "B",
        text: "AWS Artifact, because downloading an AWS SOC report automatically creates control-owner tasks for the company's assessment.",
        rationale:
          "Artifact provides AWS compliance reports and agreements but does not run the customer's control assessment, collect its resource evidence, or manage control-owner workflows.",
      },
      {
        id: "C",
        text: "AWS Config alone, because each configuration item is a complete auditor opinion and final assessment report.",
        rationale:
          "Config supplies resource state and compliance inputs, not the full framework mapping, manual evidence, ownership, and assessment-report workflow. It can feed Audit Manager but does not replace it.",
      },
      {
        id: "D",
        text: "AWS Trusted Advisor, because its recommendations constitute immutable evidence for every custom compliance control.",
        rationale:
          "Trusted Advisor provides supported account recommendations rather than a customizable audit assessment and evidence-review system. Its checks do not cover every control or assign review ownership.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-88",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Inspector", "Macie", "Organizations"],
    select: 2,
    prompt:
      "A security tooling account must centrally administer vulnerability scanning for supported compute resources and sensitive-data discovery for S3 across an organization. New accounts should enter each program through organization settings rather than shared credentials or per-account console visits. Which TWO arrangements use the correct delegated service model? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Designate the security tooling account as the Amazon Inspector delegated administrator and configure organization auto-enablement for the required supported scan types.",
        rationale:
          "Inspector delegated administration centralizes member status and findings, while organization settings can enable supported scanning for new accounts. This reduces enrollment drift without granting the tooling account unrelated workload administration.",
      },
      {
        id: "B",
        text: "Designate the security tooling account as the Amazon Macie administrator and configure organization member enrollment and automatic enablement for new accounts as required.",
        rationale:
          "Macie organization administration lets the security account manage member coverage and S3 sensitive-data discovery without management-account daily use. Automatic enrollment settings reduce manual overhead while bucket access remains governed by service-linked and resource policies.",
      },
      {
        id: "C",
        text: "Attach an SCP Allow for inspector:* and macie2:* and assume both services start scanning automatically.",
        rationale:
          "SCP allows do not grant permissions, create delegated administrators, or enable service plans. Explicit organization service configuration is still required.",
      },
      {
        id: "D",
        text: "Share one management-account IAM access key with every member so each account can register itself nightly.",
        rationale:
          "A shared long-lived key creates organization-wide compromise risk and destroys attribution. Native delegated administration removes the need for that credential distribution.",
      },
      {
        id: "E",
        text: "Use Inspector to classify PII in S3 and Macie to patch CVEs in ECR images.",
        rationale:
          "The jobs are reversed: Inspector assesses supported workloads for vulnerabilities, while Macie discovers sensitive data in S3. Neither service performs the stated job assigned here.",
      },
    ],
    correct: ["A", "B"],
  },
  {
    id: "MCQ-89",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["IAM", "Organizations"],
    select: 1,
    prompt:
      "An identity data-perimeter policy explicitly denies access to resources outside organization o-a1b2c3d4e5 by testing aws:ResourceOrgID. Approved workflows fail when an AWS service uses the caller's identity in a forward access session to reach a dependent resource. Direct calls from the role to external resources must remain denied. Which additional context check is designed for this distinction?",
    options: [
      {
        id: "A",
        text: "Exclude requests where aws:ViaAWSService is true from the direct-access deny, while retaining scoped permissions and service-specific controls for the approved workflow.",
        rationale:
          "ViaAWSService is true when an AWS service makes a forward-access request using the caller's credentials. Excluding only that path keeps direct external calls denied, while least-privilege IAM and service policies still decide which mediated operations are allowed.",
      },
      {
        id: "B",
        text: "Remove the ResourceOrgID deny and give the role AdministratorAccess so all dependent calls succeed.",
        rationale:
          "This discards the data perimeter and broadly expands direct exfiltration permissions. It fixes availability by removing both least privilege and the required governance control.",
      },
      {
        id: "C",
        text: "Require aws:ViaAWSService to be false for the approved forward access session.",
        rationale:
          "A forward access session is the case in which ViaAWSService is true. Requiring false continues blocking the approved service-mediated call.",
      },
      {
        id: "D",
        text: "Use aws:PrincipalOrgID to assert that every dependent resource is owned by the caller's organization.",
        rationale:
          "PrincipalOrgID describes the caller and does not prove ownership of a dependent resource. It cannot distinguish direct access from an AWS service forward-access path.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-90",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["S3", "S3 Object Lock", "KMS"],
    select: 1,
    prompt:
      "During litigation, investigators place selected evidence objects under an indefinite preservation order whose release date is unknown. Routine evidence has a fixed seven-year retention period. Even administrators in the evidence account must not shorten fixed compliance retention, and access to the KMS key must remain separated from object custodians. Which governance design meets these constraints?",
    options: [
      {
        id: "A",
        text: "Use S3 Object Lock compliance-mode retention for the fixed period, add legal holds to the selected objects until counsel releases them, and administer the evidence KMS key through a separate least-privilege role.",
        rationale:
          "Compliance mode prevents ordinary administrators from shortening the fixed retention, while a legal hold remains until explicitly removed and therefore fits an unknown litigation period. Separate key custody preserves segregation of duties without deleting evidence or granting investigators key administration.",
      },
      {
        id: "B",
        text: "Use governance mode only and give every evidence administrator s3:BypassGovernanceRetention so storage can be reduced at any time.",
        rationale:
          "Broad bypass permission lets administrators shorten or remove protection, violating the requirement that fixed retention survive administrator actions. It also undermines separation of duties.",
      },
      {
        id: "C",
        text: "Rely on bucket versioning alone because versioning prevents privileged users from deleting all object versions.",
        rationale:
          "Versioning preserves noncurrent versions after ordinary overwrites but authorized users can still delete versions. It does not enforce write-once compliance retention or an indefinite legal hold.",
      },
      {
        id: "D",
        text: "Move the KMS alias after seven years and assume that makes every selected object permanently readable without the original key.",
        rationale:
          "Moving an alias neither changes Object Lock state nor re-encrypts ciphertext. Removing access to the original key can make retained evidence unreadable and fails preservation.",
      },
    ],
    correct: ["A"],
  },
  {
    id: "MCQ-91",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["CloudFront", "S3", "KMS"],
    select: 1,
    prompt:
      "A CloudFront distribution in account 111122223333 uses origin access control for a bucket in account 222233334444. The bucket policy allows cloudfront.amazonaws.com with the correct AWS:SourceArn. Every object is encrypted with SSE-KMS under the AWS managed key aws/s3 in the bucket account, and every viewer request returns 403. Security requires KMS encryption and a private bucket. Which solution works?",
    options: [
      {
        id: "A",
        text: "Edit the aws/s3 key policy to allow kms:Decrypt for cloudfront.amazonaws.com with the distribution's AWS:SourceArn.",
        rationale:
          "The statement is the right one, but the key is wrong. You can view the policy of an AWS managed key but you cannot change it, so CloudFront cannot be added.",
      },
      {
        id: "B",
        text: "Create a customer managed key in the bucket account, allow cloudfront.amazonaws.com to call kms:Decrypt with the distribution's AWS:SourceArn in its key policy, set it as the bucket default, and copy the existing objects so they are re-encrypted under it.",
        rationale:
          "A customer managed key has a policy you control, so it can authorize this one distribution. The default setting affects new objects only, which is why existing objects must be moved to the new key. A copy does that, and so does UpdateObjectEncryption. The bucket stays private and KMS encryption is kept.",
      },
      {
        id: "C",
        text: "Create a customer managed key, set it as the bucket default, and rely on the key policy's account-root statement to authorize CloudFront for new and existing objects.",
        rationale:
          "This fails twice. The root statement delegates to IAM principals in the key account, not to the CloudFront service principal, and existing objects stay encrypted under aws/s3 until you copy them or call UpdateObjectEncryption.",
      },
      {
        id: "D",
        text: "Attach an IAM role from account 111122223333 to the origin access control, and give that role kms:Decrypt on the aws/s3 key.",
        rationale:
          "OAC signs as the CloudFront service principal and does not take an IAM role. An AWS managed key also cannot be used by principals in another account, whatever their IAM policy allows.",
      },
    ],
    correct: ["B"],
  },
  {
    id: "MCQ-92",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["CloudFront", "S3", "KMS"],
    select: 2,
    prompt:
      "Distribution D1 in account 111122223333 reads SSE-KMS objects from a bucket in 222233334444 through OAC. The bucket policy allows s3:GetObject and the customer managed key policy allows kms:Decrypt, both only for D1's AWS:SourceArn. Two requirements arrive: a new distribution D2 in 111122223333 must read the same objects, and D1 must accept single-request PUT uploads. D1's cache behavior already permits PUT. Access must stay limited to these distributions. Which TWO changes are required? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Add D2's distribution ARN to the AWS:SourceArn condition of the read statements in both the bucket policy and the key policy.",
        rationale:
          "SourceArn identifies one distribution, so D2 fails at both resources until each policy lists it. Changing only the bucket policy would move the failure from S3 to KMS.",
      },
      {
        id: "B",
        text: "Replace AWS:SourceArn with aws:SourceAccount equal to 222233334444 in both policies so that any distribution serving this bucket is accepted.",
        rationale:
          "SourceAccount is the account of the resource that makes the service request, here the distributions' account 111122223333. This value never matches, and even the correct account would admit every distribution in it.",
      },
      {
        id: "C",
        text: "Add s3:PutObject to the bucket policy only, because S3 encrypts new objects with its own service permissions.",
        rationale:
          "SSE-KMS uploads need the requester to be authorized for kms:GenerateDataKey. With only the S3 permission, the upload is denied at the key.",
      },
      {
        id: "D",
        text: "For D1's SourceArn only, allow s3:PutObject in the bucket policy and kms:GenerateDataKey in the key policy.",
        rationale:
          "A PUT to an SSE-KMS bucket needs the S3 write action and a data key. Separate statements scoped to D1 keep D2 read-only.",
      },
      {
        id: "E",
        text: "Allow arn:aws:iam::111122223333:root in the key policy so that both distributions inherit access from their account.",
        rationale:
          "Distributions do not inherit IAM permissions. This statement opens the key to IAM principals in the other account and does nothing for CloudFront.",
      },
    ],
    correct: ["A", "D"],
  },
  {
    id: "MCQ-93",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS"],
    select: 2,
    prompt:
      "Account 111122223333 owns a KMS key and created a grant on it. The grantee is role PartnerJob in 222233334444, the operations list contains only Decrypt, and the RetiringPrincipal is role PartnerCloser in 222233334444. The job is finished, but PartnerJob receives an access error when it calls RetireGrant. The access must end without a key-policy change. Which TWO actions can delete the grant? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "Add kms:RetireGrant for PartnerJob to the key policy, because the key policy is the primary control for every KMS operation.",
        rationale:
          "This breaks the no-change requirement and would not work. The kms:RetireGrant permission is not effective in a key policy, because the grant determines who can retire it.",
      },
      {
        id: "B",
        text: "Have PartnerCloser call RetireGrant.",
        rationale:
          "The retiring principal named in the grant can retire it, even from another account, and does not need a separate kms:RetireGrant permission. An explicit deny in its IAM policies could still block the call.",
      },
      {
        id: "C",
        text: "Have PartnerJob retry RetireGrant with the grant token, because a token gives the grantee full control of the grant.",
        rationale:
          "A grant token only covers the delay before a new grant is available everywhere. A grantee can retire a grant only when RetireGrant is one of its operations, and this grant lists only Decrypt.",
      },
      {
        id: "D",
        text: "Have a key administrator in 111122223333 who has kms:RevokeGrant call RevokeGrant with the key ID and the grant ID.",
        rationale:
          "RevokeGrant is authorized through key and IAM policies, so an administrator can end the access without being named in the grant. The grantee might keep access briefly while the change propagates.",
      },
      {
        id: "E",
        text: "Wait 24 hours, because a grant that has a retiring principal expires automatically.",
        rationale:
          "Grants have no built-in expiration. A retiring principal is someone who can delete the grant, not a timer, so a forgotten grant remains in effect.",
      },
    ],
    correct: ["B", "D"],
  },
  {
    id: "MCQ-94",
    domainId: "data-protection",
    officialDomainId: "data-protection",
    services: ["KMS"],
    select: 1,
    prompt:
      "A company is leaving us-east-1. Its multi-Region primary key is there, with replicas in eu-west-1 and ap-southeast-2 that applications use all day to decrypt client-side encrypted data. The us-east-1 key must be deleted, the other Regions must keep working without re-encryption, and key administrators must be able to replicate the key to more Regions later. What should they do?",
    options: [
      {
        id: "A",
        text: "Schedule deletion of the us-east-1 key. When its waiting period ends, KMS promotes the oldest replica to primary.",
        rationale:
          "KMS does not promote a replica by itself. A primary key that still has replicas stays in PendingReplicaDeletion, and its waiting period does not start until the last replica is deleted.",
      },
      {
        id: "B",
        text: "Delete both replicas, delete the us-east-1 key, then create a new multi-Region key in eu-west-1 with the same alias.",
        rationale:
          "An alias is only a name. The new key has different key material and cannot decrypt the existing ciphertext, so this causes permanent data loss.",
      },
      {
        id: "C",
        text: "Call ReplicateKey on the eu-west-1 replica to turn it into a second primary, then delete the us-east-1 key.",
        rationale:
          "Only a primary key can be replicated, and a set of related multi-Region keys has exactly one primary. ReplicateKey also creates a replica and never changes which key is primary.",
      },
      {
        id: "D",
        text: "Call UpdatePrimaryRegion to make eu-west-1 the primary, give the administrators kms:ReplicateKey in the eu-west-1 key policy, wait for the Enabled state, then schedule deletion of the us-east-1 key, which is now a replica.",
        rationale:
          "The swap keeps every key ARN and the shared key material, and cryptographic operations continue during the short Updating state. Key policies are independent and do not move with the primary role, so ReplicateKey permission must be set in eu-west-1. A replica can be deleted without affecting the other keys.",
      },
    ],
    correct: ["D"],
  },
  {
    id: "MCQ-95",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["Network Firewall", "VPC", "Transit Gateway"],
    select: 1,
    prompt:
      "Spoke VPCs send traffic through AWS Network Firewall in an inspection VPC. Appliance mode is enabled, and flow logs confirm that both directions of each flow use the same firewall endpoint. The firewall policy's stateless default action forwards to the stateful rules. To save cost, an engineer added one stateless rule that passes TCP from 10.0.0.0/8 to port 443. HTTPS sessions now fail, and the Suricata rules for that traffic no longer match. What is the best correction?",
    options: [
      {
        id: "A",
        text: "Turn off appliance mode so that each direction can use the endpoint in its own Availability Zone.",
        rationale:
          "The paths are already symmetric. Turning off appliance mode can send the two directions to different endpoints, which Network Firewall does not support.",
      },
      {
        id: "B",
        text: "Add a security group rule on the servers that allows outbound ephemeral ports to 10.0.0.0/8.",
        rationale:
          "Security groups are stateful and already allow replies to permitted connections. The problem is inside the firewall, where the two engines see different halves of the flow.",
      },
      {
        id: "C",
        text: "Replace the one-way pass rule with stateless rules that forward both directions of this traffic to the stateful rule groups.",
        rationale:
          "The pass action sends client packets past the stateful engine, while replies match no stateless rule and are forwarded to it. The stateful engine then sees half a connection. Forwarding both directions restores full flow context and the required inspection.",
      },
      {
        id: "D",
        text: "Add a matching stateless pass rule for the replies so that neither direction reaches the stateful engine.",
        rationale:
          "Paired pass rules would restore connectivity, but this HTTPS traffic would then skip the Suricata rules completely. That removes the inspection the design exists to provide.",
      },
    ],
    correct: ["C"],
  },
  {
    id: "MCQ-96",
    domainId: "infrastructure",
    officialDomainId: "infrastructure-security",
    services: ["Gateway Load Balancer", "Transit Gateway", "VPC"],
    select: 3,
    prompt:
      "A team puts third-party stateful firewalls behind a Gateway Load Balancer in an inspection VPC attached to a transit gateway. Connections between spokes in different Availability Zones drop because requests and replies enter the inspection VPC in different zones. Separately, new appliances receive no traffic because their security group allows only TCP 443 from the spoke CIDRs. An engineer also proposes 2-tuple flow stickiness. Which THREE actions produce a working, supported design? (Choose THREE.)",
    options: [
      {
        id: "A",
        text: "Enable appliance mode on the transit gateway attachment of the inspection VPC.",
        rationale:
          "Appliance mode makes the transit gateway use the same Availability Zone of that attachment for the life of a flow. Requests and replies then reach the same zonal endpoint.",
      },
      {
        id: "B",
        text: "Enable appliance mode on every spoke attachment and leave it off on the inspection VPC attachment.",
        rationale:
          "The setting belongs on the attachment of the VPC that contains the appliances. Setting it only on spokes does not control which zone of the inspection VPC receives each direction.",
      },
      {
        id: "C",
        text: "Keep the target group's default 5-tuple flow stickiness.",
        rationale:
          "Gateway Load Balancer supports only 5-tuple stickiness together with transit gateway appliance mode. It keeps both directions of a TCP or UDP flow on one appliance.",
      },
      {
        id: "D",
        text: "Change the target group to 2-tuple stickiness so that all traffic between two hosts uses one appliance.",
        rationale:
          "2-tuple and 3-tuple stickiness exist, but they are not supported when transit gateway appliance mode is on. This design needs appliance mode.",
      },
      {
        id: "E",
        text: "Allow UDP port 6081 to the appliances in their security group.",
        rationale:
          "Gateway Load Balancer wraps the original packets in GENEVE and sends them on UDP 6081. The appliance interface receives the outer packet, so this is the port its security group must allow.",
      },
      {
        id: "F",
        text: "Add every spoke application port to the appliance security group, because Gateway Load Balancer delivers the original packets without encapsulation.",
        rationale:
          "The original packet is preserved, but inside a GENEVE tunnel. Rules for inner application ports do not match the outer UDP traffic, so the appliances would still receive nothing.",
      },
    ],
    correct: ["A", "C", "E"],
  },
  {
    id: "MCQ-97",
    domainId: "iam",
    officialDomainId: "identity-access-management",
    services: ["IAM Identity Center", "Organizations", "EC2"],
    select: 1,
    prompt:
      "One IAM Identity Center permission set serves all developers. It allows ec2:StartInstances and ec2:StopInstances only when aws:ResourceTag/CostCenter equals ${aws:PrincipalTag/CostCenter}, and it allows ec2:CreateTags and ec2:DeleteTags on all instances. The session tags are correct. A tester with CostCenter=CC-100 still stopped an instance that belonged to CC-200. Tags are normally written by the role TagPipeline. Which change closes the gap across all member accounts and keeps one permission set?",
    options: [
      {
        id: "A",
        text: "Change StringEquals to StringEqualsIgnoreCase in the permission set so that tag values cannot be spoofed with different capitalization.",
        rationale:
          "CC-100 and CC-200 differ in more than case, so capitalization was not the cause. Ignoring case would make the match looser, not stricter.",
      },
      {
        id: "B",
        text: "Remove CostCenter from Attributes for access control so that developers can no longer see the value they need to copy.",
        rationale:
          "This removes the session tag that the policy depends on, so legitimate access stops. Hiding a value is also not an access control.",
      },
      {
        id: "C",
        text: "Create a separate permission set for each cost center that lists its instance IDs, and delete the tag conditions.",
        rationale:
          "Static lists could limit access, but they break the single permission set requirement and must be changed for every new instance. They give up the benefit of ABAC.",
      },
      {
        id: "D",
        text: "Attach an SCP that denies ec2:DeleteTags, and denies ec2:CreateTags when aws:TagKeys includes CostCenter, unless aws:PrincipalArn is the TagPipeline role.",
        rationale:
          "The tester could retag the instance to CC-100 and then satisfy the condition. In ABAC, permission to change the tag is permission to change access. An SCP protects the authorization tag in every member account and leaves the tagging role working.",
      },
    ],
    correct: ["D"],
  },
  {
    id: "MCQ-98",
    domainId: "governance",
    officialDomainId: "security-foundations-governance",
    services: ["Organizations", "IAM Identity Center"],
    select: 2,
    prompt:
      "An organization registers its security account as the delegated administrator for IAM Identity Center to reduce use of the management account. Before go-live, a reviewer asks what the security account can and cannot do, and how the management account stays protected. Which TWO statements are correct? (Choose TWO.)",
    options: [
      {
        id: "A",
        text: "The IAM Identity Center instance moves to the security account, so the management account no longer needs protection for workforce access.",
        rationale:
          "Delegation extends administration, but the organization instance always stays in the management account. Only that account can register or deregister the delegated administrator.",
      },
      {
        id: "B",
        text: "The security account cannot change permission sets that are provisioned in the management account. Those stay under the control of management-account administrators.",
        rationale:
          "This is a documented limit of Identity Center delegation. Dedicated permission sets for the management account keep that boundary clear and avoid shared sets that the delegated administrator cannot edit.",
      },
      {
        id: "C",
        text: "A second member account can be registered for IAM Identity Center at the same time, so that two teams can separate users from permission sets.",
        rationale:
          "IAM Identity Center supports only one delegated administrator account at a time. Some other services allow more, so check the limit for each service.",
      },
      {
        id: "D",
        text: "Registration also lets the security account create and attach SCPs, and exempts it from SCPs that apply to its OU.",
        rationale:
          "Service registration gives only read access to Organizations data. Policy management needs a separate resource-based delegation policy. SCPs still apply to a delegated administrator, because it is a member account.",
      },
      {
        id: "E",
        text: "The security account can edit group membership, so management-account access should be assigned to individual users instead of groups.",
        rationale:
          "A group assignment would let a delegated administrator gain or give management-account access by adding a member, without touching the permission set. AWS recommends direct user assignments for that account.",
      },
    ],
    correct: ["B", "E"],
  },
];
