import type { PolicyLab } from "../types/content";

export const policyLabs: PolicyLab[] = [
  {
    id: "POL-01",
    title: "SCP explicit deny beats AdministratorAccess",
    policyType: "Organizations SCP + IAM identity policy",
    domainId: "iam",
    brief:
      "The member role PlatformAdmin has AdministratorAccess. The SCP below is attached to the OU. No permissions boundary and no session policy are present.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyTrailTampering",
      "Effect": "Deny",
      "Action": [
        "cloudtrail:StopLogging",
        "cloudtrail:DeleteTrail",
        "organizations:LeaveOrganization"
      ],
      "Resource": "*"
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::444455556666:role/PlatformAdmin",
      action: "cloudtrail:StopLogging",
      resource: "arn:aws:cloudtrail:us-east-1:444455556666:trail/account-trail-prod",
      context: "Identity policy allows cloudtrail:*. The principal is in a member account. MFA is true. No other deny exists.",
    },
    mode: "outcome",
    correctOutcome: "explicit-deny",
    decisiveLayer: "Organizations SCP",
    layerRationale:
      "The SCP contains the only matching Deny. AdministratorAccess allows the call, so without this SCP the request would succeed.",
    steps: [
      "The SCP statement matches the action and the resource, and Effect is Deny. That is an explicit deny.",
      "AdministratorAccess is an identity allow. An explicit deny in an SCP overrides an identity allow in a member account.",
      "SCPs do not grant the rest of AdministratorAccess. They only filter. This request never reaches an allow decision.",
      "The same SCP would not constrain a principal in the management account. This caller is in 444455556666, so the SCP applies.",
    ],
  },
  {
    id: "POL-02",
    title: "Permissions boundary blocks iam:CreateUser",
    policyType: "Permissions boundary",
    domainId: "iam",
    brief:
      "This document is the permissions boundary on user dev-pipeline. The user's identity policy allows iam:* and s3:*. There is no resource-based policy on this request.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "BuildArtifactsOnly",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::build-artifacts-111122223333",
        "arn:aws:s3:::build-artifacts-111122223333/*"
      ]
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::111122223333:user/dev-pipeline",
      action: "iam:CreateUser",
      resource: "arn:aws:iam::111122223333:user/backdoor",
      context: "Identity policy allows iam:CreateUser. No SCP deny. No session policy. The boundary is attached to the user.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "Permissions Boundary",
    layerRationale:
      "The identity policy already allows iam:CreateUser. The boundary has no matching allow, so the intersection is what removes the permission.",
    steps: [
      "A permissions boundary does not grant. It sets the maximum for identity-based policies.",
      "The identity policy allows iam:CreateUser. The boundary has no allow for that action.",
      "Effective identity permissions are the intersection. The intersection does not include iam:CreateUser.",
      "There is no Effect Deny statement, so this is an implicit deny, not an explicit deny.",
      "An unrelated S3 allow in the boundary does not spill into IAM.",
    ],
  },
  {
    id: "POL-03",
    title: "Key policy never delegates to the app role",
    policyType: "KMS key policy",
    domainId: "data-protection",
    brief:
      "This is the entire key policy. Role app-decrypt in the same account has an identity policy allowing kms:Decrypt and kms:GenerateDataKey. There is no grant.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AuditDescribeOnly",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:role/SecurityAudit" },
      "Action": "kms:DescribeKey",
      "Resource": "*"
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::111122223333:role/app-decrypt",
      action: "kms:Decrypt",
      resource: "arn:aws:kms:us-east-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab",
      context: "Same account. Identity policy allows kms:Decrypt. The key policy has no root statement and no statement for app-decrypt.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "KMS Key Policy",
    layerRationale:
      "The key policy neither names app-decrypt nor delegates to arn:aws:iam::111122223333:root, so the role's identity allow has no effect on this key.",
    steps: [
      "KMS starts at the key policy. This policy allows only SecurityAudit to call DescribeKey.",
      "There is no statement that enables IAM policies in the account, and no statement for app-decrypt.",
      "The identity allow cannot authorize a KMS key that the key policy does not permit.",
      "No Effect Deny statement matches, so the decision is implicit deny.",
      "The fix is a key-policy allow or a grant for the app role. Broadening the IAM policy further does nothing.",
    ],
  },
  {
    id: "POL-04",
    title: "Bucket denies requests that are not TLS",
    policyType: "S3 bucket policy",
    domainId: "data-protection",
    brief:
      "The caller has an identity policy allowing s3:GetObject on this bucket. Block Public Access is on. The request is HTTP.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::payments-111122223333",
        "arn:aws:s3:::payments-111122223333/*"
      ],
      "Condition": {
        "Bool": { "aws:SecureTransport": "false" }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::111122223333:role/payments-reader",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::payments-111122223333/settlements/april.csv",
      context: "aws:SecureTransport is false. The call is ordinary HTTP. Identity policy allows s3:GetObject. No SCP deny.",
    },
    mode: "outcome",
    correctOutcome: "explicit-deny",
    decisiveLayer: "Resource-Based Policy",
    layerRationale:
      "The bucket policy holds the matching Deny. The identity policy allows the read, so the same request over HTTPS would succeed.",
    steps: [
      "The statement matches principal, action, and resource.",
      "The Bool condition aws:SecureTransport = false matches this HTTP request.",
      "Effect is Deny, so the decision is an explicit deny.",
      "The identity allow and Block Public Access do not override an explicit deny.",
      "The same role over HTTPS would not match this statement. It would then need a separate allow from identity or bucket policy.",
    ],
  },
  {
    id: "POL-05",
    title: "VPC endpoint policy blocks PutObject",
    policyType: "S3 gateway endpoint policy",
    domainId: "infrastructure",
    brief:
      "Instances reach S3 through gateway endpoint vpce-0abc. The role's identity policy allows s3:GetObject and s3:PutObject. The endpoint policy is below.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadArchiveOnly",
      "Effect": "Allow",
      "Principal": "*",
      "Action": ["s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::logs-archive-111122223333",
        "arn:aws:s3:::logs-archive-111122223333/*"
      ]
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::111122223333:role/app-reader",
      action: "s3:PutObject",
      resource: "arn:aws:s3:::logs-archive-111122223333/uploads/note.txt",
      context: "Traffic uses vpce-0abc because the route table has the S3 prefix list. A NAT gateway also exists. Identity policy allows s3:PutObject.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "VPC Endpoint Policy",
    layerRationale:
      "The identity policy allows PutObject. The endpoint policy is the only layer on this path without a matching allow.",
    steps: [
      "A gateway endpoint policy is an additional filter. It does not grant IAM permissions, and IAM cannot outrank it.",
      "The only allow is GetObject and ListBucket. PutObject is not allowed.",
      "No Effect Deny statement matches, so the endpoint decision is an implicit deny.",
      "S3 prefix-list traffic does not fall back to the NAT gateway when the endpoint denies the call.",
      "The identity allow never becomes the final decision.",
    ],
  },
  {
    id: "POL-06",
    title: "Session policy cuts an admin role down",
    policyType: "STS session policy",
    domainId: "iam",
    brief:
      "The assumed role has AdministratorAccess. The caller passed the session policy below. There is no SCP deny and no permissions boundary.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DescribeOnly",
      "Effect": "Allow",
      "Action": ["ec2:Describe*"],
      "Resource": "*"
    }
  ]
}`,
    request: {
      principal: "arn:aws:sts::111122223333:assumed-role/platform-admin/job-42",
      action: "ec2:TerminateInstances",
      resource: "arn:aws:ec2:us-east-1:111122223333:instance/i-0ab9988776655",
      context: "The role identity policy allows ec2:TerminateInstances. This session was created with the session policy above.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "STS Session Policy",
    layerRationale:
      "The role allows TerminateInstances. The session policy lists only ec2:Describe*, so this session loses the action.",
    steps: [
      "A session policy is an intersection with the role's identity permissions. It never adds access.",
      "AdministratorAccess would allow TerminateInstances. The session policy allows only ec2:Describe*.",
      "TerminateInstances is not in the session policy, and nothing explicitly denies it.",
      "The decision is an implicit deny for this session only. A different session without this policy could still terminate instances.",
    ],
  },
  {
    id: "POL-07",
    title: "Every applicable policy allows GetObject",
    policyType: "IAM identity policy",
    domainId: "iam",
    brief:
      "This is the identity policy. The OU SCP is the AWS managed FullAWSAccess policy and has no deny. There is no boundary and no session policy. The bucket policy does not deny this role. The request uses HTTPS.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadSettlements",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": "arn:aws:s3:::payments-111122223333/settlements/*"
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::111122223333:role/payments-reader",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::payments-111122223333/settlements/april.csv",
      context: "Same account. aws:SecureTransport is true. No endpoint policy. No explicit deny in any policy.",
    },
    mode: "outcome",
    correctOutcome: "explicit-allow",
    decisiveLayer: "IAM Identity Policy",
    layerRationale:
      "The identity policy supplies the allow. FullAWSAccess in the SCP only leaves room for it, and the bucket policy does not deny it.",
    steps: [
      "No explicit deny matches in an SCP, identity policy, bucket policy, boundary, or session policy.",
      "The SCP allows the action because FullAWSAccess is attached and nothing in it denies S3.",
      "The identity policy explicitly allows s3:GetObject on this key prefix. In the same account that allow is sufficient when the bucket policy does not deny.",
      "There is no boundary or session policy to intersect.",
      "The decision is an explicit allow. An allow in one statement is still called an explicit allow.",
    ],
  },
  {
    id: "POL-08",
    title: "The TLS deny uses the wrong operator",
    policyType: "S3 bucket policy with a broken condition",
    domainId: "data-protection",
    brief:
      "The author wanted to deny any S3 request that is not TLS. The policy was accepted by the API. Click the line that uses the wrong operator for this condition key.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::payments-111122223333",
        "arn:aws:s3:::payments-111122223333/*"
      ],
      "Condition": {
        "StringEquals": {
          "aws:SecureTransport": "false"
        }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::111122223333:role/payments-reader",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::payments-111122223333/settlements/april.csv",
      context: "HTTP request. aws:SecureTransport is the boolean false. The identity policy allows GetObject. The author expected a deny.",
    },
    mode: "line",
    correctLineIncludes: "StringEquals",
    decisiveLayer: "Resource-Based Policy",
    layerPrompt: "Which policy layer contains the faulty condition in the intended TLS deny?",
    layerRationale:
      "The faulty condition is in the bucket policy. Its Deny was meant to stop the call, but it does not use the operator AWS documents for this key. You cannot rely on it, and the identity policy already allows the read.",
    steps: [
      "aws:SecureTransport is a Boolean condition key. AWS documents Bool as the operator for Boolean keys, not StringEquals.",
      "StringEquals is a string operator. AWS does not document a result for it on this Boolean key, so do not assume the Deny matches. IAM Access Analyzer policy validation has a type-mismatch warning for operators that do not fit the key.",
      "The policy is syntactically valid, which is why IAM or S3 accepted it. A valid policy can still be the wrong control.",
      "If the Deny does not match, the request depends on the identity allow, and GetObject succeeds over HTTP. That is the opposite of the author's intent.",
      "Replace StringEquals with Bool and keep the value false. Add a separate Allow for the readers you actually want.",
    ],
  },
  {
    id: "POL-09",
    title: "Cross-account S3 requires an allow on both sides",
    policyType: "IAM identity policy + S3 bucket policy",
    domainId: "iam",
    brief:
      "An AnalyticsReader role in account 111122223333 reads a report from a bucket owned by account 777788889999. The JSON contains the caller's identity policy and the destination bucket policy.",
    policy: `{
  "callerIdentityPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "ReadPublishedPartnerReports",
        "Effect": "Allow",
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::partner-reports-777788889999/published/*"
      }
    ]
  },
  "destinationBucketPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "AllowExternalAnalyticsReader",
        "Effect": "Allow",
        "Principal": {
          "AWS": "arn:aws:iam::111122223333:role/AnalyticsReader"
        },
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::partner-reports-777788889999/published/*"
      }
    ]
  }
}`,
    request: {
      principal: "arn:aws:sts::111122223333:assumed-role/AnalyticsReader/report-2025-04",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::partner-reports-777788889999/published/april.csv",
      context: "The caller is in account 111122223333 and the bucket is in account 777788889999. S3 Object Ownership is Bucket owner enforced, so 777788889999 owns published/april.csv. Both displayed allows apply. No SCP, permissions boundary, session policy, endpoint policy, or explicit deny limits the request.",
    },
    mode: "outcome",
    correctOutcome: "explicit-allow",
    decisiveLayer: "Resource-Based Policy",
    layerPrompt: "Both sides must allow. Which layer supplies the extra grant that a same-account request would not have needed?",
    layerRationale:
      "Both sides are required. The identity allow covers only the caller's account. The bucket policy in 777788889999 is the additional grant that lets another account in; a same-account read would not have needed it.",
    steps: [
      "This is cross-account access because the role and bucket belong to different accounts. AWS therefore evaluates the trusted caller account and the trusting resource account separately.",
      "In account 111122223333, the identity statement matches s3:GetObject and the exact published object prefix. The caller-side evaluation returns Allow.",
      "In account 777788889999, the bucket statement names the AnalyticsReader role and matches the action and object. The resource-side evaluation also returns Allow.",
      "No applicable policy contains an explicit deny, and no SCP, boundary, session policy, or endpoint policy removes either allow.",
      "Both cross-account evaluations return Allow, so the final decision is an explicit allow. Either allow by itself would be insufficient for this cross-account request.",
      "For contrast, in the bucket's own account and without an applicable ceiling or explicit deny, a matching bucket-policy grant can supply the allow even when an identity policy does not. Cross-account access requires both sides.",
    ],
  },
  {
    id: "POL-10",
    title: "Region guardrail overrides AdministratorAccess",
    policyType: "Organizations SCP + IAM identity policy",
    domainId: "governance",
    brief:
      "The member account has AdministratorAccess on its deployment role. This SCP is attached to the account's OU and denies EC2 launches outside two approved Regions.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyEC2LaunchesOutsideApprovedRegions",
      "Effect": "Deny",
      "Action": "ec2:RunInstances",
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:RequestedRegion": ["us-east-1", "us-west-2"]
        }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::222233334444:role/InfrastructureAdmin",
      action: "ec2:RunInstances",
      resource: "arn:aws:ec2:eu-central-1:222233334444:instance/*",
      context: "The request targets eu-central-1 in an Organizations member account. AdministratorAccess allows ec2:RunInstances. No other deny is present.",
    },
    mode: "outcome",
    correctOutcome: "explicit-deny",
    decisiveLayer: "Organizations SCP",
    layerRationale:
      "The Region condition in the SCP matches eu-central-1 and produces the only Deny. AdministratorAccess would otherwise allow the launch.",
    steps: [
      "The SCP applies because account 222233334444 is a member account under the OU to which the SCP is attached.",
      "The action is ec2:RunInstances, so it matches the SCP action. Resource * covers every resource considered during the launch authorization.",
      "aws:RequestedRegion is eu-central-1. That value is not us-east-1 or us-west-2, so StringNotEquals evaluates to true.",
      "The matching statement has Effect Deny, which creates an explicit deny before the AdministratorAccess allow can produce access.",
      "An SCP is a permissions ceiling, not a grant. AdministratorAccess cannot override this ceiling, so the final result is explicit deny.",
      "A launch in either listed Region would not match this deny, but it would still need an IAM allow and every other applicable policy to permit it.",
    ],
  },
  {
    id: "POL-11",
    title: "Deployment boundary omits code updates",
    policyType: "Permissions boundary",
    domainId: "iam",
    brief:
      "The ReleaseEngineer role's identity policy allows Lambda code deployments. The displayed policy is its permissions boundary, which permits inspection and invocation but not code changes.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OperateLambdaWithoutDeployment",
      "Effect": "Allow",
      "Action": [
        "lambda:GetFunction",
        "lambda:InvokeFunction",
        "lambda:ListVersionsByFunction"
      ],
      "Resource": "arn:aws:lambda:us-east-1:333344445555:function:invoice-api"
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::333344445555:role/ReleaseEngineer",
      action: "lambda:UpdateFunctionCode",
      resource: "arn:aws:lambda:us-east-1:333344445555:function:invoice-api",
      context: "The role identity policy allows lambda:UpdateFunctionCode on invoice-api. The displayed boundary is attached to the role. No SCP, session policy, resource policy, or explicit deny applies.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "Permissions Boundary",
    layerRationale:
      "The identity policy allows UpdateFunctionCode. The boundary omits it, so the action falls outside the role's effective permissions.",
    steps: [
      "The role's identity policy supplies an allow for lambda:UpdateFunctionCode on the requested function.",
      "A permissions boundary does not grant permissions. It sets the maximum permissions that an identity-based policy can make effective.",
      "The boundary allows GetFunction, InvokeFunction, and ListVersionsByFunction, but it has no allow for UpdateFunctionCode.",
      "The intersection of the identity policy and boundary therefore omits the requested action.",
      "No statement explicitly denies the action, so the failed intersection produces an implicit deny rather than an explicit deny.",
    ],
  },
  {
    id: "POL-12",
    title: "KMS key policy strands the key administrator",
    policyType: "KMS key policy",
    domainId: "data-protection",
    brief:
      "This is the entire key policy. KeyAdmin has an IAM identity policy allowing kms:*, but the key policy neither names KeyAdmin nor enables account IAM policies through the account-root principal.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowInvoiceApplicationCryptography",
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::333344445555:role/InvoiceCrypto"
      },
      "Action": [
        "kms:Encrypt",
        "kms:Decrypt",
        "kms:GenerateDataKey*"
      ],
      "Resource": "*"
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::333344445555:role/KeyAdmin",
      action: "kms:ScheduleKeyDeletion",
      resource: "arn:aws:kms:us-east-1:333344445555:key/7f1c2d3e-4455-4677-8899-aabbccddeeff",
      context: "KeyAdmin's identity policy allows kms:* on this key. There is no KMS grant. The displayed document is the complete key policy and contains no explicit deny.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "KMS Key Policy",
    layerRationale:
      "The key policy has no allow for KeyAdmin and no arn:aws:iam::333344445555:root statement, so the identity-based kms:* allow is ineffective.",
    steps: [
      "KMS evaluates authorization for this key using its key policy, along with any enabled IAM permissions and grants.",
      "The only key-policy principal is InvoiceCrypto, and that statement covers cryptographic actions rather than ScheduleKeyDeletion.",
      "The policy has no allow for KeyAdmin and no statement for arn:aws:iam::333344445555:root that enables the account to delegate key access through IAM policies.",
      "Because IAM delegation is not enabled for the key, KeyAdmin's identity-based kms:* allow is ineffective for this request.",
      "There is no grant or other key-policy allow to supply the missing authorization.",
      "Nothing explicitly denies ScheduleKeyDeletion, so the absence of an effective allow produces an implicit deny.",
    ],
  },
  {
    id: "POL-13",
    title: "Inline session policy removes DeleteTable",
    policyType: "STS inline session policy",
    domainId: "iam",
    brief:
      "The DataOperations role allows dynamodb:* on the orders table. When assuming the role, the caller supplied this inline session policy, which allows every action except dynamodb:DeleteTable.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SessionAllowsEverythingExceptTableDeletion",
      "Effect": "Allow",
      "NotAction": "dynamodb:DeleteTable",
      "Resource": "*"
    }
  ]
}`,
    request: {
      principal: "arn:aws:sts::444455556666:assumed-role/DataOperations/change-1842",
      action: "dynamodb:DeleteTable",
      resource: "arn:aws:dynamodb:us-east-1:444455556666:table/orders-prod",
      context: "The role identity policy allows dynamodb:* on orders-prod. This session was created with the displayed inline session policy. No permissions boundary, SCP deny, or resource-policy allow applies.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "STS Session Policy",
    layerRationale:
      "The role allows DeleteTable. The session policy's Allow with NotAction skips that one action, so the session ceiling removes it.",
    steps: [
      "The role's identity policy allows dynamodb:DeleteTable on orders-prod, and no explicit deny matches the request.",
      "An inline session policy is a ceiling. Effective session permissions are the intersection of the role permissions and the session policy; the session policy does not grant access by itself.",
      "The session statement uses Allow with NotAction. It matches actions other than dynamodb:DeleteTable, so it does not allow this request.",
      "The identity allow falls outside the session-policy ceiling and is removed from this session's effective permissions.",
      "Because the session policy omits the action rather than explicitly denying it, the final result is an implicit deny.",
      "A different action can survive this session-policy check only if the role's own policies also allow that action.",
    ],
  },
  {
    id: "POL-14",
    title: "S3 endpoint rejects a resource outside the organization",
    policyType: "S3 gateway endpoint policy",
    domainId: "infrastructure",
    brief:
      "The S3 gateway endpoint permits S3 generally, then explicitly denies requests to resources not owned by organization o-a1b2c3d4e5. The requested bucket belongs to a different organization.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowS3ThroughThisEndpoint",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": "*"
    },
    {
      "Sid": "DenyS3ResourcesOutsideOurOrganization",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:ResourceOrgID": "o-a1b2c3d4e5"
        }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::555566667777:role/ResearchReader",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::external-research-999900001111/datasets/model.csv",
      context: "The request traverses the S3 gateway endpoint. The identity policy and the external bucket policy otherwise allow the read. The bucket owner is a member of o-z9y8x7w6v5, so aws:ResourceOrgID is available with that exact value.",
    },
    mode: "outcome",
    correctOutcome: "explicit-deny",
    decisiveLayer: "VPC Endpoint Policy",
    layerRationale:
      "The endpoint policy holds the matching Deny. The identity policy and the external bucket policy both allow the read.",
    steps: [
      "The endpoint policy participates because the route sends this S3 request through the gateway endpoint.",
      "The broad Allow statement matches, but policy evaluation must still inspect every applicable statement for an explicit deny.",
      "The resource-owning account belongs to o-z9y8x7w6v5, so aws:ResourceOrgID is present and does not equal o-a1b2c3d4e5. StringNotEquals evaluates to true.",
      "The second statement matches the principal, action, resource, and condition. Its Effect Deny creates an explicit deny that overrides the endpoint allow, identity allow, and bucket allow.",
      "For a bucket owned by an account in o-a1b2c3d4e5, the key would equal the policy value, the deny condition would be false, and the endpoint's broad allow would survive. IAM and S3 authorization would still be required.",
      "aws:ResourceOrgID is a sensitive key, so the organization ID is compared exactly without a wildcard. It is available only when the resource owner belongs to an organization; this scenario supplies that context explicitly.",
    ],
  },
  {
    id: "POL-15",
    title: "NotPrincipal deny catches a boundary-bearing role",
    policyType: "S3 bucket policy + permissions boundary",
    domainId: "iam",
    brief:
      "ArchiveReader is listed as the exception to a NotPrincipal deny. The role has a permissions boundary, which triggers the documented NotPrincipal-with-Deny trap even though the boundary allows this read.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowArchiveReader",
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::222233334444:role/ArchiveReader"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::regulated-archive-222233334444/reports/*"
    },
    {
      "Sid": "DenyEveryoneExceptArchiveReader",
      "Effect": "Deny",
      "NotPrincipal": {
        "AWS": [
          "arn:aws:iam::222233334444:root",
          "arn:aws:iam::222233334444:role/ArchiveReader"
        ]
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::regulated-archive-222233334444/reports/*"
    }
  ]
}`,
    request: {
      principal: "arn:aws:sts::222233334444:assumed-role/ArchiveReader/nightly-42",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::regulated-archive-222233334444/reports/quarterly.pdf",
      context: "ArchiveReader has a permissions boundary. Both its identity policy and boundary allow this GetObject request. No SCP or session-policy deny applies.",
    },
    mode: "outcome",
    correctOutcome: "explicit-deny",
    decisiveLayer: "Resource-Based Policy",
    layerRationale:
      "The Deny is the NotPrincipal statement in the bucket policy. The boundary allows the read; its presence only triggers the NotPrincipal behavior, so it is not the layer that denies.",
    steps: [
      "The ordinary identity-policy, boundary, and bucket-policy allows all cover s3:GetObject on the requested report.",
      "The bucket also contains an Effect Deny statement with NotPrincipal. AWS warns not to use this pattern for IAM users or roles that have permissions boundaries.",
      "For an IAM principal with a permissions boundary, a resource-policy NotPrincipal Deny applies regardless of whether the principal ARN appears in the NotPrincipal exception.",
      "The ArchiveReader role has a boundary, so the second statement produces an explicit deny. That deny overrides every matching allow.",
      "AWS recommends Principal '*' with an ArnNotEquals condition on aws:PrincipalArn instead. For a role session, aws:PrincipalArn contains the IAM role ARN rather than the assumed-role session ARN.",
      "Using ArnNotEquals would exclude the approved role by its stable role ARN without invoking the permissions-boundary behavior of NotPrincipal.",
    ],
  },
  {
    id: "POL-16",
    title: "ViaService permits S3 but not direct KMS decryption",
    policyType: "KMS key policy",
    domainId: "data-protection",
    brief:
      "This complete key policy lets ObjectReader decrypt only when Amazon S3 in us-east-1 calls KMS on the role's behalf. The role now invokes the KMS Decrypt API directly from the CLI.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowDecryptionOnlyThroughS3",
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::666677778888:role/ObjectReader"
      },
      "Action": ["kms:Decrypt", "kms:GenerateDataKey"],
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "kms:ViaService": "s3.us-east-1.amazonaws.com"
        }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:sts::666677778888:assumed-role/ObjectReader/debug-17",
      action: "kms:Decrypt",
      resource: "arn:aws:kms:us-east-1:666677778888:key/a1b2c3d4-e5f6-4789-9012-abcdefabcdef",
      context: "This is a direct aws kms decrypt CLI request, not a forward access session through S3, so kms:ViaService is absent. The role identity policy allows kms:Decrypt. There is no other key-policy statement, grant, or explicit deny.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "KMS Key Policy",
    layerRationale:
      "The key policy's only Allow requires kms:ViaService, which a direct call does not carry. With no other key-policy allow or grant, the identity allow cannot authorize the key.",
    steps: [
      "The identity policy allows kms:Decrypt, but KMS must also find effective authorization for this key in its complete key policy or a grant.",
      "The key-policy principal and action match ObjectReader and kms:Decrypt, so evaluation proceeds to the condition.",
      "A direct KMS CLI call is not made through an integrated service using a forward access session. kms:ViaService is absent, so StringEquals does not match s3.us-east-1.amazonaws.com.",
      "The conditional Allow statement therefore does not apply, and no other key-policy statement or grant authorizes the direct call.",
      "There is no matching Effect Deny statement. The missing allow makes the direct Decrypt request an implicit deny.",
      "If S3 in us-east-1 called KMS on this role's behalf, kms:ViaService would be s3.us-east-1.amazonaws.com and this condition could match. The role would still need the relevant S3 and KMS permissions.",
    ],
  },
  {
    id: "POL-17",
    title: "HTTPS upload fails the KMS encryption-header guard",
    policyType: "S3 bucket policy",
    domainId: "data-protection",
    brief:
      "The bucket independently rejects insecure transport and PutObject requests that do not select the required aws:kms server-side encryption. This upload uses HTTPS but requests AES256.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::claims-777788889999",
        "arn:aws:s3:::claims-777788889999/*"
      ],
      "Condition": {
        "Bool": {
          "aws:SecureTransport": "false"
        }
      }
    },
    {
      "Sid": "DenyUploadsWithoutKmsEncryption",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::claims-777788889999/*",
      "Condition": {
        "StringNotEquals": {
          "s3:x-amz-server-side-encryption": "aws:kms"
        }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:iam::777788889999:role/ClaimsUploader",
      action: "s3:PutObject",
      resource: "arn:aws:s3:::claims-777788889999/incoming/claim-1842.json",
      context: "aws:SecureTransport is true because the request uses HTTPS. The x-amz-server-side-encryption header is AES256, not aws:kms. The identity policy allows PutObject and no other deny applies.",
    },
    mode: "outcome",
    correctOutcome: "explicit-deny",
    decisiveLayer: "Resource-Based Policy",
    layerRationale:
      "The bucket policy's encryption statement is the matching Deny. The identity policy allows PutObject.",
    steps: [
      "The transport statement matches the principal, action, and object resource, but its Bool condition tests for aws:SecureTransport false.",
      "This request has aws:SecureTransport true, so DenyInsecureTransport does not apply. HTTPS satisfies that control independently of object encryption.",
      "The encryption statement matches s3:PutObject and the target object. Its StringNotEquals condition compares the AES256 header with the required aws:kms value.",
      "AES256 is not aws:kms, so the encryption condition is true and that statement produces an explicit deny.",
      "The identity-policy allow cannot override the matching bucket-policy deny. The final result is explicit deny.",
      "Independently, an HTTP upload would match DenyInsecureTransport even if it supplied the aws:kms header. An HTTPS upload with the aws:kms header would escape both denies but would still need an allow.",
    ],
  },
  {
    id: "POL-18",
    title: "Wrong ExternalId breaks the role trust allow",
    policyType: "IAM role trust policy",
    domainId: "iam",
    brief:
      "A vendor role may assume CustomerAudit only when it supplies the customer-specific external ID in this trust policy. The caller has sts:AssumeRole permission but sends a different value.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "TrustVendorWithCustomerExternalId",
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::111122223333:role/VendorAutomation"
      },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": {
          "sts:ExternalId": "customer-8888-prod"
        }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:sts::111122223333:assumed-role/VendorAutomation/run-314",
      action: "sts:AssumeRole",
      resource: "arn:aws:iam::888899990000:role/CustomerAudit",
      context: "The caller identity policy allows sts:AssumeRole on CustomerAudit. It supplies sts:ExternalId customer-8888-dev, while the trust policy requires customer-8888-prod. No explicit deny applies.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "IAM Trust Policy",
    layerRationale:
      "The caller's identity policy allows sts:AssumeRole. The target role's trust policy is the layer whose ExternalId condition fails.",
    steps: [
      "This cross-account role assumption needs permission from the caller's identity policy and an applicable Allow in the target role's trust policy.",
      "The caller-side identity policy allows sts:AssumeRole on CustomerAudit, so the trusted-account side passes.",
      "The trust statement recognizes the VendorAutomation role and the sts:AssumeRole action, but its condition must also match.",
      "The supplied external ID is customer-8888-dev, which does not equal customer-8888-prod. The conditional trust Allow therefore does not apply.",
      "Without a trust-policy allow, STS cannot issue the role session even though the caller has an identity allow.",
      "The policy contains no Effect Deny statement, so the failed trust condition results in an implicit deny.",
    ],
  },
  {
    id: "POL-19",
    title: "SNS source guard rejects the wrong topic",
    policyType: "SQS queue resource policy",
    domainId: "infrastructure",
    brief:
      "An SQS queue accepts messages from the SNS service only for one production topic and its owning account. SNS attempts delivery from a different topic in the same source account.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowProductionFindingsTopic",
      "Effect": "Allow",
      "Principal": {
        "Service": "sns.amazonaws.com"
      },
      "Action": "sqs:SendMessage",
      "Resource": "arn:aws:sqs:us-east-1:777788889999:security-findings-queue",
      "Condition": {
        "StringEquals": {
          "aws:SourceAccount": "444455556666"
        },
        "ArnEquals": {
          "aws:SourceArn": "arn:aws:sns:us-east-1:444455556666:security-findings-prod"
        }
      }
    }
  ]
}`,
    request: {
      principal: "sns.amazonaws.com",
      action: "sqs:SendMessage",
      resource: "arn:aws:sqs:us-east-1:777788889999:security-findings-queue",
      context: "SNS is delivering from arn:aws:sns:us-east-1:444455556666:security-findings-dev. aws:SourceAccount is 444455556666 and aws:SourceArn is the dev topic ARN. No other queue-policy allow or explicit deny exists.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "Resource-Based Policy",
    layerRationale:
      "The SNS service principal depends on the queue policy for access, and that policy's only Allow fails on aws:SourceArn.",
    steps: [
      "The request comes from the SNS service principal and targets the listed queue with sqs:SendMessage, so those parts of the statement match.",
      "For this service-to-service request, aws:SourceAccount is 444455556666. It matches the StringEquals condition.",
      "aws:SourceArn is the security-findings-dev topic ARN. It does not equal the permitted security-findings-prod ARN.",
      "Condition operators in the same condition block are combined with logical AND. One matching source guard cannot compensate for the mismatched SourceArn.",
      "The only Allow statement does not apply, so the SNS service principal has no resource-policy permission to send this message.",
      "There is no Effect Deny statement in the queue policy. The missing allow therefore produces an implicit deny, not an explicit deny.",
    ],
  },
  {
    id: "POL-20",
    title: "ABAC project tags do not match",
    policyType: "ABAC IAM identity policy",
    domainId: "iam",
    brief:
      "The operator policy permits EC2 lifecycle actions only when the principal's Project tag equals the instance's Project tag. The session and instance belong to different projects.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ManageInstancesForMatchingProject",
      "Effect": "Allow",
      "Action": ["ec2:StartInstances", "ec2:StopInstances"],
      "Resource": "arn:aws:ec2:us-east-1:111122223333:instance/*",
      "Condition": {
        "StringEquals": {
          "aws:ResourceTag/Project": "\${aws:PrincipalTag/Project}"
        }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:sts::111122223333:assumed-role/ProjectOperator/alex",
      action: "ec2:StartInstances",
      resource: "arn:aws:ec2:us-east-1:111122223333:instance/i-0123456789abcdef0",
      context: "The role session has aws:PrincipalTag/Project = Atlas. The instance has aws:ResourceTag/Project = Orion. StartInstances supports resource-tag authorization. No other allow or explicit deny applies.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "IAM Identity Policy",
    layerRationale:
      "The only candidate allow is in the identity policy, and its tag condition is false. No other layer limits the request.",
    steps: [
      "The statement's action and instance ARN pattern match the StartInstances request.",
      "During evaluation, the policy variable \${aws:PrincipalTag/Project} resolves to the caller's case-sensitive tag value, Atlas.",
      "The requested instance's aws:ResourceTag/Project value is Orion. Orion does not equal Atlas, so StringEquals evaluates to false.",
      "Because the condition is false, the Allow statement does not apply to this instance.",
      "No other statement allows StartInstances and no statement explicitly denies it. The final result is an implicit deny.",
      "A permissions boundary, SCP, or session policy could further limit a matching ABAC allow, but none of those ceilings can create an allow when these tags differ.",
    ],
  },
  {
    id: "POL-21",
    title: "Bucket policy names the calling session",
    policyType: "S3 bucket policy + permissions boundary",
    domainId: "iam",
    brief:
      "A CaseWorker session reads evidence from a bucket in the same account. The JSON contains the bucket policy and the role's permissions boundary. Compare the bucket policy's Principal with the request principal.",
    policy: `{
  "bucketPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "AllowIncidentSession",
        "Effect": "Allow",
        "Principal": {
          "AWS": "arn:aws:sts::111122223333:assumed-role/CaseWorker/ir-2041"
        },
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::case-files-111122223333/evidence/*"
      }
    ]
  },
  "permissionsBoundary": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "LogsOnly",
        "Effect": "Allow",
        "Action": [
          "logs:GetLogEvents",
          "logs:FilterLogEvents"
        ],
        "Resource": "*"
      }
    ]
  }
}`,
    request: {
      principal: "arn:aws:sts::111122223333:assumed-role/CaseWorker/ir-2041",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::case-files-111122223333/evidence/disk-01.img",
      context: "Same account. The role's identity policy has no S3 permissions. The displayed boundary is attached to the role. No session policy was passed. The SCP is FullAWSAccess, and no policy contains an explicit deny.",
    },
    mode: "outcome",
    correctOutcome: "explicit-allow",
    decisiveLayer: "Direct Role-Session ARN Grant",
    layerRationale:
      "The bucket policy names the calling session's ARN. In the same account, that grant goes straight to the session and is not limited by an implicit deny in the identity policy or the boundary.",
    steps: [
      "No applicable policy contains an explicit deny, and the FullAWSAccess SCP leaves s3:GetObject available.",
      "The bucket policy's Principal is the assumed-role session ARN, which is exactly the principal making this request.",
      "Within one account, a resource-based policy that names a role session ARN grants permissions directly to that session.",
      "The identity policy and the boundary both omit s3:GetObject. Those are implicit denies, and they do not limit a grant made directly to the session.",
      "The final decision is an explicit allow. An explicit deny in the boundary, or in any other applicable policy, would still have blocked the request.",
      "The grant applies only to the session named ir-2041. A CaseWorker session with another name would not match this Principal.",
    ],
  },
  {
    id: "POL-22",
    title: "Bucket policy names the role instead of the session",
    policyType: "S3 bucket policy + permissions boundary",
    domainId: "iam",
    brief:
      "A CaseWorker session reads evidence from a bucket in the same account. The JSON contains the bucket policy and the role's permissions boundary. This bucket policy uses the IAM role ARN as its Principal.",
    policy: `{
  "bucketPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "AllowCaseWorkerRole",
        "Effect": "Allow",
        "Principal": {
          "AWS": "arn:aws:iam::111122223333:role/CaseWorker"
        },
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::case-files-111122223333/evidence/*"
      }
    ]
  },
  "permissionsBoundary": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "LogsOnly",
        "Effect": "Allow",
        "Action": [
          "logs:GetLogEvents",
          "logs:FilterLogEvents"
        ],
        "Resource": "*"
      }
    ]
  }
}`,
    request: {
      principal: "arn:aws:sts::111122223333:assumed-role/CaseWorker/ir-2041",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::case-files-111122223333/evidence/disk-01.img",
      context: "Same account. The role's identity policy also allows s3:GetObject on this prefix. The displayed boundary is attached to the role. No session policy was passed. The SCP is FullAWSAccess, and no policy contains an explicit deny.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "Permissions Boundary",
    layerRationale:
      "The bucket policy names the role ARN, not the session ARN. A role ARN grant is still limited by an implicit deny in the boundary, and the boundary omits s3:GetObject.",
    steps: [
      "No applicable policy contains an explicit deny, so evaluation continues to the allows and ceilings.",
      "The bucket policy matches because the session was created from the CaseWorker role, and the identity policy also allows the read.",
      "The bucket policy names the role ARN rather than the session ARN. Within one account, a grant to a role ARN is still limited by an implicit deny in a permissions boundary or session policy.",
      "The boundary allows only two CloudWatch Logs actions. It has no allow for s3:GetObject.",
      "The boundary omits the action rather than denying it, so the final decision is an implicit deny.",
      "Adding s3:GetObject to the boundary would fix this while keeping the role-level grant. Naming one session ARN would also work, but it ties access to a single session name.",
    ],
  },
  {
    id: "POL-23",
    title: "OAC clears the bucket policy but not the KMS key",
    policyType: "S3 bucket policy + KMS key policy",
    domainId: "data-protection",
    brief:
      "A CloudFront distribution in account 111122223333 uses origin access control to read a private bucket in account 222233334444. Objects use SSE-KMS with a customer managed key in the bucket account. The JSON contains the complete bucket policy and the complete key policy.",
    policy: `{
  "bucketPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "AllowDistributionRead",
        "Effect": "Allow",
        "Principal": {
          "Service": "cloudfront.amazonaws.com"
        },
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::media-origin-222233334444/*",
        "Condition": {
          "StringEquals": {
            "AWS:SourceArn": "arn:aws:cloudfront::111122223333:distribution/E1EXAMPLE23OAC"
          }
        }
      }
    ]
  },
  "keyPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "EnableIamPoliciesInKeyAccount",
        "Effect": "Allow",
        "Principal": {
          "AWS": "arn:aws:iam::222233334444:root"
        },
        "Action": "kms:*",
        "Resource": "*"
      }
    ]
  }
}`,
    request: {
      principal: "cloudfront.amazonaws.com",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::media-origin-222233334444/video/intro.mp4",
      context: "CloudFront signs the origin request with OAC. AWS:SourceArn is arn:aws:cloudfront::111122223333:distribution/E1EXAMPLE23OAC. The object is encrypted with SSE-KMS under the displayed key, so the read also needs kms:Decrypt. There is no KMS grant and no explicit deny.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "KMS Key Policy",
    layerRationale:
      "The bucket policy already allows this exact distribution. The key policy has no statement for cloudfront.amazonaws.com, and its account-root statement cannot delegate to a service principal, so the required kms:Decrypt is not authorized.",
    steps: [
      "The bucket policy matches the CloudFront service principal, s3:GetObject, the object ARN, and the distribution's SourceArn. The S3 side of the request passes, even though the distribution is in another account.",
      "Reading an SSE-KMS object also needs kms:Decrypt on the key that protects it. A bucket policy cannot grant that permission.",
      "The key policy's only principal is arn:aws:iam::222233334444:root. That statement lets the key account use IAM policies to delegate access to its IAM principals. CloudFront calls as an AWS service principal and has no IAM policy in that account.",
      "No key-policy statement or grant authorizes CloudFront, and no statement denies it. The decryption fails as an implicit deny, and the object read fails with it.",
      "The fix is a key-policy Allow for cloudfront.amazonaws.com with kms:Decrypt, conditioned on AWS:SourceArn equal to this distribution's ARN. Add kms:GenerateDataKey* only if the distribution also uploads objects.",
      "The account ID in SourceArn is the distribution owner, 111122223333, not the bucket or key owner. The same read of an SSE-S3 object would have succeeded with the bucket policy alone.",
    ],
  },
  {
    id: "POL-24",
    title: "Grant constraint rejects one extra context pair",
    policyType: "KMS key policy + KMS grant",
    domainId: "data-protection",
    brief:
      "ClaimsWorker decrypts claim files through a KMS grant. The JSON contains the complete key policy and the only grant on the key. Compare the grant constraint with the encryption context that the worker sends.",
    policy: `{
  "keyPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "KeyAdministration",
        "Effect": "Allow",
        "Principal": {
          "AWS": "arn:aws:iam::111122223333:role/KeyAdmin"
        },
        "Action": [
          "kms:DescribeKey",
          "kms:PutKeyPolicy",
          "kms:CreateGrant",
          "kms:ListGrants",
          "kms:RevokeGrant"
        ],
        "Resource": "*"
      }
    ]
  },
  "grant": {
    "Name": "claims-batch-decrypt",
    "GranteePrincipal": "arn:aws:iam::111122223333:role/ClaimsWorker",
    "RetiringPrincipal": "arn:aws:iam::111122223333:role/GrantCloser",
    "Operations": ["Decrypt"],
    "Constraints": {
      "EncryptionContextEquals": {
        "Department": "Claims"
      }
    }
  }
}`,
    request: {
      principal: "arn:aws:sts::111122223333:assumed-role/ClaimsWorker/batch-0412",
      action: "kms:Decrypt",
      resource: "arn:aws:kms:us-east-1:111122223333:key/0f1e2d3c-4b5a-4697-8877-665544332211",
      context: "The request sends the encryption context Department=Claims, CaseId=1842, which is exactly the context used when the data was encrypted. The grant was created yesterday and is fully propagated. ClaimsWorker's identity policy allows kms:Decrypt on this key. No explicit deny exists.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "KMS Key Policy",
    layerPrompt:
      "Which policy layer decided this request? Treat a KMS grant as part of the key's own authorization, not as an identity or session policy.",
    layerRationale:
      "Authorization on the key itself is missing. The grant's EncryptionContextEquals constraint does not match, and the key policy neither names ClaimsWorker nor delegates to the account, so the identity-policy allow has no effect on this key.",
    steps: [
      "The key policy names only KeyAdmin and has no account-root statement. ClaimsWorker's identity-policy allow is therefore ineffective, and the grant is the only possible source of permission.",
      "The grant matches the caller's role, the key, and the Decrypt operation, so the result depends on its constraint.",
      "EncryptionContextEquals requires the request context to be exactly the listed pairs. The extra CaseId=1842 pair makes the match fail, although Department=Claims is present.",
      "The context does match the ciphertext, so decryption would work cryptographically. Authorization is a separate check, and it fails first.",
      "A grant can only allow. A constraint that does not match contributes no allow and is not an explicit deny, so the result is an implicit deny.",
      "A new grant with EncryptionContextSubset for Department=Claims would accept this request, because Subset permits additional pairs. Dropping CaseId from the request would not help: the context would no longer match the ciphertext.",
      "GrantCloser is the retiring principal. That lets it retire the grant, but it does not let it decrypt or change the constraint.",
    ],
  },
  {
    id: "POL-25",
    title: "Directory attribute replaces the SAML cost center",
    policyType: "Organizations SCP + IAM Identity Center ABAC",
    domainId: "iam",
    brief:
      "This SCP is attached to the workload OU alongside FullAWSAccess. Users sign in through IAM Identity Center with an external IdP, and CostCenter reaches AWS as a session tag. Work out which CostCenter value the session really carries.",
    policy: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenySecretsOutsideCostCenter",
      "Effect": "Deny",
      "Action": "secretsmanager:GetSecretValue",
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:ResourceTag/CostCenter": "\${aws:PrincipalTag/CostCenter}"
        }
      }
    }
  ]
}`,
    request: {
      principal: "arn:aws:sts::222233334444:assumed-role/AWSReservedSSO_SecretsOperator_0123456789abcdef/analyst-07",
      action: "secretsmanager:GetSecretValue",
      resource: "arn:aws:secretsmanager:us-east-1:222233334444:secret:billing/api-Ab12Cd",
      context: "The secret is tagged CostCenter=CC-200. The IdP's SAML assertion sends AccessControl:CostCenter=CC-200. Attributes for access control in IAM Identity Center also maps CostCenter, and the user's Identity Center directory value is still CC-100. The permission set allows secretsmanager:GetSecretValue on all secrets. The account is a member account.",
    },
    mode: "outcome",
    correctOutcome: "explicit-deny",
    decisiveLayer: "Organizations SCP",
    layerRationale:
      "The permission set allows the call. The session's CostCenter tag is CC-100, so the SCP's StringNotEquals condition is true and its Deny applies.",
    steps: [
      "IAM Identity Center passes access control attributes into the account as session tags, and policies read them through aws:PrincipalTag.",
      "CostCenter arrives from two sources. When the same attribute is mapped on the Attributes for access control page, the Identity Center directory value takes precedence and replaces the value in the SAML assertion.",
      "aws:PrincipalTag/CostCenter is therefore CC-100, not the CC-200 that the IdP sent. The secret's aws:ResourceTag/CostCenter is CC-200.",
      "StringNotEquals compares CC-200 with CC-100 and is true, so the SCP statement matches. This is an explicit deny, and the permission-set allow cannot override it.",
      "An identity-policy Allow with StringEquals on the same tags would have produced an implicit deny. Here the mismatch triggers a Deny statement instead.",
      "Fix the attribute source: correct the directory value, for example through SCIM, or remove the duplicate mapping so that the SAML value is used. The user then needs a new session to receive the new tag.",
      "An untagged secret would also be denied. A negated operator such as StringNotEquals evaluates to true when the tested key is absent from the request.",
    ],
  },
  {
    id: "POL-26",
    title: "Bucket policy crosses accounts but the key policy does not",
    policyType: "S3 bucket policy + KMS key policy",
    domainId: "data-protection",
    brief:
      "AnalyticsReader in account 222233334444 reads an SSE-KMS object from a bucket in account 111122223333. The customer managed key is also in 111122223333. The JSON contains the complete bucket policy and the complete key policy.",
    policy: `{
  "bucketPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "AllowPartnerRoleRead",
        "Effect": "Allow",
        "Principal": {
          "AWS": "arn:aws:iam::222233334444:role/AnalyticsReader"
        },
        "Action": "s3:GetObject",
        "Resource": "arn:aws:s3:::shared-reports-111122223333/*"
      }
    ]
  },
  "keyPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "EnableIamUserPermissions",
        "Effect": "Allow",
        "Principal": {
          "AWS": "arn:aws:iam::111122223333:root"
        },
        "Action": "kms:*",
        "Resource": "*"
      }
    ]
  }
}`,
    request: {
      principal: "arn:aws:sts::222233334444:assumed-role/AnalyticsReader/daily-load",
      action: "s3:GetObject",
      resource: "arn:aws:s3:::shared-reports-111122223333/2026/summary.parquet",
      context: "AnalyticsReader's identity policy allows s3:GetObject on the bucket and kms:Decrypt on the full key ARN in 111122223333. The object is encrypted under the displayed key. The key has no grants and is not shared through AWS RAM. No boundary, session policy, SCP, or RCP restricts the request, and no explicit deny exists.",
    },
    mode: "outcome",
    correctOutcome: "implicit-deny",
    decisiveLayer: "KMS Key Policy",
    layerRationale:
      "S3 access is allowed on both sides and the caller's identity policy allows kms:Decrypt. The key policy delegates only to its own account, 111122223333, so nothing on the key side authorizes a principal from 222233334444.",
    steps: [
      "For S3, cross-account access needs an allow on both sides. The identity policy and the bucket policy both allow s3:GetObject, so that part passes.",
      "The object uses SSE-KMS, so the caller also needs kms:Decrypt on the key. Cross-account KMS access likewise needs an allow in the caller's IAM policy and authorization on the key.",
      "The key policy contains a root statement, but it names the key owner's account. It enables IAM policies in 111122223333 and does nothing for IAM policies in 222233334444.",
      "No key-policy statement names AnalyticsReader or its account, and no grant exists. The identity-policy allow for kms:Decrypt cannot authorize another account's key by itself.",
      "No Deny statement matches, so the final decision is an implicit deny. The caller sees Access Denied on GetObject even though every S3 permission is correct.",
      "Fix it in the key account: allow kms:Decrypt to the AnalyticsReader role ARN, or to arn:aws:iam::222233334444:root if that account should delegate access itself. A grant to the role is an option for temporary access.",
      "This repair needs a customer managed key. The policy of the AWS managed key aws/s3 cannot be edited, so objects encrypted with it cannot be shared across accounts.",
    ],
  },
];
