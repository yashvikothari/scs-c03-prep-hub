import type { Scenario } from "../types/content";

export const audits: Scenario[] = [
  {
    id: "AUD-2041",
    title: "Organizations detective controls never reach member accounts",
    severity: "CRITICAL",
    domainId: "governance",
    services: ["Organizations", "GuardDuty", "Security Hub", "CloudTrail", "Config"],
    summary:
      "Management account 111122223333 has GuardDuty and Security Hub. Member accounts, including the new payments account 444455556666, have no detector, no standards, and only a trail the member admin can stop. The SCP denies leaving the org and nothing else.",
    initialMeter: 22,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `# management account 111122223333
resource "aws_guardduty_detector" "mgmt" {
  enable = true
}

resource "aws_securityhub_account" "mgmt" {}

resource "aws_cloudtrail" "account_local" {
  name                          = "mgmt-trail"
  s3_bucket_name                = "cloudtrail-logs-111122223333"
  is_organization_trail         = false
  is_multi_region_trail         = false
  enable_log_file_validation    = false
  include_global_service_events = true
}

resource "aws_organizations_policy" "only_leave" {
  name = "deny-leave-org"
  type = "SERVICE_CONTROL_POLICY"
  content = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Deny"
      Action   = ["organizations:LeaveOrganization"]
      Resource = "*"
    }]
  })
}

# No delegated admin. No aws_guardduty_organization_admin_account.
# No organization configuration for Security Hub. No aws_config_configuration_aggregator.
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "organization": {
    "managementAccount": "111122223333",
    "memberAccounts": ["444455556666", "555566667777"],
    "delegatedAdministrators": []
  },
  "scpAttachedToRoot": {
    "Sid": "DenyLeave",
    "Effect": "Deny",
    "Action": ["organizations:LeaveOrganization"],
    "Resource": "*"
  },
  "missingDenies": [
    "guardduty:DeleteDetector",
    "guardduty:UpdateDetector",
    "securityhub:DisableSecurityHub",
    "cloudtrail:StopLogging",
    "cloudtrail:DeleteTrail",
    "config:DeleteConfigurationRecorder",
    "config:StopConfigurationRecorder"
  ],
  "memberAdminPolicy": "AdministratorAccess is still attached to role/PlatformAdmin in 444455556666."
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Org root
  Management 111122223333
    GuardDuty detector: ON (account local)
    Security Hub: ON, FSBP not shared
    CloudTrail: single region, account local, no log validation
    Workloads: should be none, but a bastion is running here
  Member 444455556666 (payments, created yesterday)
    GuardDuty: no detector
    Security Hub: not subscribed
    Config: not recording
    CloudTrail: none
    Inherits findings from management? NO
  Log archive: does not exist
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "GD-ORG-01",
      "severity": "CRITICAL",
      "detail": "GuardDuty is not a delegated administrator and auto-enable is off. Account 444455556666 has no detector."
    },
    {
      "id": "SH-ORG-02",
      "severity": "HIGH",
      "detail": "Security Hub standards are enabled only in the management account. Member findings are not aggregated."
    },
    {
      "id": "CT-ORG-03",
      "severity": "CRITICAL",
      "detail": "No organization trail. A member administrator can operate with no trail at all."
    },
    {
      "id": "SCP-04",
      "severity": "MEDIUM",
      "detail": "The only SCP denies LeaveOrganization. It does not protect detective controls, and it does not apply to the management account."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "Which statement matches the evidence, and is the one you would put in the audit report?",
        choices: [
          {
            id: "a",
            text: "Detective controls exist only in the management account. There is no delegated admin, no auto-enable, and no organization trail. A member account created yesterday has no GuardDuty, Security Hub, or Config, and the SCP does not stop that account from staying dark.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "You audited the org, not the one green console. Member accounts do not inherit a management-account detector. An SCP that only denies LeaveOrganization does not enroll security services.",
          },
          {
            id: "b",
            text: "The org is covered because the management account detector sees every member's CloudTrail automatically.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "A detector analyzes data from its own account unless organization auto-enable and a delegated admin are in place. Management-account GuardDuty is not an org-wide sensor.",
          },
          {
            id: "c",
            text: "The main gap is the SCP, because SCPs are what publish GuardDuty findings.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 6,
            reasoning:
              "The SCP is thin, but SCPs never grant or operate detective services. The gap is missing org configuration of GuardDuty, Security Hub, Config, and CloudTrail.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "Why does this fail a security specialty review even though the management account looks enabled?",
        choices: [
          {
            id: "a",
            text: "New and existing member accounts can run workloads with no threat detection, no central findings, and no trail the member cannot delete. The management account is also the wrong place for the tooling, and SCPs will never constrain it. The bastion in 111122223333 sits outside the guardrail.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "SCPs do not affect users or roles in the management account. That is why workloads and a bastion do not belong there. Delegated admin in a security tooling account is the operating model, with the management account kept empty.",
          },
          {
            id: "b",
            text: "The gap is only billing. GuardDuty in every account would duplicate the same findings.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -6,
            reasoning:
              "Findings are per account and per data source. A detector that does not exist cannot duplicate anything. Cost is not the control objective in this evidence.",
          },
          {
            id: "c",
            text: "Delegated admin is cosmetic. Members automatically forward GuardDuty and Security Hub to the management account.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 6,
            reasoning:
              "Forwarding is the result of org admin and aggregation you configure. It is not an implicit behavior of creating an account.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Which target architecture fixes the gap without giving every member its own snowflake?",
        choices: [
          {
            id: "a",
            text: "Create a security tooling account and a log-archive account. From the management account, register the tooling account as delegated admin for GuardDuty, Security Hub, and Config. Turn on organization auto-enable for GuardDuty and Security Hub, including new accounts, and deploy Config recorders to every account with Systems Manager Quick Setup. Create an organization trail to an Object Lock bucket in log-archive. Attach an SCP that denies disabling those services in member accounts. Remove the bastion from the management account.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 22,
            reasoning:
              "Delegated admin keeps day-to-day detection out of the management account. Auto-enable covers account 444455556666 and the next account. The org trail and the SCP are separate controls: one collects evidence, the other stops a member admin from switching it off.",
          },
          {
            id: "b",
            text: "Email each account owner a checklist and enable GuardDuty manually in the management account only.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -4,
            reasoning:
              "Manual enrollment already failed for the account created yesterday. More of the same process is not an architecture.",
          },
          {
            id: "c",
            text: "Turn on GuardDuty in each member by hand, skip Security Hub and the org trail, and add a broader SCP later.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 8,
            reasoning:
              "A detector in the member is necessary and not sufficient. You still lack central findings, an immutable trail, auto-enable, and a guardrail. Hand enrollment drifts the day a new account appears.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "The tooling account is delegated admin. What do you verify before you sign the audit?",
        choices: [
          {
            id: "a",
            text: "Create a sandbox account and confirm GuardDuty, Security Hub, and Config turn on without a ticket. Confirm a sample finding arrives in the delegated admin. Confirm a member admin is denied StopLogging, DeleteDetector, and DisableSecurityHub. Confirm the management account has no workload. Record the SCP and the org trail in code.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 16,
            reasoning:
              "Verification is a new account, not a screenshot of the account you fixed by hand. The SCP test proves regression is blocked. The management account check stops the next bastion.",
          },
          {
            id: "b",
            text: "Detach the SCP after the test so platform admins are not surprised, and leave auto-enable off.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -10,
            reasoning:
              "The SCP is the regression control. Removing it returns the ability to disable the trail. Auto-enable is what makes the sandbox test meaningful for the next account.",
          },
          {
            id: "c",
            text: "Check that the management account console is green and close the finding.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "That is the original false sense of coverage. The pass condition is member enrollment plus a denied attempt to turn the controls off.",
          },
        ],
      },
    ],
    takeaways: [
      "GuardDuty and Security Hub in the management account do not cover members. Register a delegated admin and turn on auto-enable.",
      "SCPs do not grant permissions, and they do not apply to the management account. Do not run workloads there.",
      "An organization trail to a log-archive bucket is the evidence plane. An SCP deny stops members from calling StopLogging and DeleteDetector.",
      "Prove it with a new account and a denied API call, not with the management console status page.",
    ],
  },
  {
    id: "AUD-2177",
    title: "Imported KMS material expires and the workload cannot decrypt",
    severity: "HIGH",
    domainId: "data-protection",
    services: ["KMS", "S3", "IAM", "CloudWatch"],
    summary:
      "Regulated snapshots in account 444455556666 use a CMK in 111122223333 whose imported key material expires in nine days. The workload role is missing from the key policy. There is no expiration alarm, and the bucket still has objects on SSE-S3.",
    initialMeter: 34,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_kms_key" "regulated" {
  description              = "payments snapshots"
  key_usage                = "ENCRYPT_DECRYPT"
  customer_master_key_spec = "SYMMETRIC_DEFAULT"
  # creates AWS_KMS origin, which is immutable; this key cannot take imported material
  deletion_window_in_days  = 7
}

resource "aws_kms_external_key" "regulated" {
  description             = "BYOK snapshots"
  deletion_window_in_days = 7
  enabled                 = true
  # valid_to on the imported material is 9 days from now
}

resource "aws_s3_bucket_server_side_encryption_configuration" "snaps" {
  bucket = "reg-snaps-444455556666"
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256" # SSE-S3, not the CMK
    }
  }
}
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "key": {
    "arn": "arn:aws:kms:us-east-1:111122223333:key/aaaa1111-bb22-cc33-dd44-eeee5555ffff",
    "origin": "EXTERNAL",
    "keyState": "Enabled",
    "expiration": "2026-04-23T00:00:00Z",
    "automaticRotation": "Not available for this imported material. On-demand rotation requires importing new material.",
    "multiRegion": false
  },
  "keyPolicyAllows": [
    "arn:aws:iam::111122223333:root (key administration)",
    "arn:aws:iam::111122223333:role/backup-bot (Encrypt, GenerateDataKey)"
  ],
  "keyPolicyMissing": [
    "arn:aws:iam::444455556666:role/snapshot-reader (Decrypt)"
  ],
  "identityPolicyInWorkload": {
    "account": "444455556666",
    "role": "snapshot-reader",
    "allows": ["kms:Decrypt", "kms:DescribeKey"]
  },
  "alarm": null
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Security account 111122223333
  CMK alias/reg-snaps
  Origin EXTERNAL
  Material expires in 9 days
  Offline copy of the key material: unknown to the app team
        |
        | GenerateDataKey (backup-bot only)
        v
Workload account 444455556666
  Bucket reg-snaps-444455556666
    Default encryption: SSE-S3
    Some older objects: SSE-KMS with alias/reg-snaps
  Role snapshot-reader
    Identity policy allows kms:Decrypt
    Key policy does not list the role
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "KMS-EXP-01",
      "severity": "HIGH",
      "detail": "Imported key material expires in 9 days. No CloudWatch alarm and no EventBridge rule. When it expires, AWS KMS deletes the material, not the key. Decrypt of existing ciphertext fails until the same material is reimported."
    },
    {
      "id": "KMS-XACC-02",
      "severity": "HIGH",
      "detail": "snapshot-reader's IAM policy is not sufficient. The key policy never grants that role, and there is no grant."
    },
    {
      "id": "S3-SSE-03",
      "severity": "MEDIUM",
      "detail": "Bucket default encryption is SSE-S3. New objects are not under the customer managed key the control says is required."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "What is the accurate audit statement?",
        choices: [
          {
            id: "a",
            text: "The CMK is EXTERNAL and the imported material expires on 2026-04-23. The workload identity policy allows Decrypt, but the key policy does not, so cross-account decrypt fails closed. New objects use SSE-S3. Nobody is alarmed on expiration.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "Three separate facts: expiration of imported material, KMS authorization that requires the key policy, and a bucket default that ignores the CMK. The IAM allow does not override a key policy that never permits the principal.",
          },
          {
            id: "b",
            text: "The setup is valid envelope encryption because the IAM role allows kms:Decrypt and S3 default encryption is on.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "SSE-S3 is not the CMK. For a KMS key, the key policy must allow the principal or must enable IAM policies in a way that covers it. This key policy does neither for snapshot-reader.",
          },
          {
            id: "c",
            text: "The only issue is that automatic annual rotation is toggled off.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "Imported material does not follow automatic rotation of AWS-generated material. The urgent defect is expiration without a reimport plan, plus the missing key-policy grant.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "What actually breaks on the expiration date, and what is already broken?",
        choices: [
          {
            id: "a",
            text: "On expiration AWS KMS deletes the imported material and leaves the key metadata. Existing SSE-KMS objects become unreadable until that same material is reimported. snapshot-reader cannot decrypt even before that, because the key policy has no allow. SSE-S3 objects are outside the required CMK.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 16,
            reasoning:
              "Imported-material expiration is not ScheduleKeyDeletion. The key id remains, ciphertext remains, and only reimport of the same material restores it. The cross-account gap is already an outage for the reader role.",
          },
          {
            id: "b",
            text: "Expiration rotates the key and re-encrypts S3 in place, so the control is healthy.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -6,
            reasoning:
              "Expiration deletes material. It does not create new material and it does not rewrite objects. Treating it as rotation will strand the data.",
          },
          {
            id: "c",
            text: "Cross-account decrypt fails only because the bucket is in another region.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "Region matters for a single-region key, but the evidence shows a key-policy miss, not a region mismatch. Both resources are described in us-east-1.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Which fix matches least privilege and keeps the ciphertext recoverable?",
        choices: [
          {
            id: "a",
            text: "Keep the CMK in the security account. Add a key-policy statement, or a grant limited to Decrypt and DescribeKey, for role/snapshot-reader, scoped with kms:ViaService = s3.us-east-1.amazonaws.com and the snapshot bucket encryption context. Set bucket default encryption to SSE-KMS with this key and a bucket key. Store the key material offline. Alarm before ValidTo. Reimport before expiration or rotate by importing new material on purpose. Do not hand the workload kms:* or kms:PutKeyPolicy.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 20,
            reasoning:
              "A grant or a narrow key-policy allow is the cross-account mechanism. kms:ViaService and encryption context keep the role from using the key outside S3. The key stays in the security account. Expiration is an operations control, not a reason to export the material into the workload account.",
          },
          {
            id: "b",
            text: "Copy the raw key material into the workload account as a SecureString and switch the app to local AES so KMS cannot expire it.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -10,
            reasoning:
              "That abandons the CMK, spreads the material, and breaks the audit requirement. KMS imported keys exist so the material is not stored in the application.",
          },
          {
            id: "c",
            text: "Add snapshot-reader to the key policy with kms:* so decrypt, rotation, and key deletion can be handled by the app team.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 6,
            reasoning:
              "Decrypt would start working and the app team would also be able to schedule deletion or replace the key policy. That fails least privilege. Admin APIs stay with the security account.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "What evidence closes the audit item?",
        choices: [
          {
            id: "a",
            text: "Show a successful Decrypt from snapshot-reader and a denied Decrypt from an unrelated role. Show kms:ScheduleKeyDeletion denied for the workload role. Show the bucket default is aws:kms and a new object is encrypted with the CMK. Show an alarm that fires before ValidTo and a runbook that reimports the offline material. Confirm the material is not in the repo.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 14,
            reasoning:
              "A positive test and a negative test prove the grant is tight. The alarm and the offline copy prove expiration is recoverable. SSE-KMS on a new object proves the default encryption change is real.",
          },
          {
            id: "b",
            text: "Disable the alarm after the drill so on-call is not paged for a planned expiration.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "The alarm is the control that makes a nine-day window survivable next year. Planned expiration without a page is how the material disappears.",
          },
          {
            id: "c",
            text: "Verify only that the IAM policy simulator allows kms:Decrypt for snapshot-reader.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "The simulator result you already have is the identity policy. KMS still evaluates the key policy. A real Decrypt, or a simulator run that includes the key policy, is the test.",
          },
        ],
      },
    ],
    takeaways: [
      "An identity allow for kms:Decrypt does nothing if the key policy does not allow that principal and does not delegate to IAM.",
      "When imported material expires, KMS deletes the material and keeps the key. Reimport the same material to restore ciphertext. This is not automatic rotation.",
      "Grants fit temporary, least-privilege, revocable access. Key policies fit durable admins and durable app roles. Neither should give the app kms:ScheduleKeyDeletion.",
      "Alarm on the approaching expiration and keep the material offline. SSE-S3 does not satisfy a CMK control.",
    ],
  },
  {
    id: "AUD-2304",
    title: "Edge TLS terminates in the wrong place and the origin is still public",
    severity: "HIGH",
    domainId: "infrastructure",
    services: ["CloudFront", "WAF", "S3", "ACM", "NLB"],
    summary:
      "The payments site uses legacy Origin Access Identity, a public bucket policy, and viewer protocol allow-all. WAF was attached to a Network Load Balancer, which cannot host it. The ACM certificate for CloudFront is in the wrong region.",
    initialMeter: 36,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_cloudfront_distribution" "pay" {
  origin {
    domain_name = "payments-111122223333.s3.amazonaws.com"
    origin_id   = "s3pay"
    s3_origin_config {
      origin_access_identity = aws_cloudfront_origin_access_identity.legacy.cloudfront_access_identity_path
    }
  }
  default_cache_behavior {
    viewer_protocol_policy = "allow-all"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    target_origin_id       = "s3pay"
  }
  web_acl_id = "" # empty
}

resource "aws_lb" "edge" {
  load_balancer_type = "network"
  name               = "pay-nlb"
}

resource "aws_wafv2_web_acl_association" "wrong" {
  resource_arn = aws_lb.edge.arn # NLB ARN - association is invalid
  web_acl_arn  = aws_wafv2_web_acl.edge.arn
}

resource "aws_acm_certificate" "cf" {
  # created in eu-west-1. CloudFront will not attach it.
  domain_name       = "pay.example.com"
  validation_method = "DNS"
}
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "bucketPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "PublicRead",
        "Effect": "Allow",
        "Principal": "*",
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::payments-111122223333/*"
      },
      {
        "Sid": "LegacyOAI",
        "Effect": "Allow",
        "Principal": { "AWS": "arn:aws:iam::cloudfront:user/CloudFront Origin Access Identity E123EXAMPLE" },
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::payments-111122223333/*"
      }
    ]
  },
  "oac": "Not configured. No service principal cloudfront.amazonaws.com and no AWS:SourceArn condition.",
  "wafRulesIntended": ["AWSManagedRulesCommonRuleSet", "AWSManagedRulesSQLiRuleSet", "rate-based 2000 per 5 minutes"],
  "wafAttachedTo": "none. The NLB association failed."
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Viewer --HTTP or HTTPS--> CloudFront (allow-all, no WAF, OAI)
                         |
                         +--> S3 payments-111122223333
                               Principal * can GetObject directly, bypassing CloudFront
Viewer --TCP 443--> NLB (TLS listener, ACM in eu-west-1)
                         |
                         +--> targets on port 80
              WAF web ACL exists and is associated with nothing
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "EDGE-01",
      "severity": "HIGH",
      "detail": "Bucket policy allows Principal * GetObject. CloudFront is not on the data path for that request."
    },
    {
      "id": "EDGE-02",
      "severity": "HIGH",
      "detail": "Origin uses OAI. OAC is the supported control and is what SSE-KMS origins should trust."
    },
    {
      "id": "EDGE-03",
      "severity": "HIGH",
      "detail": "viewer_protocol_policy allow-all accepts HTTP. WAF is not associated. AWS WAF can be associated with CloudFront, ALB, API Gateway, and AppSync, not with NLB."
    },
    {
      "id": "EDGE-04",
      "severity": "MEDIUM",
      "detail": "The certificate the team wants on CloudFront was requested in eu-west-1. CloudFront only uses ACM certificates in us-east-1."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "Which finding is both true and the one an attacker would use first?",
        choices: [
          {
            id: "a",
            text: "The bucket grants s3:GetObject to Principal *. Anyone can read objects without CloudFront, so the missing WAF and the HTTP viewer policy never see the request. OAI does not matter once the bucket itself is public.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "Edge controls only apply to traffic that passes through them. A public bucket policy is a bypass. Fix the data path before tuning WAF rules.",
          },
          {
            id: "b",
            text: "The site is private because an OAI exists. Principal * is overridden by the OAI statement.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "Two Allow statements are a union. The OAI allow does not cancel Principal *. There is no Deny.",
          },
          {
            id: "c",
            text: "The only defect is the certificate region. TLS region has nothing to do with who can read the bucket.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "The certificate region blocks attaching TLS to CloudFront, but the public bucket is already exploitable over S3's own endpoint.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "The team says the NLB terminates TLS and the WAF on that NLB inspects HTTP. What is wrong with that sentence?",
        choices: [
          {
            id: "a",
            text: "An NLB TLS listener can terminate TLS with ACM, but it does not parse HTTP and it cannot be associated with AWS WAF. Path rules, header inspection, and managed rule groups belong on CloudFront or an ALB. The web ACL in this account is attached to nothing, and the targets are cleartext on port 80 behind the NLB.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 16,
            reasoning:
              "TLS termination is not HTTP inspection. NLB is layer 4. WAF is layer 7 and has a fixed set of associable resources. Port 80 targets also mean the NLB is not providing end-to-end TLS.",
          },
          {
            id: "b",
            text: "NLB is the correct WAF attachment for a static site because it preserves the client IP. CloudFront would hide attacks.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -6,
            reasoning:
              "Client IP preservation does not create an HTTP inspection point. CloudFront is the usual WAF attachment for an S3 origin, and it passes viewer identity in headers you choose.",
          },
          {
            id: "c",
            text: "WAF on an NLB works only in eu-west-1, which is why the certificate was created there.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 2,
            reasoning:
              "Region does not make an NLB a valid WAF resource. us-east-1 matters for the CloudFront certificate, not for a fictional NLB association.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Choose the fix that closes the bypass and puts inspection on a supported resource.",
        choices: [
          {
            id: "a",
            text: "Replace the OAI with Origin Access Control. Replace the bucket policy with a single Allow for service principal cloudfront.amazonaws.com conditioned on AWS:SourceArn of this distribution, and deny everyone else. Set viewer_protocol_policy to redirect-to-https. Request the ACM certificate in us-east-1. Associate the WAF web ACL with the CloudFront distribution. Retire the NLB for this static site, or put an ALB behind it only if you truly need layer 7 in the VPC.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 20,
            reasoning:
              "OAC plus a SourceArn condition is the current origin lock. Redirect-to-https removes the cleartext viewer. WAF on the distribution is a supported association. The NLB is not doing a job this origin needs.",
          },
          {
            id: "b",
            text: "Keep Principal * and add a Deny for requests whose Referer is not pay.example.com.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "Referer is a client-supplied header. It is not an origin access control. The bucket would still be readable by anyone who sets the header.",
          },
          {
            id: "c",
            text: "Move the same WAF web ACL onto the NLB by terminating TLS there, and leave the bucket public as a fallback origin.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "The association is not valid, and a public fallback undoes the edge. If they need an NLB for static IPs, CloudFront still stays in front with WAF, or an ALB is the HTTP load balancer.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "What proves the origin is closed and WAF is actually in path?",
        choices: [
          {
            id: "a",
            text: "A direct GetObject from an unrelated principal is denied. A request through the distribution succeeds. HTTP is redirected. A request that matches the SQLi managed rule is blocked and shows up in WAF sampled requests. The distribution's ACM certificate is issued in us-east-1. A Config rule or the IaC plan fails if a later bucket policy adds Principal *.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 14,
            reasoning:
              "The bypass test is the direct S3 call. The WAF test must be a blocked request on the distribution, not a console screenshot of an unassociated web ACL. Policy-as-code stops the public statement from returning.",
          },
          {
            id: "b",
            text: "Confirm the NLB target group is healthy and mark the edge audit passed.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -6,
            reasoning:
              "Healthy targets mean the load balancer can connect. They say nothing about the bucket policy or whether WAF evaluated a request.",
          },
          {
            id: "c",
            text: "Check that the OAI identity still exists. If it does, OAC migration is complete.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "Leaving the OAI in the account is not the control. The origin config, the bucket principal, and a denied anonymous GetObject are the control.",
          },
        ],
      },
    ],
    takeaways: [
      "OAC replaces OAI. The bucket policy should trust cloudfront.amazonaws.com with AWS:SourceArn, not Principal *.",
      "AWS WAF associates with CloudFront, ALB, API Gateway, and AppSync. It does not associate with an NLB.",
      "An NLB can pass through TLS or terminate it. It still does not inspect HTTP paths. Use CloudFront or an ALB for WAF.",
      "CloudFront only attaches ACM certificates from us-east-1. Referer checks are not an access control.",
    ],
  },
  {
    id: "AUD-2418",
    title: "Private subnets still have an open egress path",
    severity: "MEDIUM",
    domainId: "infrastructure",
    services: ["VPC", "Network Firewall", "S3", "EC2"],
    summary:
      "App subnets have an S3 gateway endpoint, but the endpoint policy allows every bucket. A default route to a NAT gateway remains, and there is no Network Firewall. Instances have no public IPs, which has been mistaken for a closed network.",
    initialMeter: 48,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.app.id
  service_name      = "com.amazonaws.us-east-1.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = [aws_route_table.app.id]
  policy            = data.aws_iam_policy_document.s3_open.json
}

data "aws_iam_policy_document" "s3_open" {
  statement {
    effect    = "Allow"
    actions   = ["*"]
    resources = ["*"]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
  }
}

resource "aws_route" "default" {
  route_table_id         = aws_route_table.app.id
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = aws_nat_gateway.main.id
}

# No aws_networkfirewall_firewall. Egress security group allows 0.0.0.0/0 on 443.
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "endpointPolicy": {
    "Effect": "Allow",
    "Principal": "*",
    "Action": "*",
    "Resource": "*"
  },
  "bucketPolicy": {
    "bucket": "logs-archive-111122223333",
    "condition": "none. No aws:sourceVpce and no aws:PrincipalOrgID."
  },
  "instanceRole": {
    "name": "app-reader",
    "allows": [
      "s3:GetObject on arn:aws:s3:::logs-archive-111122223333/*",
      "s3:GetObject on arn:aws:s3:::*",
      "s3:PutObject on arn:aws:s3:::unknown-partner-bucket/*"
    ]
  }
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Private subnet 10.0.4.0/24
  instances: no public IP
  security group egress: 443 to 0.0.0.0/0
  route table:
    pl-s3 (S3 prefix list) -> gateway endpoint vpce-0abc
    0.0.0.0/0              -> nat-0123 -> IGW
Gateway endpoint policy: Allow * on *
Network Firewall: not deployed
Direct S3 to other buckets: permitted by the endpoint policy and the role
Other HTTPS (any domain): permitted via NAT, no domain filter
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "NET-01",
      "severity": "MEDIUM",
      "detail": "No public IP is not a data-perimeter control. NAT egress to 0.0.0.0/0 on 443 can reach any HTTPS endpoint."
    },
    {
      "id": "NET-02",
      "severity": "HIGH",
      "detail": "The S3 prefix-list route sends S3 traffic to the gateway endpoint. If that endpoint policy denies a call, traffic does not fall back to NAT. Today the policy allows every action and every bucket, so it filters nothing."
    },
    {
      "id": "NET-03",
      "severity": "MEDIUM",
      "detail": "The log-archive bucket does not require aws:sourceVpce. A role credential used from outside the VPC can still read it."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "The platform team says the tier is private. What does the route table actually allow?",
        choices: [
          {
            id: "a",
            text: "Instances have no public IP, but 0.0.0.0/0 goes to NAT and the security group allows 443 anywhere. S3 traffic uses the gateway endpoint because of the prefix-list route, and that endpoint policy is Allow * on *. The role can read any bucket the identity policy allows, including buckets outside the org.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 16,
            reasoning:
              "Private addressing removes inbound internet, not outbound. The gateway endpoint is on the path for S3 and currently adds no restriction. NAT covers everything else.",
          },
          {
            id: "b",
            text: "The tier is closed. Without a public IP, nothing can leave the subnet.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "NAT exists so instances without public IPs can initiate outbound connections. The default route is the proof.",
          },
          {
            id: "c",
            text: "S3 traffic uses NAT because a NAT gateway is present. The gateway endpoint is unused.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "The prefix-list route is more specific for S3's public ranges. That traffic uses the endpoint. A deny in the endpoint policy would fail the call rather than fall back to NAT.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "Which gap should the audit call the data-perimeter hole?",
        choices: [
          {
            id: "a",
            text: "Two holes: the endpoint policy does not restrict S3 to the org's buckets, and NAT plus open 443 allows any other HTTPS destination. The log-archive bucket also trusts the role from anywhere because it has no source-VPCE condition. Network Firewall is absent, so nobody is filtering domains or surprise egress ports.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 16,
            reasoning:
              "S3 and non-S3 egress are different paths. A gateway endpoint does not see traffic to a third-party API. A bucket policy without aws:sourceVpce does not care that you built an endpoint.",
          },
          {
            id: "b",
            text: "Replace the NAT with an internet gateway and public IPs so Network Firewall is no longer needed.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -10,
            reasoning:
              "Public IPs widen the perimeter. They do not inspect egress and they add inbound exposure.",
          },
          {
            id: "c",
            text: "The only gap is the missing interface endpoint for S3. Gateway endpoints cannot have policies.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "Gateway endpoints do have endpoint policies. This one is simply set to allow everything. An interface endpoint is optional and is not what makes the policy exist.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Choose a fix that restricts both S3 and the rest of egress.",
        choices: [
          {
            id: "a",
            text: "Tighten the gateway endpoint policy to the known buckets and the actions the app uses. Add a bucket policy deny unless aws:sourceVpce is this endpoint (or aws:PrincipalOrgID matches). Put AWS Network Firewall in the egress path: route the subnet to a firewall endpoint, then to NAT, with a domain allow list and a drop for everything else. Remove the blanket 443 security group rule once the allow list is proven. Keep instances without public IPs.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "The endpoint policy is the S3 data perimeter. The bucket condition stops use of the same role from outside the VPC. Network Firewall is the control for non-S3 egress. Security groups are a coarse backup, not a domain filter.",
          },
          {
            id: "b",
            text: "Delete the gateway endpoint and rely on the NAT gateway plus an IAM policy.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "Removing the endpoint sends S3 through NAT and drops the place where an endpoint policy can constrain buckets. IAM still cannot express 'only this domain on the internet'.",
          },
          {
            id: "c",
            text: "Add a NACL deny for 0.0.0.0/0 port 443 and leave the endpoint policy unchanged.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 6,
            reasoning:
              "That NACL also breaks the NAT path you may still need, and it does not limit which buckets the endpoint can reach. NACLs are stateless and a poor replacement for a domain list.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "What do you run before you call the network compliant?",
        choices: [
          {
            id: "a",
            text: "From an instance, GetObject on the approved bucket succeeds and GetObject on a foreign test bucket is denied by the endpoint. A curl to an unlisted HTTPS domain is dropped by Network Firewall and the drop is in the firewall log. A role credential used from outside the VPC is denied by the bucket policy. The route table in code still has the prefix list pointed at the endpoint.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 12,
            reasoning:
              "Three paths, three tests: allowed S3, denied S3, denied non-S3. The outside-VPC test proves the bucket is not trusting the role alone. Logs prove the firewall is in path, not just deployed.",
          },
          {
            id: "b",
            text: "Ping the NAT gateway. If it answers, egress filtering is healthy.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -6,
            reasoning:
              "NAT reachability shows the default route works. It is the opposite of a deny test.",
          },
          {
            id: "c",
            text: "Confirm the instances still have no public IP and stop there.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "That check was already true in the failing design. It does not exercise the endpoint policy or the firewall.",
          },
        ],
      },
    ],
    takeaways: [
      "No public IP plus a NAT gateway is still internet egress. Inspect it with Network Firewall if you need domain and Suricata controls.",
      "An S3 gateway endpoint route captures S3 prefix traffic. A deny in the endpoint policy does not fall back to NAT.",
      "Endpoint policies should name the buckets. Bucket policies should require aws:sourceVpce or the org ID so stolen role keys do not work from a laptop.",
      "Security groups and NACLs do not replace a domain allow list.",
    ],
  },
  {
    id: "AUD-2526",
    title: "Identity Center sessions bypass a broken ABAC design",
    severity: "HIGH",
    domainId: "iam",
    services: ["IAM Identity Center", "IAM", "STS", "SAML 2.0", "Organizations"],
    summary:
      "External SAML users enter account 444455556666 through IAM Identity Center. The permission set attaches AdministratorAccess, while its conditional policy expects a Project principal tag that Identity Center never places in the role session. Project-tagged resources therefore receive no meaningful ABAC protection, and trusted identity propagation has been mistaken for an authorization grant.",
    initialMeter: 26,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_ssoadmin_permission_set" "data_engineer" {
  name             = "DataEngineer"
  instance_arn     = "arn:aws:sso:::instance/ssoins-7223EXAMPLE"
  session_duration = "PT12H"
}

resource "aws_ssoadmin_managed_policy_attachment" "admin" {
  instance_arn       = "arn:aws:sso:::instance/ssoins-7223EXAMPLE"
  permission_set_arn = aws_ssoadmin_permission_set.data_engineer.arn
  managed_policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

resource "aws_ssoadmin_permission_set_inline_policy" "abac" {
  instance_arn       = "arn:aws:sso:::instance/ssoins-7223EXAMPLE"
  permission_set_arn = aws_ssoadmin_permission_set.data_engineer.arn
  inline_policy      = data.aws_iam_policy_document.project_access.json
}

# Identity Center Attributes for access control:
# Department <- authoritative IdP attribute department
# Project    <- NOT CONFIGURED
# The IdP sends project_code=phoenix, but that name is not mapped.
# Account assignment: group/DataEngineers -> account 444455556666 -> DataEngineer
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "samlIdentitySource": {
    "protocol": "SAML 2.0",
    "issuer": "https://idp.example.test/saml",
    "assertedAttributes": {
      "department": "analytics",
      "project_code": "phoenix"
    }
  },
  "identityCenterAttributesForAccessControl": {
    "Department": "department",
    "Project": "MISSING"
  },
  "permissionSetPolicies": [
    "arn:aws:iam::aws:policy/AdministratorAccess",
    {
      "Version": "2012-10-17",
      "Statement": [{
        "Sid": "ProjectResources",
        "Effect": "Allow",
        "Action": ["s3:GetObject", "s3:PutObject", "dynamodb:GetItem", "dynamodb:PutItem"],
        "Resource": "*",
        "Condition": {
          "StringEquals": {
            "aws:ResourceTag/Project": "\${aws:PrincipalTag/Project}"
          }
        }
      }]
    }
  ],
  "observedRoleSession": {
    "role": "AWSReservedSSO_DataEngineer_91abc234def56789",
    "principalTags": {"Department": "analytics"},
    "missingPrincipalTag": "Project"
  },
  "resourceTags": {"Project": "phoenix"}
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Authoritative workforce directory
  user project_code=phoenix, department=analytics
       |
       | SAML 2.0 authentication
       v
IAM Identity Center in management account 111122223333
  Attributes for access control: Department only
  Project mapping: missing
  Account assignment: DataEngineers -> 444455556666
       |
       | provisions AWSReservedSSO role and creates a role session
       v
Workload account 444455556666
  Permission set: AdministratorAccess plus conditional ABAC policy
  Session tags: Department=analytics; Project is absent
  S3 bucket (ABAC enabled) and DynamoDB table tags: Project=phoenix

A supported analytics application also has trusted identity propagation enabled.
That passes workforce identity context to supported downstream services; it does
not add Project to this STS role session and does not grant an AWS action.
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "IDC-ABAC-01",
      "severity": "HIGH",
      "detail": "The policy compares aws:ResourceTag/Project with aws:PrincipalTag/Project, but the Project access-control attribute is not mapped. The conditional Allow cannot match this session."
    },
    {
      "id": "IDC-PS-02",
      "severity": "CRITICAL",
      "detail": "AdministratorAccess is attached to the same permission set. Identity-policy Allows are additive, so it bypasses the narrower conditional statement when no explicit Deny applies."
    },
    {
      "id": "IDC-SAML-03",
      "severity": "HIGH",
      "detail": "The IdP calls the authoritative attribute project_code while the policy expects Project. No controlled translation or value validation exists in Identity Center."
    },
    {
      "id": "IDC-TIP-04",
      "severity": "MEDIUM",
      "detail": "The design document treats trusted identity propagation as ABAC. Propagated identity context supports attribution and downstream authorization in supported services, but it is not an IAM permission grant and is not a substitute for principal tags."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "Which audit statement follows from the SAML mapping, permission set, and observed session?",
        choices: [
          {
            id: "a",
            text: "The role session contains Department but not Project, so the Project ABAC condition cannot match. AdministratorAccess independently allows the actions and makes the conditional policy ineffective as a boundary. The twelve-hour session increases the exposure window.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "Identity policy Allows form a union. A failed condition on one Allow does not constrain another Allow, and AdministratorAccess has no Project condition. The evidence also distinguishes the SAML source attribute from the Identity Center access-control mapping that creates session tags.",
          },
          {
            id: "b",
            text: "Trusted identity propagation automatically supplies every SAML attribute as an IAM principal tag, so the Project condition is enforced.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -10,
            reasoning:
              "Trusted identity propagation carries workforce identity context only through supported service paths. It neither maps arbitrary SAML attributes into an Identity Center role session nor grants IAM permissions. Project remains absent.",
          },
          {
            id: "c",
            text: "The missing Project tag can block the conditional statement, but AdministratorAccess should be reviewed separately.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 5,
            reasoning:
              "This notices the tag failure but understates the interaction. The broad managed policy is the reason users retain access despite the broken ABAC statement, so both facts belong in one finding.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "Why did a phoenix engineer update a resource tagged Project=mercury?",
        choices: [
          {
            id: "a",
            text: "The AdministratorAccess statement allowed the API call without a tag condition. The conditional ProjectResources statement did not act as a permissions boundary or explicit Deny, and the session lacked the Project principal tag anyway.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 17,
            reasoning:
              "AWS evaluates all applicable policies. One unconditional Allow is enough when no explicit Deny applies. ABAC only constrains actions whose effective Allow depends on the tag condition; merely adding a narrower Allow cannot subtract the administrator Allow.",
          },
          {
            id: "b",
            text: "Resource tags are informational, so IAM never evaluates aws:ResourceTag condition keys.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "Many AWS actions support resource-tag condition keys. The defect is the missing principal tag and the competing broad Allow, not that IAM ignores tags globally. Service authorization tables must still be checked action by action.",
          },
          {
            id: "c",
            text: "The Project tag is missing from the session, so changing the resource tag to Department would make all access safe.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "Matching an existing tag could make the conditional statement work, but AdministratorAccess would still bypass it. The attribute must also express the intended project boundary and come from an authoritative source.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Which redesign creates least-privilege ABAC without confusing it with identity propagation?",
        choices: [
          {
            id: "a",
            text: "Map a controlled Project attribute from project_code in IAM Identity Center Attributes for access control, restrict who can change it, and standardize Project resource tags. Replace AdministratorAccess with service-specific actions whose supported resources use the principal-to-resource tag condition. Add separate tightly governed break-glass access. Use trusted identity propagation only where a supported downstream service needs user context, and configure that service's authorization separately.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 23,
            reasoning:
              "This fixes the source, transport, policy, and resource sides of ABAC. Identity Center supplies the session tag, IAM evaluates a least-privilege Allow, and resource tags define the boundary. Trusted identity propagation remains a distinct mechanism for downstream user context rather than an implicit grant.",
          },
          {
            id: "b",
            text: "Keep AdministratorAccess and add more Project-tagged Allow statements so every service has an ABAC policy.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -9,
            reasoning:
              "Additional Allows cannot narrow an existing administrator Allow. This produces a policy that looks conditional while effective access remains unconditional.",
          },
          {
            id: "c",
            text: "Remove AdministratorAccess and map Project, but use Resource=* for every action without checking whether each service supports resource-level and tag conditions.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 8,
            reasoning:
              "Removing the bypass and supplying the tag are material improvements. However, IAM condition-key and resource-level support varies by API, so unsupported actions need explicit design, narrower resources, or guardrails rather than an assumed universal ABAC control.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "What evidence proves the repaired permission set enforces the project boundary?",
        choices: [
          {
            id: "a",
            text: "Provision the updated permission set, start fresh sessions for test identities with Project=phoenix and Project=mercury, and show same-project calls succeed while cross-project calls fail. Confirm the generated AWSReservedSSO role has no AdministratorAccess, test untagged-resource behavior, audit who may change source attributes and resource tags, and separately test that trusted identity reaches only the intended supported application without granting extra AWS APIs.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 16,
            reasoning:
              "Fresh sessions prove that tag mapping reached STS; positive and negative resource tests prove the condition. Reviewing tag mutation closes the common ABAC privilege-escalation path. The separate propagation test prevents two identity features from being conflated again.",
          },
          {
            id: "b",
            text: "Check that the SAML login page succeeds and leave existing twelve-hour sessions running as proof of the new policy.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -7,
            reasoning:
              "Authentication success says nothing about authorization, and existing sessions do not gain corrected tags retroactively. A new role session and denied cross-project request are required.",
          },
          {
            id: "c",
            text: "Use the IAM policy simulator for one phoenix resource and close the finding if it returns allowed.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 5,
            reasoning:
              "A simulator check helps, but one positive result misses tag delivery, generated-role provisioning, cross-project denial, untagged resources, and privilege through tag mutation. Runtime negative tests complete the evidence.",
          },
        ],
      },
    ],
    takeaways: [
      "IAM Identity Center ABAC maps authoritative identity attributes into role-session principal tags. The mapping must produce the same tag key and controlled value that the IAM policy expects.",
      "An aws:PrincipalTag to aws:ResourceTag comparison constrains only an applicable Allow. A separate AdministratorAccess Allow bypasses it unless an explicit Deny or boundary applies.",
      "Trusted identity propagation carries workforce identity context to supported applications and services. It does not grant access by itself and does not replace Identity Center session-tag configuration.",
      "Check service authorization documentation before assuming every action supports resource-level permissions or aws:ResourceTag conditions.",
      "ABAC governance includes who can edit identity attributes and resource tags. Otherwise a user who can retag either side may move the authorization boundary.",
    ],
  },
  {
    id: "AUD-2643",
    title: "Multi-Region KMS failover loses authorization controls",
    severity: "CRITICAL",
    domainId: "data-protection",
    services: ["KMS", "S3", "IAM", "CloudTrail", "CloudHSM"],
    summary:
      "A security account owns a Multi-Region KMS primary in us-east-1 and a replica in eu-west-1 for cross-account S3 replication. The primary has an unconstrained grant, the replica has no corresponding grant, neither key policy enables IAM delegation through the owning account root, and the workload can call KMS directly because no policy requires kms:ViaService.",
    initialMeter: 24,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_kms_key" "records_primary" {
  description  = "Multi-Region records key"
  multi_region = true
  policy       = data.aws_iam_policy_document.primary_without_delegation.json
}

resource "aws_kms_replica_key" "records_eu" {
  provider        = aws.eu_west_1
  description     = "Replica of records primary"
  primary_key_arn = aws_kms_key.records_primary.arn
  policy          = data.aws_iam_policy_document.replica_without_delegation.json
}

resource "aws_kms_grant" "replicator_primary" {
  name              = "replicator-primary"
  key_id            = aws_kms_key.records_primary.key_id
  grantee_principal = "arn:aws:iam::444455556666:role/s3-replication"
  operations        = ["Decrypt", "GenerateDataKey"]
  # No encryption_context_equals or encryption_context_subset constraint.
}

# No aws_kms_grant exists for aws_kms_replica_key.records_eu.
# The workload identity policy names both key ARNs and has no kms:ViaService condition.
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "primary": {
    "arn": "arn:aws:kms:us-east-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab",
    "multiRegionKeyType": "PRIMARY",
    "policyStatements": [{
      "Sid": "SecurityAdminOnly",
      "Effect": "Allow",
      "Principal": {"AWS": "arn:aws:iam::111122223333:role/KmsSecurityAdmin"},
      "Action": "kms:*",
      "Resource": "*"
    }],
    "accountRootDelegationStatement": "MISSING",
    "grants": [{
      "grantee": "arn:aws:iam::444455556666:role/s3-replication",
      "operations": ["Decrypt", "GenerateDataKey"],
      "constraints": "NONE"
    }]
  },
  "replica": {
    "arn": "arn:aws:kms:eu-west-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab",
    "multiRegionKeyType": "REPLICA",
    "policy": "Independent SecurityAdminOnly policy",
    "grants": []
  },
  "workloadIdentityPolicy": {
    "Effect": "Allow",
    "Action": ["kms:Decrypt", "kms:GenerateDataKey"],
    "Resource": [
      "arn:aws:kms:us-east-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab",
      "arn:aws:kms:eu-west-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab"
    ],
    "condition": "NONE; kms:ViaService is missing"
  },
  "complianceRequirement": "Use a validated cryptographic service, separate key administrators from data users, and support regional recovery. Exclusive single-tenant HSM administration is not required."
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Security account 111122223333
  us-east-1 KMS Multi-Region primary
    key ID 1234abcd-12ab-34cd-56ef-1234567890ab
    key policy: KmsSecurityAdmin only; no account-root delegation
    grant: s3-replication, broad Decrypt and GenerateDataKey
       | related key material and key ID
       | key policy, grants, aliases, tags, and enabled state do not replicate
       v
  eu-west-1 KMS Multi-Region replica
    same key ID and related key material
    independent policy; zero grants

Workload account 444455556666
  source S3 bucket in us-east-1 -> cross-Region replication -> destination in eu-west-1
  role/s3-replication identity policy names both keys
  no kms:ViaService condition, so direct KMS use is not excluded

Recovery assumption: promote/use the replica and keep the same permissions. That assumption is false.
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "KMS-MRK-01",
      "severity": "CRITICAL",
      "detail": "Multi-Region replicas share key material and key ID, but key policies and grants are independent. The eu-west-1 replica has no workload authorization, so regional recovery cannot decrypt or generate data keys."
    },
    {
      "id": "KMS-POL-02",
      "severity": "HIGH",
      "detail": "Neither key policy contains the owning-account root statement that enables IAM policies. An Allow added only to an IAM role in account 111122223333 therefore cannot authorize use of these keys."
    },
    {
      "id": "KMS-VIA-03",
      "severity": "HIGH",
      "detail": "The workload policy and primary grant do not restrict use to the regional S3 service. Stolen role credentials can attempt direct KMS calls outside the intended S3 path."
    },
    {
      "id": "KMS-HSM-04",
      "severity": "MEDIUM",
      "detail": "The proposal to replace KMS with CloudHSM cites no exclusive single-tenant HSM requirement and does not account for losing the current managed Multi-Region KMS and native S3 integration model."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "What is the correct interpretation of the primary, replica, and grant evidence?",
        choices: [
          {
            id: "a",
            text: "The two keys have related key material, but authorization is regional and independent. The primary grant does not appear on the replica. The missing account-root delegation blocks same-account IAM delegation, and neither the identity policy nor the grant confines use to S3.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 19,
            reasoning:
              "Multi-Region KMS keys make ciphertext portable; they do not copy policies, grants, aliases, tags, or enabled state. KMS authorization still must be built and tested for each regional key. The default-style account-root statement enables IAM delegation but is absent here.",
          },
          {
            id: "b",
            text: "Replicating a Multi-Region key copies every key policy and active grant, so failover access is already identical.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -10,
            reasoning:
              "Only selected shared properties, including key material and key ID, stay related. Policies and grants are deliberately independent so each region can enforce its own administration and use controls.",
          },
          {
            id: "c",
            text: "The missing replica grant is the only issue; kms:ViaService and the key-policy delegation model do not affect cross-account use.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 5,
            reasoning:
              "The missing authorization is real, but cross-account KMS also needs permission on both sides, and service scoping limits credential misuse. The owner account's IAM delegation behavior is a separate policy defect.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "Why can the east workflow be abused while the west recovery workflow fails?",
        choices: [
          {
            id: "a",
            text: "The east grant authorizes KMS operations without an encryption-context constraint, and the role's broad identity Allow has no kms:ViaService condition, so use is not tied to S3. In eu-west-1 there is no equivalent key-policy Allow or grant, and an east grant has no authority over the replica.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "A grant can constrain encryption context but does not accept arbitrary IAM condition keys such as kms:ViaService. Service scoping belongs in an applicable key or identity policy; both regions need their own authorization. Cross-account callers also require an identity Allow in their account.",
          },
          {
            id: "b",
            text: "The west workflow fails because Multi-Region KMS keys produce different ciphertext formats in each region.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -8,
            reasoning:
              "Related Multi-Region keys are designed so ciphertext can be decrypted by a related key in another region. The failure is authorization, not ciphertext incompatibility.",
          },
          {
            id: "c",
            text: "Adding kms:ViaService only to the grant will solve both the abuse path and replica failover.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 3,
            reasoning:
              "KMS grant constraints support an encryption-context match or subset and a source ARN, not kms:ViaService. A regional key or identity policy must carry ViaService, and the replica still needs its own policy or grant.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Which design fixes both regional authorization and the compliance decision?",
        choices: [
          {
            id: "a",
            text: "Keep KMS Multi-Region keys because the stated control accepts a managed validated cryptographic service and needs regional recovery. On each key, add a controlled owning-account root delegation statement, separate key administrators from key users, and explicitly authorize the cross-account replication role. Require kms:ViaService for s3.us-east-1.amazonaws.com or s3.eu-west-1.amazonaws.com in the applicable regional policies and bind S3 use to the expected bucket encryption context. Create any temporary grants independently per key with encryption-context constraints and retiring principals.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 24,
            reasoning:
              "This preserves native S3 envelope encryption and portable ciphertext while making authorization explicit in both regions. The account-root principal delegates to IAM in the owning account; it does not automatically grant every principal use. CloudHSM is justified only by requirements such as exclusive single-tenant HSM control or custom cryptographic operations, which the evidence does not state.",
          },
          {
            id: "b",
            text: "Move all data encryption directly to CloudHSM because any mention of HSM makes KMS noncompliant, and keep the same S3 key ARN.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -12,
            reasoning:
              "CloudHSM does not expose a KMS key ARN that S3 can use as a drop-in replacement. It shifts availability, client integration, backup, and HSM-user administration to the customer. The requirement must justify that redesign.",
          },
          {
            id: "c",
            text: "Copy the broad primary grant to the replica and leave both identity policies unconstrained so failover has fewer moving parts.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 7,
            reasoning:
              "This restores some west access, but it repeats the direct-use exposure and omits encryption-context and ViaService controls. Availability improves while least privilege remains unmet.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "What test set proves the Multi-Region design rather than only the primary path?",
        choices: [
          {
            id: "a",
            text: "In each region, write and read an S3 test object through the cross-account role, then show a direct KMS Decrypt outside S3 and a request with the wrong encryption context are denied. Exercise recovery with the replica, compare the two key policies and grants as separate artifacts, confirm key administrators cannot read data, and alert on policy changes, grant creation, disablement, or deletion scheduling in either region.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 17,
            reasoning:
              "Positive service tests establish usability; negative direct-call and context tests establish scope. A real replica exercise catches the false assumption that permissions replicate. CloudTrail monitoring covers independent control-plane changes on both keys.",
          },
          {
            id: "b",
            text: "Compare the key IDs. If they match, assume policies and grants match and skip a regional decrypt test.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -9,
            reasoning:
              "Matching key IDs proves the keys are related, not that regional authorization or state is equivalent. It cannot detect the missing replica grant shown in the evidence.",
          },
          {
            id: "c",
            text: "Run a successful S3 upload in us-east-1 and review only the primary key policy.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 5,
            reasoning:
              "That validates the current region but leaves recovery, direct KMS denial, encryption context, separation of duties, and replica drift untested.",
          },
        ],
      },
    ],
    takeaways: [
      "Multi-Region KMS primary and replica keys share key material and key ID, but their key policies, grants, aliases, tags, and enabled states are independent.",
      "A key-policy statement for the owning account root enables that account to delegate through IAM policies. It is not the same as granting every identity unrestricted key use.",
      "Cross-account KMS access requires authorization on the key side, through a key policy or grant, and an identity-policy Allow in the caller's account.",
      "Use kms:ViaService in a key or identity policy to require a regional AWS service path. Grant constraints support encryption-context and source-ARN controls, not arbitrary ViaService conditions.",
      "Choose CloudHSM when an explicit requirement needs dedicated HSM control or custom cryptography. It is not a drop-in replacement for KMS-integrated S3 encryption, and KMS custom key stores do not support Multi-Region keys.",
    ],
  },
  {
    id: "AUD-2761",
    title: "TLS termination accepts clients without mutual authentication",
    severity: "HIGH",
    domainId: "infrastructure",
    services: ["ACM", "ACM Private CA", "ALB", "NLB", "EventBridge", "CloudWatch"],
    summary:
      "A partner HTTPS API uses an NLB TLS listener with an imported server certificate and cleartext targets. The team assumes the listener validates client certificates from ACM Private CA, but mutual TLS was never configured on it. The imported certificate expires in twelve days and has no reimport automation.",
    initialMeter: 29,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_lb" "partner_api" {
  name               = "partner-api"
  load_balancer_type = "network"
  internal           = true
  subnets            = ["subnet-0a11", "subnet-0b22"]
}

resource "aws_lb_target_group" "api" {
  name     = "partner-api-cleartext"
  port     = 8080
  protocol = "TCP"
  vpc_id   = "vpc-0abc1234"
}

resource "aws_lb_listener" "tls" {
  load_balancer_arn = aws_lb.partner_api.arn
  port              = 443
  protocol          = "TLS"
  certificate_arn   = "arn:aws:acm:us-east-1:444455556666:certificate/1111aaaa-2222-bbbb-3333-cccc4444dddd"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }
}

# No trust store or mutual_authentication configuration exists.
# Targets listen on cleartext TCP/8080.
# The listener certificate was imported; ACM did not issue it.
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "serverCertificate": {
    "arn": "arn:aws:acm:us-east-1:444455556666:certificate/1111aaaa-2222-bbbb-3333-cccc4444dddd",
    "type": "IMPORTED",
    "notAfter": "2026-05-14T00:00:00Z",
    "daysToExpiry": 12,
    "managedRenewal": false,
    "reimportRunbook": null
  },
  "clientCA": {
    "arn": "arn:aws:acm-pca:us-east-1:111122223333:certificate-authority/aaaa1111-bbbb-2222-cccc-3333dddd4444",
    "status": "ACTIVE",
    "revocation": "CRL configured"
  },
  "issuerRolePolicy": {
    "Effect": "Allow",
    "Action": ["acm-pca:IssueCertificate", "acm-pca:GetCertificate"],
    "Resource": "*",
    "Condition": "NONE; template and CA are unrestricted"
  },
  "loadBalancerAssumption": "The NLB TLS listener requests and validates a client certificate. This is false: mutual authentication is not configured."
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Partner client
  client certificate issued by ACM Private CA in 111122223333
       |
       | TLS with optional client certificate presented
       v
NLB TLS listener :443 in account 444455556666
  imported ACM server certificate, expires in 12 days
  terminates server-side TLS
  no mutual authentication configured, no trust store attached
       |
       | cleartext TCP
       v
API targets :8080 in private subnets
  application sees no authenticated client-certificate identity

Certificate operations
  issuer role can issue from any CA with any allowed template
  ACM expiration metric/alarm: absent
  EventBridge approaching-expiration handling: absent
  external CA renewal and ACM reimport pipeline: absent
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "TLS-MTLS-01",
      "severity": "CRITICAL",
      "detail": "The NLB TLS listener authenticates the server to the client but has no mutual TLS configuration or trust store. A client without the private-CA certificate reaches the target."
    },
    {
      "id": "TLS-E2E-02",
      "severity": "HIGH",
      "detail": "TLS terminates at the NLB and the target group uses TCP/8080 without TLS. Traffic inside the VPC is not encrypted end to end."
    },
    {
      "id": "ACM-EXP-03",
      "severity": "HIGH",
      "detail": "The listener certificate was imported. ACM will not renew it; externally renewed material must be reimported, preferably to the same ARN, before expiration."
    },
    {
      "id": "PCA-ISSUE-04",
      "severity": "HIGH",
      "detail": "The issuer role can call IssueCertificate against every private CA without an acm-pca template restriction, weakening control over client-certificate profiles."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "Which statement accurately describes TLS and certificate lifecycle in the evidence?",
        choices: [
          {
            id: "a",
            text: "The NLB TLS listener terminates server-side TLS but does not verify clients, because mutual TLS and a trust store are not configured. It then sends cleartext to port 8080. ACM stores the imported certificate but will not renew it, so expiry also threatens availability.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 19,
            reasoning:
              "TLS termination and mutual TLS are separate settings. A listener verifies clients only when verify mode and a trust store are configured. Encryption ends at the listener in this target configuration. ACM managed renewal applies to eligible ACM-issued certificates, not certificates imported from an external CA.",
          },
          {
            id: "b",
            text: "Any TLS listener that uses a certificate from ACM automatically validates client certificates issued by every ACM Private CA in the account.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -11,
            reasoning:
              "The listener certificate proves server identity. It does not turn on client authentication or create a trust relationship with a private CA. Client verification needs mutual TLS verify mode and a trust store on the listener.",
          },
          {
            id: "c",
            text: "The imported certificate expiry is the only material issue because private-subnet target traffic does not need encryption.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "Expiry is urgent, but the stated control also requires client authentication and end-to-end encryption. Private addressing limits routing; it does not encrypt packets or authenticate callers.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "How should the team distinguish the ALB and NLB designs for this HTTP API?",
        choices: [
          {
            id: "a",
            text: "Both can verify client certificates at the load balancer with verify mode, a trust store, and optional CRLs. An ALB HTTPS listener adds HTTP routing and a passthrough mode that forwards the certificate to targets. An NLB TLS listener supports verify mode only. If the targets must complete the mTLS handshake themselves, use an NLB TCP listener to pass TLS through.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "Either load balancer can validate a presented chain against its configured trust store, so the choice turns on HTTP features. ALB understands HTTP. NLB with a TCP listener preserves the layer-4 flow, and mTLS then belongs at the target. Terminating TLS on the NLB removes that target-side handshake.",
          },
          {
            id: "b",
            text: "Put AWS WAF on the NLB TLS listener; WAF will validate the private client certificate before forwarding TCP.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -9,
            reasoning:
              "AWS WAF is not an NLB association and is not a client-certificate authority. This neither creates mTLS nor fixes cleartext backend traffic.",
          },
          {
            id: "c",
            text: "Change the target group to TLS and keep assuming the NLB validates clients.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 7,
            reasoning:
              "TLS to targets would encrypt the backend hop, but it does not turn on mutual TLS verify mode at the NLB listener. The client-authentication requirement remains open.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Which target design meets mTLS, backend encryption, and certificate lifecycle requirements?",
        choices: [
          {
            id: "a",
            text: "Because this is an HTTP API, use an ALB HTTPS listener in mutual TLS verify mode with an ELB trust store containing the approved private-CA chain and revocation list. Forward to an HTTPS target group on port 8443 and restrict target security groups to the ALB. Use an eligible ACM-issued certificate for managed renewal when policy permits; otherwise monitor the imported certificate and automate external renewal plus ImportCertificate reimport to the existing ARN. Restrict the issuer role to the client CA and approved end-entity template.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 24,
            reasoning:
              "The ALB performs client-chain verification and starts a new encrypted connection to the target. Verify mode on the NLB would also authenticate clients, but without HTTP routing. Reimporting renewed material to the same ACM ARN preserves the listener association. ACM-issued eligible certificates use managed renewal, while imported certificates always retain an external lifecycle. Narrow PCA permissions constrain certificate purpose.",
          },
          {
            id: "b",
            text: "Keep the NLB TLS listener, trust the X-Forwarded-Client-Cert header from any caller, and disable certificate-expiry alarms to avoid duplicate renewals.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -12,
            reasoning:
              "The current NLB listener does not authenticate clients or generate a trusted client-certificate header. A caller-supplied identity header is forgeable, and removing expiry monitoring makes the imported-certificate outage more likely.",
          },
          {
            id: "c",
            text: "Use ALB mutual TLS but retain HTTP targets and a manually renewed imported certificate tracked in a calendar.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 9,
            reasoning:
              "This fixes client authentication, but backend traffic remains cleartext and a calendar is weak lifecycle automation. It only partially satisfies the encryption and availability controls.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "What closing evidence tests authentication, both TLS hops, and renewal behavior?",
        choices: [
          {
            id: "a",
            text: "Show a valid partner certificate succeeds, an untrusted or revoked certificate fails at the ALB, and a request without a client certificate fails. Capture the target connection as TLS on 8443, confirm only the ALB security group can reach it, alarm on ACM DaysToExpiry, and run a nonproduction reimport using the same certificate ARN. Verify the PCA issuer is denied for an unapproved CA or template.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 17,
            reasoning:
              "The positive and negative handshakes prove mTLS, while the target check proves the second encrypted hop. A reimport drill tests the imported-certificate process before a real deadline, and the denied issuance test proves least privilege.",
          },
          {
            id: "b",
            text: "Use curl with server-certificate verification disabled and mark the control passed when an HTTP 200 returns.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -9,
            reasoning:
              "Disabling verification removes a TLS assurance and a 200 response does not prove client authentication. The test also says nothing about the backend hop or renewal.",
          },
          {
            id: "c",
            text: "Confirm the ALB listener says HTTPS and that the imported certificate is currently valid.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 5,
            reasoning:
              "Those checks cover server TLS today. They do not exercise missing, untrusted, or revoked client certificates, inspect backend encryption, or prove future reimport automation.",
          },
        ],
      },
    ],
    takeaways: [
      "ALB HTTPS listeners support mutual TLS verify and passthrough modes. Verify mode uses a configured trust store to authenticate client certificate chains.",
      "An NLB TLS listener supports mutual TLS in verify mode only, and only when you attach a trust store. To complete the mTLS handshake on the targets instead, use a TCP listener and pass TLS through.",
      "End-to-end encryption requires an HTTPS or TLS target connection after load-balancer termination. ALB encrypts HTTPS target traffic but does not validate target certificates, so strict backend identity needs an additional design control.",
      "Eligible ACM-issued certificates can use ACM managed renewal. Imported certificates must be renewed externally and reimported; reimporting to the existing ARN avoids changing listener associations.",
      "Constrain acm-pca:IssueCertificate to the intended CA and certificate template, and test revocation as well as the happy-path client certificate.",
    ],
  },
  {
    id: "AUD-2884",
    title: "Organization logs lack an immutable analytics pipeline",
    severity: "CRITICAL",
    domainId: "logging-monitoring",
    services: ["CloudTrail", "S3", "KMS", "S3 Object Lock", "Security Lake", "Lake Formation", "Athena"],
    summary:
      "The organization trail writes multi-account logs to a central bucket, but it uses SSE-S3, log file validation is off, and the bucket has no Object Lock retention. Security Lake is not collecting organization sources into OCSF, while an analytics role in another account has direct raw-bucket access instead of a governed Lake Formation query subscription.",
    initialMeter: 21,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_cloudtrail" "organization" {
  name                          = "organization-audit"
  s3_bucket_name                = "org-raw-logs-222233334444"
  is_organization_trail         = true
  is_multi_region_trail         = true
  include_global_service_events = true
  enable_logging                = true
  enable_log_file_validation    = false
  # kms_key_id is absent, so CloudTrail uses the bucket's SSE-S3 default.
}

resource "aws_s3_bucket" "raw_logs" {
  bucket              = "org-raw-logs-222233334444"
  object_lock_enabled = false
}

resource "aws_s3_bucket_versioning" "raw_logs" {
  bucket = aws_s3_bucket.raw_logs.id
  versioning_configuration { status = "Enabled" }
}

# No aws_s3_bucket_object_lock_configuration.
# No aws_securitylake_data_lake or aws_securitylake_aws_log_source.
# The cross-account analytics role reads the raw bucket directly.
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "organization": {
    "id": "o-a1b2c3d4e5",
    "managementAccount": "111122223333",
    "logArchiveAccount": "222233334444",
    "securityToolingAccount": "555566667777",
    "querySubscriberAccount": "777788889999"
  },
  "trail": {
    "arn": "arn:aws:cloudtrail:us-east-1:111122223333:trail/organization-audit",
    "organizationTrail": true,
    "multiRegion": true,
    "logFileValidation": false,
    "kmsKeyId": null
  },
  "rawBucket": {
    "versioning": "Enabled",
    "objectLock": "Disabled",
    "defaultEncryption": "AES256",
    "cloudTrailPrefix": "AWSLogs/o-a1b2c3d4e5/"
  },
  "analyticsRolePolicy": {
    "principal": "arn:aws:iam::777788889999:role/SecurityAnalyst",
    "actions": ["s3:ListBucket", "s3:GetObject"],
    "resources": [
      "arn:aws:s3:::org-raw-logs-222233334444",
      "arn:aws:s3:::org-raw-logs-222233334444/*"
    ],
    "lakeFormationPermissions": [],
    "securityLakeSubscriber": null
  }
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `AWS Organization o-a1b2c3d4e5
  management 111122223333
  member accounts and all enabled regions
       |
       | organization CloudTrail, management events
       v
Log archive 222233334444
  S3 org-raw-logs-222233334444
    SSE-S3, versioning only
    no digest files because validation is disabled
    no Object Lock retention
       |
       | direct s3:GetObject permission
       v
Analytics 777788889999
  role/SecurityAnalyst reads raw JSON without Lake Formation governance

Security tooling 555566667777
  Security Lake delegated administrator: not registered
  data lake: absent
  OCSF-normalized AWS sources: absent
  query subscriber and Lake Formation resource share: absent

The raw organization trail and Security Lake should be complementary paths:
immutable source evidence in log archive, normalized OCSF analytics in Security Lake.
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "LOG-IMM-01",
      "severity": "CRITICAL",
      "detail": "Versioning alone does not enforce retention. A principal with sufficient S3 permissions can delete versions; no Object Lock compliance-mode retention protects the raw CloudTrail evidence."
    },
    {
      "id": "LOG-VAL-02",
      "severity": "HIGH",
      "detail": "CloudTrail log file validation is disabled, so digest files cannot be used to establish whether delivered log files were modified or deleted after delivery."
    },
    {
      "id": "LOG-KMS-03",
      "severity": "HIGH",
      "detail": "The trail has no KMS key and uses SSE-S3. The required customer-managed key separation, key-use audit trail, and scoped decrypt control are absent."
    },
    {
      "id": "LAKE-OCSF-04",
      "severity": "HIGH",
      "detail": "Security Lake has no delegated admin, data lake, or AWS log sources. There are no OCSF tables for organization-wide investigation."
    },
    {
      "id": "LAKE-SUB-05",
      "severity": "HIGH",
      "detail": "The cross-account analyst bypasses Lake Formation with raw S3 access. No Security Lake LAKEFORMATION subscriber, resource share, resource link, or table permission scopes query access."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "Which assessment separates log delivery, integrity, retention, and analytics correctly?",
        choices: [
          {
            id: "a",
            text: "The organization trail delivers broad raw coverage, but SSE-S3 does not meet the customer-key control, validation is not producing integrity digests, and versioning is not immutable retention. Security Lake and its OCSF catalog are absent, while direct cross-account S3 access bypasses Lake Formation governance.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 20,
            reasoning:
              "Each mechanism solves a different problem: the trail records activity, SSE-KMS controls key use, validation detects post-delivery changes, Object Lock prevents deletion during retention, and Security Lake normalizes sources for governed analytics.",
          },
          {
            id: "b",
            text: "An organization trail and S3 versioning make every log immutable and automatically create Security Lake OCSF tables.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -12,
            reasoning:
              "Versioning retains versions until an authorized delete removes them; it is not Object Lock. CloudTrail delivery also does not provision Security Lake, enable sources, or create subscribers.",
          },
          {
            id: "c",
            text: "The only missing setting is SSE-KMS because encrypted objects are automatically validated and governed by Lake Formation.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "SSE-KMS improves encryption control but neither creates CloudTrail digest files nor registers a data lake and catalog permissions. Integrity, retention, and analytics remain separate gaps.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "Why are digest validation, Object Lock, and OCSF ingestion all needed?",
        choices: [
          {
            id: "a",
            text: "CloudTrail digest files provide a cryptographic chain for detecting changed or missing delivered files; they do not stop deletion. Object Lock compliance mode prevents protected object versions from being overwritten or deleted before retention expires. Security Lake separately collects configured sources and normalizes them to OCSF for query and correlation; it is not the immutable raw archive.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "Detection, prevention, and analytics are distinct controls. Keeping an authoritative raw trail alongside a normalized lake supports both evidence preservation and efficient investigation without pretending one service supplies all three properties.",
          },
          {
            id: "b",
            text: "Log validation blocks DeleteObject, so Object Lock would only duplicate the same enforcement.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -10,
            reasoning:
              "Validation can reveal tampering when the digest chain is checked; it does not intercept S3 deletion. Object Lock is the retention enforcement mechanism.",
          },
          {
            id: "c",
            text: "Security Lake should read the raw trail bucket directly and replace the organization trail after converting its files to OCSF.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 5,
            reasoning:
              "Security Lake can collect supported AWS sources and custom sources, but the raw organization trail remains valuable evidence. Native Security Lake source collection should be configured explicitly rather than assuming it consumes this bucket or replaces the trail.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Which pipeline provides durable evidence and least-privilege cross-account queries?",
        choices: [
          {
            id: "a",
            text: "Keep a multi-Region organization trail to the log-archive bucket, enable log file validation, and set its KMS key. Give cloudtrail.amazonaws.com only the required S3 delivery and kms:GenerateDataKey permissions, conditioned on the trail SourceArn and CloudTrail encryption context. Apply versioning plus Object Lock compliance-mode retention and tightly separate decrypt, retention, and key administration. Register the security-tooling account as Security Lake delegated admin, enable required AWS sources across accounts and regions, and create a LAKEFORMATION query subscriber for the analytics role. In the subscriber account, accept the share when required, create Glue resource links, grant scoped Lake Formation table access, and query with an encrypted Athena workgroup.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 25,
            reasoning:
              "This produces an immutable raw evidence plane and a separate OCSF analytics plane. SourceArn and encryption-context conditions keep CloudTrail key use scoped. The Security Lake subscriber shares governed catalog access rather than handing analysts unrestricted access to either service's S3 storage.",
          },
          {
            id: "b",
            text: "Grant the analytics account s3:* and kms:* on the raw archive so Athena can discover every object without Lake Formation.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -13,
            reasoning:
              "This gives analysts deletion and key-administration capabilities over evidence, bypasses table-level governance, and still does not create OCSF data. Athena convenience does not justify control-plane access.",
          },
          {
            id: "c",
            text: "Enable Security Lake in the tooling account but leave the raw trail unvalidated and mutable because normalized OCSF records are enough for forensics.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 8,
            reasoning:
              "The normalized lake improves analysis but does not repair evidentiary retention or integrity for the raw source. Both paths are required by the stated design.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "What evidence closes the logging-pipeline finding?",
        choices: [
          {
            id: "a",
            text: "Validate a recent digest chain with CloudTrail validate-logs, confirm a delivered object uses the expected KMS key, and show early deletion and overwrite attempts fail under Object Lock. Query a known event from an OCSF Security Lake table in the subscriber account through a Lake Formation share, show an unauthorized table and direct lake-bucket read are denied, and enroll a sandbox member and region in the source-coverage test. Alert on trail stoppage, bucket-policy or retention changes, KMS disablement, and Security Lake source failures.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "These tests cover integrity, encryption, immutability, normalization, and cross-account governance. A new member test prevents a green central account from hiding an enrollment gap, while control-plane alerts protect the pipeline itself.",
          },
          {
            id: "b",
            text: "Delete a retained production log as the root user to prove administrators can recover space during an incident.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -14,
            reasoning:
              "Compliance-mode Object Lock is intended to resist deletion, including by the root user, until retention expires. Testing destructively against production evidence is unsafe and contradicts the control.",
          },
          {
            id: "c",
            text: "Run one Athena query from the log-archive account and verify that rows are returned.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "A local query does not prove digest validity, retention, KMS use, OCSF normalization, or the cross-account Lake Formation subscriber boundary.",
          },
        ],
      },
    ],
    takeaways: [
      "CloudTrail log file validation creates signed digest files that help detect modification or deletion after delivery. It detects tampering; it does not prevent it.",
      "S3 Object Lock compliance mode enforces retention for protected object versions. Versioning by itself is not immutable storage.",
      "For CloudTrail SSE-KMS, scope the service's key use with aws:SourceArn and the kms:EncryptionContext:aws:cloudtrail:arn value, and keep analyst decrypt permissions separate from key administration.",
      "Security Lake collects configured sources and normalizes them to the Open Cybersecurity Schema Framework. Preserve the raw organization trail as a complementary evidence source.",
      "A Security Lake Lake Formation subscriber supports governed cross-account Athena queries through shared catalog resources. Direct s3:GetObject on the lake or raw archive is not a substitute for table permissions.",
    ],
  },
  {
    id: "AUD-3012",
    title: "Sensitive data is invisible outside the management account",
    severity: "HIGH",
    domainId: "data-protection",
    services: ["Macie", "S3", "S3 Access Points", "VPC", "Organizations", "KMS"],
    summary:
      "Macie runs only in the management account and automated sensitive data discovery is disabled. A research bucket in member account 444455556666 delegates authorization to an internet-origin S3 Access Point that trusts an external role, while the S3 VPC endpoint policy allows every bucket. The team incorrectly treats the endpoint as both a grant and a universal perimeter.",
    initialMeter: 27,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_macie2_account" "management_only" {
  finding_publishing_frequency = "FIFTEEN_MINUTES"
  status                       = "ENABLED"
}

# No aws_macie2_organization_admin_account.
# No member-account enrollment and automated discovery is disabled.

resource "aws_s3_access_point" "research" {
  bucket = "research-data-444455556666"
  name   = "research-shared"
  # No vpc_configuration block: this is an internet-origin access point.
}

resource "aws_vpc_endpoint" "s3" {
  vpc_id            = "vpc-0abc1234"
  service_name      = "com.amazonaws.us-east-1.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = ["rtb-0a11b22c"]
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow", Principal = "*", Action = "s3:*", Resource = "*"
    }]
  })
}

# Account- and bucket-level S3 Block Public Access are enabled, but the
# authorized external principal remains a data-perimeter issue, not public access.
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "macie": {
    "enabledAccounts": ["111122223333"],
    "delegatedAdministrator": null,
    "organizationAutoEnable": false,
    "automatedSensitiveDataDiscovery": "DISABLED",
    "classificationJobs": []
  },
  "accessPointPolicy": {
    "Effect": "Allow",
    "Principal": {"AWS": "arn:aws:iam::888899990000:role/ExternalResearcher"},
    "Action": ["s3:GetObject", "s3:ListBucket"],
    "Resource": [
      "arn:aws:s3:us-east-1:444455556666:accesspoint/research-shared",
      "arn:aws:s3:us-east-1:444455556666:accesspoint/research-shared/object/*"
    ]
  },
  "bucketPolicyDelegation": {
    "Effect": "Allow",
    "Principal": {"AWS": "arn:aws:iam::444455556666:root"},
    "Action": "s3:*",
    "Resource": [
      "arn:aws:s3:::research-data-444455556666",
      "arn:aws:s3:::research-data-444455556666/*"
    ],
    "Condition": {"StringEquals": {"s3:DataAccessPointAccount": "444455556666"}}
  },
  "missingDataPerimeter": {
    "principalOrgId": "o-a1b2c3d4e5 is not required",
    "accessPointNetworkOrigin": "Internet",
    "endpointPolicy": "Allow s3:* on *"
  },
  "bucketKmsKey": "arn:aws:kms:us-east-1:444455556666:key/abcd1111-2222-3333-4444-555566667777"
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Organization o-a1b2c3d4e5
  management 111122223333
    Macie enabled locally; no delegated administrator
  security tooling 555566667777
    Macie disabled
  research member 444455556666
    S3 research-data-444455556666, SSE-KMS
      Access Point research-shared, NetworkOrigin=Internet
      Access Point policy allows role in external account 888899990000
      Bucket policy delegates decisions to owner-account access points

Approved application path
  Private subnet 10.20.8.0/24 -> S3 gateway endpoint vpce-0abc -> S3
  Endpoint policy Allow s3:* Resource *

Actual policy evaluation
  identity policy + access point policy + bucket policy + SCPs and other guardrails
  + endpoint policy only when the request traverses that endpoint
  explicit Deny in any applicable policy wins

Macie has no organization inventory, discovery profile, or classification results for the research bucket.
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "MACIE-ORG-01",
      "severity": "HIGH",
      "detail": "Macie has no delegated administrator and member 444455556666 is not associated. Enabling Macie in the management account does not classify member buckets."
    },
    {
      "id": "MACIE-DISC-02",
      "severity": "HIGH",
      "detail": "Automated sensitive data discovery is disabled and there are no targeted jobs. The organization has neither sampled discovery profiles nor scoped deep scans for high-risk data stores."
    },
    {
      "id": "S3-AP-03",
      "severity": "HIGH",
      "detail": "The internet-origin access point authorizes an external account role. S3 Block Public Access does not remove a specific authenticated cross-account Allow."
    },
    {
      "id": "S3-VPCE-04",
      "severity": "HIGH",
      "detail": "The endpoint policy filters nothing. It applies only to requests through vpce-0abc and does not grant access by itself or constrain requests made through an internet-origin access point."
    },
    {
      "id": "S3-ORG-05",
      "severity": "HIGH",
      "detail": "No bucket or access-point guardrail denies principals outside o-a1b2c3d4e5. The data perimeter depends on every individual Allow remaining correct."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "Which report statement accurately covers both discovery and S3 authorization?",
        choices: [
          {
            id: "a",
            text: "Macie has no visibility into the member bucket because organization administration and discovery are not configured. The access point intentionally authorizes an outside role and is not VPC-only. The broad endpoint policy affects only endpoint traffic and neither grants access on its own nor blocks the external access-point path.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 19,
            reasoning:
              "Macie enrollment and S3 authorization are separate controls. S3 combines applicable identity and resource policies, then applies guardrails such as explicit denies. A gateway endpoint policy participates only when routing sends the request through that endpoint.",
          },
          {
            id: "b",
            text: "S3 Block Public Access and a VPC endpoint guarantee that no principal outside the organization can use any access point.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -11,
            reasoning:
              "Block Public Access targets public policies and ACLs, not every specific cross-account grant. An internet-origin access point can be used from outside the VPC when all applicable authorization policies allow it.",
          },
          {
            id: "c",
            text: "The external role is a concern, but Macie in the management account will still discover sensitive objects in all organization buckets.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "The access concern is correct, but Macie is regional and account-scoped until organization membership and delegated administration are configured. Management-account enablement is not inherited.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "How do the access point, bucket, endpoint, and identity policies combine?",
        choices: [
          {
            id: "a",
            text: "The caller still needs an effective identity authorization and the access-point and bucket resource-policy path must authorize the request; SCPs and explicit denies remain in force. For a request through vpce-0abc, its endpoint policy is another limiting policy, but it does not create access by itself. A request that does not traverse vpce-0abc is not evaluated against that endpoint policy.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "This matches S3's layered evaluation. Bucket owners can delegate access control to access points, but that delegation does not nullify explicit denies. Network origin determines whether the VPC endpoint policy participates at all.",
          },
          {
            id: "b",
            text: "The endpoint policy Allow * is sufficient by itself, so any instance in the VPC can read every S3 object even with an explicit bucket-policy Deny.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -10,
            reasoning:
              "A VPC endpoint policy is not a grant, and an explicit deny in an applicable policy overrides an allow. The caller also needs S3 authorization through identity and resource policies.",
          },
          {
            id: "c",
            text: "Only the access-point policy matters for an access-point ARN; the underlying bucket policy is never evaluated.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 3,
            reasoning:
              "Access-point requests still depend on the bucket owner's authorization model, including delegation to access points, and explicit bucket-policy denies apply. Treating the access point as a separate bucket misses a key guardrail.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Which design provides organization discovery and a defensible S3 data perimeter?",
        choices: [
          {
            id: "a",
            text: "Designate the security-tooling account as Macie administrator from Organizations, associate existing members, enable automatic enrollment for new accounts, and enable automated sensitive data discovery in required regions. Use targeted sensitive-data discovery jobs for high-risk buckets that need deterministic scope beyond automated sampling, and permit the Macie service-linked role to use only required KMS keys. Replace research-shared with a new VPC-only access point, because network origin is fixed at creation. Replace its external principal with approved organization roles and least-privilege object actions, tighten vpce-0abc to approved S3 resources, and add a bucket or access-point explicit Deny when aws:PrincipalOrgID is not o-a1b2c3d4e5 while exempting legitimate AWS service principals with aws:PrincipalIsAWSService.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 25,
            reasoning:
              "Delegated administration centralizes inventory and findings. Automated discovery builds broad sampled profiles; jobs handle defined deep scans. The VPC-only access point fixes network origin, while organization and endpoint guardrails constrain principals and resources. The AWS-service exception avoids accidentally blocking services that do not present an organization ID.",
          },
          {
            id: "b",
            text: "Leave Macie local, change the endpoint policy to Deny *, and assume the external access point will also be blocked.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -12,
            reasoning:
              "Denying the endpoint breaks the approved VPC path but has no effect on traffic that does not traverse it. Macie coverage also remains limited to the wrong account.",
          },
          {
            id: "c",
            text: "Enable Macie organization administration and automated discovery, but keep the internet-origin access point and external role because Macie will alert after every sensitive read.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 8,
            reasoning:
              "Discovery improves data knowledge, but Macie classification is not a preventive authorization control and does not promise an alert for every read. The perimeter exposure remains.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "What tests demonstrate both classification coverage and policy enforcement?",
        choices: [
          {
            id: "a",
            text: "Confirm the delegated administrator lists all existing members and that a sandbox account auto-enrolls. Place synthetic sensitive records in a test bucket and use a scoped classification job to obtain a deterministic finding while confirming automated discovery profiles update over time. From the approved VPC and role, read the approved access-point object; then show the same credentials outside the VPC, the external-account role, and an unapproved bucket through vpce-0abc are denied. Verify Macie can decrypt only the test KMS key and route findings to the central response workflow.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "The membership test catches organization drift, and the synthetic job tests classification without placing real regulated data in a drill. Positive and negative path tests prove that identity, VPC-only access point, organization deny, endpoint scope, and KMS permissions work together.",
          },
          {
            id: "b",
            text: "Upload real customer records to a public test bucket and wait for Macie to prove that the perimeter works.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -14,
            reasoning:
              "A security test should use synthetic data and a private test location. Discovery does not make public exposure safe, and automated discovery may sample rather than immediately inspect that object.",
          },
          {
            id: "c",
            text: "Check that the Macie console shows Enabled in the delegated administrator account and stop there.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "Enabled status does not prove member enrollment, regional discovery, KMS access, finding delivery, or enforcement of the S3 access paths.",
          },
        ],
      },
    ],
    takeaways: [
      "Macie organization coverage requires a delegated administrator and associated member accounts in each required region. Enabling Macie only in the management account does not inspect member buckets.",
      "Automated sensitive data discovery samples eligible S3 objects and builds bucket profiles over time. Use targeted classification jobs when the audit needs a defined bucket, prefix, schedule, or deterministic test.",
      "An S3 access-point policy and the underlying bucket authorization are evaluated together with identity policies and guardrails. An explicit Deny in any applicable policy wins.",
      "A VPC endpoint policy is an additional filter only for requests that traverse that endpoint; it never grants access by itself and cannot constrain an internet-origin access-point request.",
      "Use VPC-only access points, scoped endpoint policies, and an aws:PrincipalOrgID perimeter. Exempt legitimate AWS service principals carefully so the perimeter does not break required service delivery.",
    ],
  },
  {
    id: "AUD-3140",
    title: "Vulnerability findings never trigger patch or drift correction",
    severity: "HIGH",
    domainId: "governance",
    services: ["Amazon Inspector", "Amazon ECR", "AWS Lambda", "Systems Manager", "AWS Config", "EC2"],
    summary:
      "Amazon Inspector scans EC2 only in one workload account, ECR uses basic scan-on-push, and Lambda scanning is disabled. Administrators still use SSH through a bastion, Patch Manager has no organization policy, and AWS Config reports unrestricted port 22 without an SSM Automation remediation.",
    initialMeter: 31,
    tabs: [
      {
        id: "iac",
        label: "Terraform / CloudFormation",
        content: `resource "aws_inspector2_enabler" "workload_ec2_only" {
  account_ids    = ["444455556666"]
  resource_types = ["EC2"]
}

resource "aws_ecr_registry_scanning_configuration" "basic" {
  scan_type = "BASIC"
  rule {
    scan_frequency = "SCAN_ON_PUSH"
    repository_filter {
      filter      = "*"
      filter_type = "WILDCARD"
    }
  }
}

resource "aws_security_group_rule" "bastion_ssh" {
  type              = "ingress"
  from_port         = 22
  to_port           = 22
  protocol          = "tcp"
  cidr_blocks       = ["0.0.0.0/0"]
  security_group_id = "sg-0bast10n"
}

resource "aws_config_config_rule" "restricted_ssh" {
  name = "restricted-ssh"
  source {
    owner             = "AWS"
    source_identifier = "INCOMING_SSH_DISABLED"
  }
}

# No aws_config_remediation_configuration targets an SSM Automation document.
# No organization Inspector delegated admin or auto-enable configuration.
# No Systems Manager patch policy; users SSH through the bastion for maintenance.
`,
      },
      {
        id: "json",
        label: "IAM / SCP / KMS JSON",
        content: `{
  "organization": {
    "managementAccount": "111122223333",
    "securityToolingAccount": "555566667777",
    "workloadAccounts": ["444455556666", "666677778888"],
    "inspectorDelegatedAdministrator": null
  },
  "inspectorCoverage": {
    "444455556666": {"EC2": "ENABLED", "ECR": "DISABLED", "LAMBDA": "DISABLED", "LAMBDA_CODE": "DISABLED"},
    "666677778888": {"EC2": "DISABLED", "ECR": "DISABLED", "LAMBDA": "DISABLED", "LAMBDA_CODE": "DISABLED"}
  },
  "ecrRegistryScanning": {"type": "BASIC", "frequency": "SCAN_ON_PUSH"},
  "ec2Operations": {
    "bastion": "i-0bast10n",
    "internetIngress": "0.0.0.0/0 tcp/22",
    "sessionManagerLogging": "NOT CONFIGURED",
    "ssmManagedNodeCoverage": "43 percent",
    "patchPolicy": null
  },
  "config": {
    "rule": "INCOMING_SSH_DISABLED",
    "noncompliantResources": ["sg-0bast10n", "sg-0app2222"],
    "automaticRemediation": null
  }
}`,
      },
      {
        id: "topology",
        label: "Architecture Topology",
        content: `Organization
  management 111122223333
    Inspector organization administration: not configured
  security tooling 555566667777
    no delegated Inspector administrator or aggregated coverage
  workload 444455556666
    EC2: Inspector enabled; only 43% are Systems Manager managed nodes
    ECR: basic scan-on-push, not Inspector enhanced scanning
    Lambda: dependency and code scanning disabled
    administrators -> internet SSH :22 -> bastion -> instances
    Config restricted-ssh -> NON_COMPLIANT findings only
  workload 666677778888
    Inspector: disabled for EC2, ECR, and Lambda

Detection-to-remediation path
  Inspector finding -> no owner, SLA, patch policy, or deployment gate
  Config finding -> no RemediationConfiguration -> no SSM Automation execution
`,
      },
      {
        id: "findings",
        label: "Compliance Findings",
        content: `{
  "findings": [
    {
      "id": "INSP-ORG-01",
      "severity": "HIGH",
      "detail": "Inspector has no delegated administrator or organization auto-enable settings. One account's EC2 activation gives no coverage to account 666677778888 or future accounts."
    },
    {
      "id": "INSP-COV-02",
      "severity": "HIGH",
      "detail": "ECR uses basic scanning rather than Inspector enhanced scanning, and Lambda standard and code scanning are disabled. EC2 coverage also contains unmanaged nodes."
    },
    {
      "id": "PATCH-03",
      "severity": "HIGH",
      "detail": "Inspector identifies vulnerabilities but does not install patches. No Patch Manager policy, maintenance schedule, owner, or severity-based remediation SLA exists."
    },
    {
      "id": "SSM-ACCESS-04",
      "severity": "HIGH",
      "detail": "Internet-exposed SSH and a bastion remain the administrative path. Session Manager access, centralized session logging, and private Systems Manager connectivity are absent."
    },
    {
      "id": "CONFIG-REM-05",
      "severity": "HIGH",
      "detail": "AWS Config detects unrestricted SSH but no automatic RemediationConfiguration invokes an SSM Automation runbook, so known drift persists."
    }
  ]
}`,
      },
    ],
    stages: [
      {
        name: "Audit Current Config",
        prompt: "Which assessment accurately distinguishes coverage, detection, patching, and access control?",
        choices: [
          {
            id: "a",
            text: "Inspector coverage is account- and resource-type incomplete: only EC2 is enabled in one account, basic ECR scanning is not Inspector enhanced scanning, and Lambda is absent. Inspector findings do not patch resources. SSH remains exposed, and Config detects that drift without invoking any remediation.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 19,
            reasoning:
              "Enabled services and remediated risk are different states. Inspector must cover each resource type and eligible resource; Patch Manager or deployment workflows perform remediation. Config needs a RemediationConfiguration and executable SSM document to change a noncompliant resource.",
          },
          {
            id: "b",
            text: "Inspector EC2 activation automatically patches instances, upgrades ECR images, scans every Lambda function, and closes Config findings.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -12,
            reasoning:
              "Inspector is a vulnerability-management service, not a universal patch engine. Resource types are activated separately, container images must be rebuilt or rescanned, Lambda code must be redeployed, and Config remediation is separately configured.",
          },
          {
            id: "c",
            text: "The open SSH rule is the main issue; the basic ECR and missing Lambda coverage can be treated as equivalent to Inspector findings.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 5,
            reasoning:
              "SSH is serious, but basic ECR scanning has different coverage and finding behavior, and disabled Lambda scanning produces no Lambda Inspector findings. The audit must report all control-plane gaps.",
          },
        ],
      },
      {
        name: "Diagnose Security Gap",
        prompt: "Why do critical vulnerabilities and unrestricted SSH remain after dashboards show findings?",
        choices: [
          {
            id: "a",
            text: "The design stops at detection. There is no organization owner or coverage baseline, no severity-based ticket or deployment gate, no Patch Manager policy for EC2, and no image or function rebuild workflow. Config likewise has no SSM Automation target. Administrators depend on SSH because many instances are not managed by Systems Manager and Session Manager prerequisites and logging are absent.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "A finding does not change a package, image, function, or security group. Each resource type needs an operational remediation path. Session Manager also requires managed-node identity, agent connectivity, and user authorization before port 22 and bastions can be retired.",
          },
          {
            id: "b",
            text: "Findings remain because Inspector needs inbound TCP/22 from its regional scanner fleet to install updates.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -10,
            reasoning:
              "Inspector does not SSH into instances or install patches. Systems Manager agents initiate outbound service connections, and Session Manager does not require inbound administrative ports.",
          },
          {
            id: "c",
            text: "Adding an SNS notification for Config noncompliance is equivalent to automatic remediation.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 4,
            reasoning:
              "Notification improves visibility but still depends on a person to alter the security group. Automatic remediation requires a Config remediation configuration that calls an authorized SSM Automation document with resource parameters.",
          },
        ],
      },
      {
        name: "Select Architectural Fix",
        prompt: "Which organization design closes the detection-to-remediation loop without keeping SSH bastions?",
        choices: [
          {
            id: "a",
            text: "Designate the security-tooling account as Amazon Inspector delegated administrator and auto-enable EC2, ECR, Lambda standard, and Lambda code scanning where required for existing and new member accounts. Configure ECR enhanced scanning with Inspector and continuous scanning for release repositories. Establish finding owners and SLAs; use Systems Manager Patch Manager policies and maintenance controls for EC2, and rebuild and redeploy fixed ECR images and Lambda packages. Make instances managed nodes with least-privilege instance profiles and private ssm and ssmmessages connectivity, enable KMS-encrypted Session Manager logs, then remove inbound SSH and retire bastions. Attach automatic Config remediation for INCOMING_SSH_DISABLED to an idempotent, least-privilege SSM Automation document that rechecks and removes only unauthorized public port-22 rules.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 26,
            reasoning:
              "Organization activation creates consistent visibility, while coverage checks reveal ineligible resources. Patch Manager changes EC2 state; immutable image and function pipelines fix ECR and Lambda artifacts. Session Manager removes inbound access. Config plus Automation corrects drift, with a recheck and narrow role limiting unintended security-group changes.",
          },
          {
            id: "b",
            text: "Give Inspector an AdministratorAccess role in every account so it can SSH through the bastion and patch all vulnerable resources automatically.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -14,
            reasoning:
              "Inspector neither needs an administrator role nor patches through SSH. This adds broad privilege, preserves internet access, and still lacks correct remediation for images and Lambda deployments.",
          },
          {
            id: "c",
            text: "Enable all Inspector resource types but leave patching, Session Manager, and Config remediation as manual quarterly tasks.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 9,
            reasoning:
              "Coverage and finding quality improve, but critical exposure can remain for a quarter and SSH drift persists. The requested governance loop includes timely, tested remediation rather than detection alone.",
          },
        ],
      },
      {
        name: "Verify & Prevent Regression",
        prompt: "Which test plan proves coverage and safe automated correction?",
        choices: [
          {
            id: "a",
            text: "From the delegated administrator, verify Inspector coverage status for EC2 instances, ECR repositories, and both Lambda scan types in each member account. In a sandbox, publish an image and function with a known nonproduction outdated dependency, confirm findings route to an owner, deploy fixed artifacts, and observe closure after rescanning. Patch a canary EC2 fleet through the policy, start a logged Session Manager session while port 22 and the bastion path are absent, then create a sandbox security group with public SSH and confirm Config invokes the Automation runbook, removes only that rule, records output, and returns the resource to COMPLIANT.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: 18,
            reasoning:
              "Coverage status catches activation without eligible resources. Safe synthetic vulnerable artifacts exercise each remediation workflow. The Session Manager and sandbox drift tests prove administrators still have controlled access and that Config remediation is narrow, observable, and idempotent.",
          },
          {
            id: "b",
            text: "Open SSH temporarily on a production fleet, disable Config recording, and wait for Inspector to remove the rule and install patches.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: -15,
            reasoning:
              "This creates exposure, removes the detector, and asks Inspector to perform actions it does not perform. Regression testing belongs in a sandbox with Config and Automation enabled.",
          },
          {
            id: "c",
            text: "Confirm that Inspector says Enabled in the tooling account and that one manual Session Manager connection succeeds.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: 5,
            reasoning:
              "Enabled status does not prove member or resource coverage, remediation of findings, ECR and Lambda rescans, removal of SSH, session logging, or automatic Config correction.",
          },
        ],
      },
    ],
    takeaways: [
      "Amazon Inspector delegated administration and organization auto-enable provide centralized EC2, ECR, and Lambda coverage, but auditors must still check per-resource coverage status and unsupported or unmanaged resources.",
      "ECR enhanced scanning integrates with Inspector and supports continuous or scan-on-push rules. Basic ECR scanning is not equivalent to Inspector enhanced vulnerability management.",
      "Inspector detects vulnerabilities; it does not patch EC2, rebuild container images, or redeploy Lambda packages. Pair findings with Patch Manager and artifact deployment workflows plus explicit remediation SLAs.",
      "Systems Manager Session Manager replaces inbound SSH and bastions when managed-node IAM, agent connectivity, user permissions, and encrypted session logging are configured.",
      "AWS Config automatic remediation invokes an SSM Automation document through a RemediationConfiguration. Use a least-privilege role, bounded retries, resource parameters, and an idempotent state recheck before changing drifted infrastructure.",
    ],
  },
];
