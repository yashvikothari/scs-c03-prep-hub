import type { Scenario } from "../types/content";

export const incidents: Scenario[] = [
  {
    id: "INC-4172",
    title: "Privilege escalation through iam:PassRole and Lambda",
    severity: "CRITICAL",
    domainId: "iam",
    services: ["IAM", "Lambda", "CloudTrail", "STS"],
    summary:
      "User dev-pipeline in account 111122223333 passed an AdministratorAccess role to a new Lambda function, invoked it once from 203.0.113.44, then deleted the function.",
    initialMeter: 86,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "Records": [
    {
      "eventTime": "2026-04-11T02:14:11Z",
      "eventSource": "lambda.amazonaws.com",
      "eventName": "CreateFunction20150331",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "203.0.113.44",
      "userAgent": "aws-cli/2.17.0",
      "userIdentity": {
        "type": "IAMUser",
        "arn": "arn:aws:iam::111122223333:user/dev-pipeline",
        "accountId": "111122223333",
        "userName": "dev-pipeline",
        "sessionContext": { "attributes": { "mfaAuthenticated": "false" } }
      },
      "requestParameters": {
        "functionName": "tmp-maintenance",
        "role": "arn:aws:iam::111122223333:role/lambda-admin-exec",
        "runtime": "python3.12",
        "timeout": 60
      },
      "responseElements": { "functionArn": "arn:aws:lambda:us-east-1:111122223333:function:tmp-maintenance" }
    },
    {
      "eventTime": "2026-04-11T02:16:40Z",
      "eventSource": "lambda.amazonaws.com",
      "eventName": "Invoke",
      "sourceIPAddress": "203.0.113.44",
      "userIdentity": { "type": "IAMUser", "userName": "dev-pipeline" },
      "requestParameters": { "functionName": "tmp-maintenance", "invocationType": "RequestResponse" }
    },
    {
      "eventTime": "2026-04-11T02:17:02Z",
      "eventSource": "lambda.amazonaws.com",
      "eventName": "DeleteFunction20150331",
      "sourceIPAddress": "203.0.113.44",
      "userIdentity": { "type": "IAMUser", "userName": "dev-pipeline" },
      "requestParameters": { "functionName": "tmp-maintenance" }
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "identityPolicy": {
    "attachedTo": "arn:aws:iam::111122223333:user/dev-pipeline",
    "document": {
      "Version": "2012-10-17",
      "Statement": [
        {
          "Sid": "PipelineBuild",
          "Effect": "Allow",
          "Action": ["lambda:*", "iam:PassRole", "iam:CreateRole", "iam:AttachRolePolicy"],
          "Resource": "*"
        }
      ]
    }
  },
  "passedRole": {
    "arn": "arn:aws:iam::111122223333:role/lambda-admin-exec",
    "managedPolicies": ["arn:aws:iam::aws:policy/AdministratorAccess"],
    "trust": {
      "Version": "2012-10-17",
      "Statement": [
        {
          "Effect": "Allow",
          "Principal": { "Service": "lambda.amazonaws.com" },
          "Action": "sts:AssumeRole"
        }
      ]
    }
  },
  "accessKey": {
    "user": "dev-pipeline",
    "accessKeyId": "AKIAIOSFODNN7EXAMPLE",
    "status": "Active",
    "lastUsed": "2026-04-11T02:17:02Z",
    "lastUsedService": "lambda"
  }
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "accountId": "111122223333",
  "region": "us-east-1",
  "lambda": {
    "functionName": "tmp-maintenance",
    "state": "Deleted",
    "logGroup": "/aws/lambda/tmp-maintenance",
    "logGroupExists": false,
    "layers": [],
    "environment": "removed with the function"
  },
  "guardDuty": {
    "detector": "enabled",
    "relatedFindings": [],
    "note": "No high-severity IAM finding. PassRole to an already trusted service can look like normal automation."
  },
  "otherRegions": ["us-east-1", "us-west-2", "eu-west-1"],
  "note": "ListFunctions was not checked outside us-east-1. CloudTrail shows no other function created or updated with this role in us-east-1 during the window, but the execution role's own API calls are a separate lookup."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `02:11:02Z  Console login for dev-pipeline from 203.0.113.44. MFA authenticated = false.
02:14:11Z  lambda:CreateFunction tmp-maintenance with role lambda-admin-exec. Timeout 60 seconds. No VPC. iam:PassRole is checked here but has no CloudTrail event of its own.
02:16:40Z  lambda:Invoke, RequestResponse. Caller is still dev-pipeline, so the function code ran as lambda-admin-exec.
02:17:02Z  lambda:DeleteFunction. CloudWatch log group is already gone.
02:19:18Z  No StopLogging event. Organization trail in the log-archive account still has the management events.
Gap        API calls made by role/lambda-admin-exec during the invoke are not in this filtered view. That session is the blast radius.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt:
          "The ticket says a pipeline user created a temporary function. What is the right validation of this evidence?",
        choices: [
          {
            id: "a",
            text: "Treat it as privilege escalation. dev-pipeline is not an admin, but iam:PassRole on * plus lambda:CreateFunction let it run code as lambda-admin-exec, which has AdministratorAccess. Correlate the source IP, missing MFA, and the create-invoke-delete sequence. Keep the organization trail intact.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -18,
            reasoning:
              "iam:PassRole is the escalation primitive. The trust policy only says Lambda may assume the role; it does not limit which principal may pass it. GuardDuty often stays quiet when the APIs are allowed. Detection is the CloudTrail sequence, not a malware signature.",
          },
          {
            id: "b",
            text: "Disable the organization trail immediately so the caller at 203.0.113.44 cannot see whether defenders are investigating.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 12,
            reasoning:
              "Stopping CloudTrail destroys the evidence plane and matches the attacker behavior this exam expects you to recognize. The caller already finished the invoke. Defenders need the trail, ideally in a separate log-archive account.",
          },
          {
            id: "c",
            text: "Close it as a pipeline deploy. CreateFunction and DeleteFunction are normal, and GuardDuty has no finding.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "The function lifecycle can be normal. Passing an AdministratorAccess role, invoking it, and deleting the log group is not. Absence of a GuardDuty finding is not validation.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "The function is gone. Where do you measure what the admin role actually did?",
        choices: [
          {
            id: "a",
            text: "In the organization trail, filter userIdentity.sessionContext.sessionIssuer.arn (and the access key of the assumed role) for role/lambda-admin-exec between 02:14Z and 02:18Z. Repeat ListFunctions, ListRoles, and CreateUser across regions. Capture the current identity policies before you edit them.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -18,
            reasoning:
              "The invoke ran as the execution role, not as dev-pipeline. Those events are a different principal. Multi-region persistence and new access keys are the usual follow-on actions, and you want a copy of the policies before containment changes them.",
          },
          {
            id: "b",
            text: "Open the Lambda console in us-east-1. The function list is empty, so the blast radius is empty.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 10,
            reasoning:
              "DeleteFunction removes the console object. It does not undo IAM changes, data access, or functions created in another region by the admin role during the 60-second invoke.",
          },
          {
            id: "c",
            text: "Check only the dev-pipeline user events. Ignore the execution role because the invoke was requested by dev-pipeline.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "The caller identity explains who started the function. Data-plane and control-plane actions inside the function are authorized as lambda-admin-exec and will not all appear under the IAM user.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "Choose the containment set that revokes the path without deleting evidence.",
        choices: [
          {
            id: "a",
            text: "Deactivate the dev-pipeline access key, attach an identity deny for iam:PassRole, lambda:CreateFunction, and iam:AttachRolePolicy, and detach AdministratorAccess from lambda-admin-exec. Deny sessions issued before now. Snapshot the role and user policies first. Do not delete the trail.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -20,
            reasoning:
              "Deactivating the key kills the long-lived credential. A deny on the user blocks remaining console sessions. Removing AdministratorAccess from the passed role stops any function that already holds it. Policy changes apply to existing temporary credentials. Evidence stays in the org trail.",
          },
          {
            id: "b",
            text: "Delete the IAM user, delete lambda-admin-exec, and delete the CloudTrail log objects so the pipeline stops failing.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 14,
            reasoning:
              "Deleting the principal and the role removes forensic context and can break unrelated workloads that still use the role. Deleting log objects is itself an anti-forensic control. Containment is deny and credential revocation, then a measured cleanup.",
          },
          {
            id: "c",
            text: "Rotate the access key but leave iam:PassRole on Resource * so tonight's pipeline still deploys.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "A new key in the same identity policy recreates the escalation. The pipeline can keep deploying if PassRole is limited to the known role ARN and iam:PassedToService.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "The key is dead and the admin policy is off the execution role. What closes the incident?",
        choices: [
          {
            id: "a",
            text: "Replace the user policy so iam:PassRole is only the deployment role ARN, conditioned on iam:PassedToService = lambda.amazonaws.com. Give lambda-admin-exec a least-privilege policy. Add an EventBridge rule on Lambda create and update-configuration events whose requestParameters.role is an admin role. Confirm no new users, keys, or functions appeared in the role's CloudTrail. Require MFA for the human owner of the pipeline user.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "Recovery is the constraint, not a bigger role. iam:PassedToService stops the same role being passed to EC2 or Glue later. A CloudTrail-driven EventBridge rule is the detective control GuardDuty did not give you. It has to match the Lambda event, because PassRole is a permission and is never logged as an event. MFA would not have stopped an already-stolen access key, but it removes the console path seen here.",
          },
          {
            id: "b",
            text: "Attach AdministratorAccess back to lambda-admin-exec so any failed deploys recover, and remove the deny so developers are not blocked.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 16,
            reasoning:
              "That restores the exact escalation the incident used. A broken deploy is fixed by scoping PassRole, not by returning admin to the service role.",
          },
          {
            id: "c",
            text: "Turn on MFA for dev-pipeline and leave the identity policy unchanged.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "MFA helps console sign-in. The access key path does not present MFA, and iam:PassRole on * remains exploitable by anyone who holds the key.",
          },
        ],
      },
    ],
    takeaways: [
      "iam:PassRole plus a service that assumes the role is privilege escalation when the passed role is stronger than the caller.",
      "Constrain PassRole with the role ARN and iam:PassedToService. The role trust policy is not a substitute.",
      "Allowed API sequences often produce no GuardDuty finding. Alert on the CloudTrail event that carries the passed role, such as CreateFunction. PassRole itself is not logged.",
      "Investigate the assumed execution role, not only the IAM user that called Invoke. Deactivate keys and deny the identity; do not delete the trail.",
    ],
  },
  {
    id: "INC-4288",
    title: "S3 exfiltration with CloudTrail logging disabled",
    severity: "HIGH",
    domainId: "logging-monitoring",
    services: ["S3", "CloudTrail", "GuardDuty", "IAM"],
    summary:
      "Role data-sync in 111122223333 called cloudtrail:StopLogging, then GetObject burst against confidential-exports from 198.51.100.23. Some log objects were deleted. Object Lock was off.",
    initialMeter: 74,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "source": "Surviving copy from a second account trail that delivers to log-archive account 444455556666. account-trail-prod itself delivered nothing after StopLogging.",
  "Records": [
    {
      "eventTime": "2026-04-12T18:02:11Z",
      "eventSource": "cloudtrail.amazonaws.com",
      "eventName": "StopLogging",
      "sourceIPAddress": "198.51.100.23",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/data-sync/session-9f",
        "accountId": "111122223333"
      },
      "requestParameters": { "name": "account-trail-prod" }
    },
    {
      "eventTime": "2026-04-12T18:04:44Z",
      "eventSource": "s3.amazonaws.com",
      "eventName": "GetObject",
      "eventCategory": "Data",
      "sourceIPAddress": "198.51.100.23",
      "requestParameters": {
        "bucketName": "confidential-exports",
        "key": "payroll/2026-03.csv",
        "bytes": 84211390
      }
    },
    {
      "eventTime": "2026-04-12T18:11:05Z",
      "eventSource": "s3.amazonaws.com",
      "eventName": "DeleteObject",
      "sourceIPAddress": "198.51.100.23",
      "requestParameters": {
        "bucketName": "cloudtrail-logs-111122223333",
        "key": "AWSLogs/111122223333/CloudTrail/us-east-1/2026/04/12/file.json.gz"
      }
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "role": "arn:aws:iam::111122223333:role/data-sync",
  "identityPolicy": {
    "Effect": "Allow",
    "Action": ["s3:*", "cloudtrail:StopLogging", "cloudtrail:DeleteTrail", "cloudtrail:UpdateTrail"],
    "Resource": "*"
  },
  "bucketPolicy": {
    "bucket": "confidential-exports",
    "statements": [
      {
        "Effect": "Allow",
        "Principal": { "AWS": "arn:aws:iam::111122223333:role/data-sync" },
        "Action": ["s3:GetObject", "s3:ListBucket"],
        "Resource": ["arn:aws:s3:::confidential-exports", "arn:aws:s3:::confidential-exports/*"]
      }
    ],
    "blockPublicAccess": true,
    "missingConditions": ["aws:SourceVpce", "aws:PrincipalOrgID", "s3:TlsVersion"]
  },
  "logBucket": {
    "name": "cloudtrail-logs-111122223333",
    "objectLock": "Disabled",
    "versioning": "Suspended",
    "mfaDelete": "Disabled"
  }
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "guardDutyFindings": [
    {
      "type": "Stealth:IAMUser/CloudTrailLoggingDisabled",
      "severity": 2,
      "accountId": "111122223333",
      "resource": "account-trail-prod"
    },
    {
      "type": "Exfiltration:S3/MaliciousIPCaller",
      "severity": 8,
      "resource": "arn:aws:s3:::confidential-exports",
      "remoteIp": "198.51.100.23"
    }
  ],
  "trail": {
    "name": "account-trail-prod",
    "isOrganizationTrail": false,
    "isLogging": false,
    "s3BucketName": "cloudtrail-logs-111122223333",
    "logFileValidationEnabled": false,
    "kmsKeyId": null
  },
  "dataEvents": "Enabled for confidential-exports and the log bucket only. Management events cover StopLogging."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `17:58Z  data-sync assumed by a principal in 111122223333. Access key is temporary.
18:02Z  cloudtrail:StopLogging on the account-local trail. GuardDuty emits Stealth:IAMUser/CloudTrailLoggingDisabled.
18:04Z  Large GetObject calls from 198.51.100.23. account-trail-prod no longer delivers data events, so these come from the second trail.
18:11Z  DeleteObject on the log bucket. Versioning is suspended, so those objects are not recoverable from versions.
18:20Z  Still no new events from account-trail-prod, and no org trail exists yet. Event history keeps 90 days of management events but no S3 data events.
Macie     A weekly job classified payroll/*.csv last month. It is not a real-time block.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "Two GuardDuty findings arrived. What do you validate before you touch the bucket?",
        choices: [
          {
            id: "a",
            text: "Confirm StopLogging and the GetObject data events in the surviving CloudTrail records. Note the trail is account-local, validation is off, and the log bucket has no Object Lock. Preserve the remaining objects and the GuardDuty finding JSON before anyone writes to the log bucket.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "Stealth:IAMUser/CloudTrailLoggingDisabled plus an S3 exfil finding is a paired incident, not two tickets. The stealth finding is Low severity by default, so do not triage by severity alone. Preservation comes before you re-enable logging, because StartLogging does not restore deleted objects.",
          },
          {
            id: "b",
            text: "Ignore StopLogging. Macie did not alert in the last hour, so the objects were not sensitive.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 10,
            reasoning:
              "Macie classifies; it does not authorize or block GetObject in real time. A stale classification job is not a negative proof. The data-event GetObject on payroll/2026-03.csv is the proof.",
          },
          {
            id: "c",
            text: "Validate only the IP against a threat feed and skip CloudTrail because logging is already stopped.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "The IP matters for containment, but the identity, the trail name, and whether any immutable copy exists decide if you still have evidence.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "Logging stopped at 18:02Z. How do you bound the exfil?",
        choices: [
          {
            id: "a",
            text: "Use the data events that landed before StopLogging, S3 server access logs if the bucket has them, and the GuardDuty S3 finding's byte counts. Check other trails and regions. List the role's last 24 hours for UpdateTrail, PutEventSelectors, DeleteTrail, and PutBucketPolicy. Assume activity after 18:02Z may be missing from the account trail.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "StopLogging creates a dark window. Server access logs and any trail that still delivers (another region, an org trail) are the remaining sources. Also look for log tampering APIs, not only GetObject.",
          },
          {
            id: "b",
            text: "The blast radius is the single object in the sample event. No other bucket can be involved.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 12,
            reasoning:
              "The sample is one object. The identity policy allows s3:* on *, and the dark window hides later calls. One event is a lower bound.",
          },
          {
            id: "c",
            text: "Query only CloudWatch metrics for 4xx errors. If the bucket is healthy, the exfil failed.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -2,
            reasoning:
              "Successful GetObject is a 200 and looks like normal traffic on a request metric. Health of the bucket is not integrity of the data.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "What containment stops the copy and restores visibility?",
        choices: [
          {
            id: "a",
            text: "Attach an explicit deny on data-sync for s3:GetObject and cloudtrail:StopLogging. Revoke the role session. StartLogging on the account trail. Deny the log bucket to that role. Restrict confidential-exports with aws:SourceVpce or an org ID plus a TLS condition. Do not empty the log bucket.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -18,
            reasoning:
              "An identity deny applies to existing role credentials. StartLogging closes the dark window going forward. A bucket condition blocks the path even if the identity policy stays broad. Deleting logs to 'clean up' continues the incident.",
          },
          {
            id: "b",
            text: "Delete confidential-exports so there is nothing left to steal, and leave the trail stopped until the investigation ends.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 14,
            reasoning:
              "Deleting the data is not containment of a copy that already left. Leaving the trail stopped hides the next action. The exam wants preservation plus deny.",
          },
          {
            id: "c",
            text: "StartLogging only. Leave the data-sync policy as s3:* and cloudtrail:StopLogging.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "Visibility returns until the same role calls StopLogging again. The identity that performed the exfil is still authorized.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "Short-term denies are in place. What makes the next attempt fail closed?",
        choices: [
          {
            id: "a",
            text: "Move to an organization trail delivered to a log-archive bucket with Object Lock compliance retention, KMS encryption, and log file validation. SCP-deny cloudtrail:StopLogging, DeleteTrail, and UpdateTrail in member accounts. Remove cloudtrail:* from data-sync. Alarm the GuardDuty stealth finding and a CloudTrail metric filter on StopLogging. Verify new management events arrive after a test call.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -14,
            reasoning:
              "An account-local trail can be stopped by an identity in that account. An org trail plus a bucket the member cannot delete, an SCP the member cannot detach, and a metric filter is the recovery pattern.",
          },
          {
            id: "b",
            text: "Turn off data events permanently so GetObject no longer generates cost, and rely on Macie weekly scans.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 8,
            reasoning:
              "Without S3 data events you lose the API proof of exfil. Macie finds sensitive objects; it does not record who downloaded them.",
          },
          {
            id: "c",
            text: "Enable versioning on the log bucket and stop there.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "Versioning helps if someone deletes an object later, but a principal with s3:DeleteObjectVersion still wins. Object Lock compliance mode, a separate account, and an SCP are the actual control.",
          },
        ],
      },
    ],
    takeaways: [
      "Stealth:IAMUser/CloudTrailLoggingDisabled is an incident even when the follow-on GetObject looks like a job.",
      "Account trails are not an immutable evidence store. Use an organization trail, a log-archive account, Object Lock, and an SCP deny on StopLogging.",
      "Macie classifies objects. CloudTrail data events and S3 server access logs tell you who read them.",
      "After StopLogging, treat the timeline as incomplete and preserve whatever copies still exist before you change the bucket.",
    ],
  },
  {
    id: "INC-4410",
    title: "IMDSv1 SSRF credential theft and cross-account role chain",
    severity: "CRITICAL",
    domainId: "infrastructure",
    services: ["EC2", "STS", "IAM", "GuardDuty", "VPC"],
    summary:
      "A public web tier in 111122223333 still allows IMDSv1. GuardDuty reports instance credentials used outside AWS, then sts:AssumeRole into analytics-read in account 444455556666.",
    initialMeter: 88,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "Records": [
    {
      "eventTime": "2026-04-13T09:12:18Z",
      "eventSource": "sts.amazonaws.com",
      "eventName": "AssumeRole",
      "recipientAccountId": "444455556666",
      "sourceIPAddress": "203.0.113.77",
      "userIdentity": {
        "type": "AWSAccount",
        "accountId": "111122223333",
        "principalId": "AROAEXAMPLE:i-0ab9988776655"
      },
      "requestParameters": {
        "roleArn": "arn:aws:iam::444455556666:role/analytics-read",
        "roleSessionName": "i-0ab9988776655"
      }
    },
    {
      "eventTime": "2026-04-13T09:14:02Z",
      "eventSource": "s3.amazonaws.com",
      "eventName": "ListBuckets",
      "recipientAccountId": "444455556666",
      "sourceIPAddress": "203.0.113.77",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::444455556666:assumed-role/analytics-read/i-0ab9988776655"
      }
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "instanceRole": {
    "arn": "arn:aws:iam::111122223333:role/web-tier",
    "policies": ["s3:GetObject on arn:aws:s3:::static-111122223333/*", "sts:AssumeRole on arn:aws:iam::444455556666:role/analytics-read"]
  },
  "targetTrust": {
    "account": "444455556666",
    "role": "analytics-read",
    "policy": {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:role/web-tier" },
      "Action": "sts:AssumeRole"
    },
    "conditions": "none. No sts:ExternalId. No aws:SourceIp. No aws:EC2InstanceSourceVPC."
  }
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "instance": {
    "id": "i-0ab9988776655",
    "subnet": "public-a",
    "publicIp": "203.0.113.10",
    "iamInstanceProfile": "web-tier",
    "metadataOptions": { "httpTokens": "optional", "httpPutResponseHopLimit": 2, "httpEndpoint": "enabled" }
  },
  "securityGroup": {
    "ingress": [{ "port": 80, "cidr": "0.0.0.0/0" }, { "port": 443, "cidr": "0.0.0.0/0" }],
    "egress": [{ "protocol": "-1", "cidr": "0.0.0.0/0" }]
  },
  "app": "Image proxy fetches a user-supplied URL server-side. No allow list.",
  "guardDuty": {
    "type": "UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS",
    "instanceId": "i-0ab9988776655",
    "remoteIp": "203.0.113.77"
  },
  "waf": "Not associated with the ALB."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `09:07Z  ALB access log shows GET /fetch?url=http://169.254.169.254/latest/meta-data/iam/security-credentials/web-tier from 203.0.113.77.
09:07Z  IMDSv1 answers without a session token because httpTokens is optional. Hop limit 2 also lets a container or proxy reach IMDS.
09:12Z  Those credentials call sts:AssumeRole on analytics-read in 444455556666 from 203.0.113.77, which is not the instance.
09:14Z  The assumed role lists buckets in the analytics account.
09:20Z  Instance is still running and still serving traffic. Local logs and the memory of the app process still exist.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "GuardDuty says the instance role was used outside AWS. What confirms credential theft versus a false positive?",
        choices: [
          {
            id: "a",
            text: "Match the finding to the app's request for the IMDS path, httpTokens optional, and an AssumeRole from 203.0.113.77 that is not the instance IP or VPC endpoint. The role on the instance is allowed to call AssumeRole, so the call succeeds. This is theft of IMDSv1 credentials, not a new IAM user.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -18,
            reasoning:
              "UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS means the instance role's temporary credentials were used from outside the expected network. IMDSv1 plus an open URL fetch is a sufficient path. The cross-account AssumeRole shows the credentials work.",
          },
          {
            id: "b",
            text: "Mark it benign. The instance profile is supposed to call AWS APIs, and the finding name says IAMUser.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 10,
            reasoning:
              "The finding family is historical naming. The resource is the EC2 instance. Use from an IP that is not the instance is the signal. Benign instance calls originate from the instance, not from 203.0.113.77.",
          },
          {
            id: "c",
            text: "Only check whether port 22 is open. If SSH is closed, credentials cannot leave the host.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -2,
            reasoning:
              "SSRF over the application port steals IMDSv1 credentials without SSH. A closed admin port does not clear the finding.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "How far did the stolen web-tier credentials reach?",
        choices: [
          {
            id: "a",
            text: "In 111122223333, list every API made with the instance role credentials from IPs other than the instance. In 444455556666, follow the analytics-read session: S3, KMS decrypt, and further AssumeRole. Check both accounts' trails. Record the credential expiration time from the IMDS response pattern, but do not wait for it.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "The blast radius is the instance role plus every role it can assume. The second account will not appear in the first account's data events. Temporary credentials remain valid until expiry or until a policy deny takes effect.",
          },
          {
            id: "b",
            text: "The blast radius is the one EC2 instance. Cross-account calls are the other team's problem.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 12,
            reasoning:
              "The trust policy lets this role into 444455556666. Stopping at the instance leaves the analyst session live.",
          },
          {
            id: "c",
            text: "Look at VPC Flow Logs for traffic to 169.254.169.254 only.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "IMDS is link-local and often invisible to VPC Flow Logs. The proof is the application log plus CloudTrail from the foreign IP. Flow logs still help for later egress, but they are not the whole blast radius.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "Choose containment that invalidates the stolen credentials and keeps evidence.",
        choices: [
          {
            id: "a",
            text: "Put an explicit deny on web-tier for sts:AssumeRole and the data actions it should not take, and update the analytics-read trust to deny this role until the session is rebuilt with conditions. Isolate the instance with a forensic security group (no inbound, egress only to an IR endpoint). Set HttpTokens to required. Do not terminate the instance yet. Snapshot the volume.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -22,
            reasoning:
              "Policy denies take effect on existing temporary credentials. Isolation preserves disk. IMDSv2 (HttpTokens required) closes the SSRF path. Termination first destroys process state and looks like cleanup, not containment.",
          },
          {
            id: "b",
            text: "Terminate i-0ab9988776655 now so the metadata service is gone. Leave the trust policy as-is.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 12,
            reasoning:
              "The credentials were already copied. They keep working after the instance is gone until they expire or you deny them. Termination also drops local evidence.",
          },
          {
            id: "c",
            text: "Add a NACL deny for 203.0.113.77 to the subnet and wait for the credentials to expire.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "A NACL blocks that source if it talks to your subnet. It does not stop the attacker calling STS and S3 from the internet with the stolen keys, and it does not fix IMDSv1.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "The instance is isolated and the role is denied. What is the durable fix?",
        choices: [
          {
            id: "a",
            text: "Require IMDSv2 on the launch template and an SCP condition ec2:MetadataHttpTokens = required for RunInstances. Set the hop limit to 1 unless a sidecar truly needs more. Remove sts:AssumeRole from the web tier or add aws:SourceVpce / aws:Ec2InstanceSourceVPC and an external ID on the target trust. Put the URL fetcher behind an allow list and associate WAF with the ALB. Confirm a test SSRF no longer receives role credentials and the foreign IP can no longer AssumeRole.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "IMDSv2 is the metadata control. An SCP stops new instances from opting back into IMDSv1. The trust policy must not accept the instance role from anywhere on the internet. WAF and an allow list reduce the SSRF that started the chain.",
          },
          {
            id: "b",
            text: "Leave IMDSv1 and remove the instance profile so the application cannot reach S3 at all.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "No role means no credentials to steal, but it also breaks the workload and does not fix SSRF. The right scope is IMDSv2 plus a role that can only do what the app needs, from the VPC.",
          },
          {
            id: "c",
            text: "Security group the instance to the office CIDR and keep httpTokens optional so legacy agents work.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 8,
            reasoning:
              "The application is public by design. Restricting SSH-style admin access does not stop SSRF against IMDSv1 from an allowed application request.",
          },
        ],
      },
    ],
    takeaways: [
      "IMDSv1 is request/response. An SSRF can read role credentials. IMDSv2 requires a token from a PUT, and hop limit 1 keeps that PUT on the instance.",
      "InstanceCredentialExfiltration.OutsideAWS is confirmed by a CloudTrail source IP that is not the instance.",
      "Deny the instance role and the downstream trust. Do not wait for credential expiry, and do not terminate before you snapshot.",
      "A role on a public tier should not assume a cross-account role unless the trust has a real condition (VPC, endpoint, or external ID).",
    ],
  },
  {
    id: "INC-4526",
    title: "KMS scheduled key deletion and hostile key policy",
    severity: "CRITICAL",
    domainId: "data-protection",
    services: ["KMS", "CloudTrail", "S3", "EventBridge"],
    summary:
      "In account 111122223333, a principal scheduled deletion of alias/payments-data, disabled the key, and replaced the key policy. Decrypt is failing. The waiting period is still open.",
    initialMeter: 90,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "Records": [
    {
      "eventTime": "2026-04-14T01:06:12Z",
      "eventSource": "kms.amazonaws.com",
      "eventName": "PutKeyPolicy",
      "sourceIPAddress": "203.0.113.88",
      "userIdentity": {
        "type": "IAMUser",
        "arn": "arn:aws:iam::111122223333:user/contractor-kms",
        "accountId": "111122223333"
      },
      "requestParameters": { "keyId": "arn:aws:kms:us-east-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab", "policyName": "default" }
    },
    {
      "eventTime": "2026-04-14T01:06:40Z",
      "eventSource": "kms.amazonaws.com",
      "eventName": "DisableKey",
      "sourceIPAddress": "203.0.113.88",
      "requestParameters": { "keyId": "arn:aws:kms:us-east-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab" }
    },
    {
      "eventTime": "2026-04-14T01:07:05Z",
      "eventSource": "kms.amazonaws.com",
      "eventName": "ScheduleKeyDeletion",
      "sourceIPAddress": "203.0.113.88",
      "requestParameters": {
        "keyId": "arn:aws:kms:us-east-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab",
        "pendingWindowInDays": 7
      },
      "responseElements": { "deletionDate": "2026-04-21T01:07:05Z" }
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "key": {
    "arn": "arn:aws:kms:us-east-1:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab",
    "alias": "alias/payments-data",
    "keyManager": "CUSTOMER",
    "origin": "AWS_KMS",
    "keyState": "PendingDeletion",
    "enabled": false,
    "multiRegion": false
  },
  "currentKeyPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Sid": "AttackerOnly",
        "Effect": "Allow",
        "Principal": { "AWS": "arn:aws:iam::111122223333:user/contractor-kms" },
        "Action": "kms:*",
        "Resource": "*"
      }
    ]
  },
  "previousKeyPolicy": "Removed the payments-app role and the security-admin role. Root is no longer listed.",
  "attackerIdentity": {
    "user": "contractor-kms",
    "policy": "kms:* on *",
    "mfa": false
  }
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "ciphertext": {
    "store": "s3://payments-111122223333/settlements/",
    "encryption": "SSE-KMS",
    "keyId": "1234abcd-12ab-34cd-56ef-1234567890ab",
    "replicaKey": null
  },
  "applicationErrors": "kms:Decrypt AccessDenied and KMSInvalidStateException since 01:06Z",
  "eventBridgeRule": "None on ScheduleKeyDeletion, DisableKey, or PutKeyPolicy",
  "backup": "Last infrastructure-as-code copy of the key policy is in the security account repo, commit 9f3c, dated yesterday.",
  "grants": "Two grants exist for role/payments-app. Both allow Decrypt and GenerateDataKey. Retire them only after the app is healthy, not during containment."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `01:02Z  contractor-kms signs in from 203.0.113.88 without MFA. The user was created for a key-rotation project and kept kms:*.
01:06Z  PutKeyPolicy replaces the default key policy. Security admins lose kms:* including the ability to cancel deletion if this policy stands.
01:06Z  DisableKey. Decrypt starts failing immediately.
01:07Z  ScheduleKeyDeletion with a 7-day window. Deletion date is 2026-04-21. The key still exists.
01:20Z  No CancelKeyDeletion has been called. S3 objects are still in the bucket; only the key state blocks reads.
Note   This is AWS_KMS key material, not imported material. CancelKeyDeletion is still available. Deleting imported material would have been immediate and different.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "Payments cannot decrypt. What is the incident, precisely?",
        choices: [
          {
            id: "a",
            text: "A customer managed key with AWS_KMS origin is Disabled and PendingDeletion, and the key policy now names only contractor-kms. Ciphertext in S3 is intact. The deletion window closes on 2026-04-21. This is recoverable if you can still act as a principal the key policy allows to call CancelKeyDeletion.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "ScheduleKeyDeletion is not immediate for AWS-generated key material. The outage is key state plus a hostile key policy. Validating origin and deletion date tells you whether reimport or cancellation is the recovery.",
          },
          {
            id: "b",
            text: "The S3 objects were ransomware-encrypted by a new key. Start restoring the bucket from snapshots and ignore KMS.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 8,
            reasoning:
              "The objects are still SSE-KMS with the original key id. Restoring older objects does not help if they use the same key, and it wastes the open deletion window.",
          },
          {
            id: "c",
            text: "Treat it as a throttle. Retry Decrypt with exponential backoff.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -2,
            reasoning:
              "KMSInvalidStateException and a PendingDeletion state are not throttling. Retries do not enable the key.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "What else do you check before you declare the data recoverable?",
        choices: [
          {
            id: "a",
            text: "Confirm there is no replica key and no second scheduled deletion. List grants, aliases, and any new keys created by contractor-kms. Check whether imported key material was deleted (it was not: origin is AWS_KMS). Identify a principal that can still administer the key. Here the hostile policy names only contractor-kms, an IAM user in your own account, so plan to take control of that user. Root is not listed and has no automatic access. If no listed principal were usable, AWS Support would be the recovery path.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -14,
            reasoning:
              "Blast radius for KMS is every ciphertext encrypted under that key id, plus grants that might let the attacker keep using a restored key. A KMS key policy does not give root or any other principal access unless a statement says so. Do not invent a replica that the evidence says is absent.",
          },
          {
            id: "b",
            text: "Assume a multi-region replica still decrypts, so the primary key can be abandoned.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 10,
            reasoning:
              "The key is not multi-region and the evidence lists no replica. Abandoning the primary key makes the existing ciphertext unreadable after deletion.",
          },
          {
            id: "c",
            text: "Only read the application logs. CloudTrail is unnecessary if Decrypt is failing.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "The application shows the symptom. CloudTrail shows who changed the key policy and whether other keys were touched.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "The deletion date is seven days out. What do you do first?",
        choices: [
          {
            id: "a",
            text: "Take control of contractor-kms, the only principal the key policy allows: have an IAM admin deactivate its access keys, reset its password, and issue one credential to the responder. As that user, call CancelKeyDeletion, then EnableKey, then PutKeyPolicy from the known-good commit. Then revoke that credential and attach an explicit deny for kms:ScheduleKeyDeletion, kms:DisableKey, and kms:PutKeyPolicy. If the user cannot be used, open an AWS Support case at once. Do not retire the application grants yet.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -24,
            reasoning:
              "Order matters. Denying the user first would lock you out of the key as well. Cancellation stops the clock, EnableKey restores cryptographic use, and the restored key policy removes the attacker's exclusive admin. Denying the user closes the path. Grants for the application are how it decrypts; retiring them during the outage extends the outage.",
          },
          {
            id: "b",
            text: "Create a brand-new CMK, point the alias at it, and schedule the old key for deletion today so the attacker cannot use it.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 18,
            reasoning:
              "A new CMK does not decrypt existing ciphertext. Shortening or completing deletion is the data-loss path the attacker already started.",
          },
          {
            id: "c",
            text: "EnableKey only, and leave the deletion schedule and the attacker-only key policy.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "EnableKey fails with KMSInvalidStateException while the key is pending deletion, so decrypt stays down. The key is still scheduled to die and the attacker remains the only key administrator.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "Decrypt works again. What proves the key will survive the next contractor?",
        choices: [
          {
            id: "a",
            text: "Split key administrators from key users in the key policy. Remove kms:* from the contractor user. Add an SCP deny for ScheduleKeyDeletion, DisableKey, and PutKeyPolicy except a break-glass role in the security account. Create an EventBridge rule on those event names. Confirm the app can Decrypt and a test principal cannot schedule deletion. Keep the IaC copy of the key policy.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -14,
            reasoning:
              "KMS admin APIs are the ransomware lever. An SCP is the guardrail an IAM admin in the member account cannot detach. EventBridge is the detective control. Separation of duties means the app role can decrypt and cannot schedule deletion.",
          },
          {
            id: "b",
            text: "Enable automatic rotation and consider the incident closed. Rotation re-encrypts every object.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 6,
            reasoning:
              "Automatic rotation creates new backing material for future encrypt operations. It does not re-encrypt existing objects by itself, and it does not stop ScheduleKeyDeletion of the key.",
          },
          {
            id: "c",
            text: "Rely on S3 default encryption with SSE-S3 as a second copy and leave the key policy broad so on-call can fix it faster.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "SSE-S3 on new objects does not unwrap existing SSE-KMS objects. A broad key policy is what let one user both use and destroy the key.",
          },
        ],
      },
    ],
    takeaways: [
      "ScheduleKeyDeletion of a customer managed key has a 7 to 30 day window. CancelKeyDeletion during that window. Do not point the alias at a new empty key.",
      "DisableKey causes an immediate outage. Deletion of imported key material is a different, immediate event. Check key origin before you choose a recovery.",
      "Root has no automatic access to a KMS key. If PutKeyPolicy removes every principal you control, AWS Support is the recovery path, so keep the account-root statement in the key policy.",
      "Prevent recurrence with a key policy split between admins and users, an SCP deny on destructive KMS APIs, and an EventBridge rule. Rotation is not a backup.",
    ],
  },
  {
    id: "INC-4639",
    title: "EKS IRSA token abuse through an overbroad trust policy",
    severity: "CRITICAL",
    domainId: "iam",
    services: ["EKS", "IAM", "STS", "Secrets Manager", "RDS", "CloudTrail"],
    summary:
      "A compromised pod in dev-tools used its projected OIDC token to assume the production secrets role in account 111122223333. The IRSA trust checked aud but not sub, so any service account in the cluster could assume it and retrieve a database secret.",
    initialMeter: 87,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "Records": [
    {
      "eventTime": "2026-04-15T03:22:09Z",
      "eventSource": "sts.amazonaws.com",
      "eventName": "AssumeRoleWithWebIdentity",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "10.20.14.37",
      "userIdentity": {
        "type": "WebIdentityUser",
        "principalId": "system:serviceaccount:dev-tools:report-preview",
        "identityProvider": "arn:aws:iam::111122223333:oidc-provider/oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE"
      },
      "requestParameters": {
        "roleArn": "arn:aws:iam::111122223333:role/prod-secrets-irsa",
        "roleSessionName": "botocore-session-1713151329"
      },
      "responseElements": {
        "subjectFromWebIdentityToken": "system:serviceaccount:dev-tools:report-preview",
        "audience": "sts.amazonaws.com"
      }
    },
    {
      "eventTime": "2026-04-15T03:22:14Z",
      "eventSource": "secretsmanager.amazonaws.com",
      "eventName": "GetSecretValue",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "10.20.14.37",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/prod-secrets-irsa/botocore-session-1713151329",
        "sessionContext": {
          "sessionIssuer": { "arn": "arn:aws:iam::111122223333:role/prod-secrets-irsa" }
        }
      },
      "requestParameters": { "secretId": "prod/payments/database" }
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "role": "arn:aws:iam::111122223333:role/prod-secrets-irsa",
  "trustPolicy": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Principal": {
          "Federated": "arn:aws:iam::111122223333:oidc-provider/oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE"
        },
        "Action": "sts:AssumeRoleWithWebIdentity",
        "Condition": {
          "StringEquals": {
            "oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE:aud": "sts.amazonaws.com"
          }
        }
      }
    ]
  },
  "missingTrustCondition": {
    "oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE:sub": "system:serviceaccount:payments:payments-api"
  },
  "permissionsPolicy": {
    "Effect": "Allow",
    "Action": ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"],
    "Resource": "arn:aws:secretsmanager:us-east-1:111122223333:secret:prod/payments/database-*"
  },
  "kmsPolicyPath": "The role can use kms:Decrypt only through Secrets Manager in us-east-1."
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "cluster": {
    "name": "shared-apps-prod",
    "accountId": "111122223333",
    "region": "us-east-1",
    "oidcIssuer": "https://oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE",
    "stsEndpoint": "vpce-0a11bb22cc33dd44e"
  },
  "compromisedWorkload": {
    "namespace": "dev-tools",
    "pod": "report-preview-6f7d8b9c4-q2m5k",
    "serviceAccount": "report-preview",
    "nodeIp": "10.20.14.37",
    "projectedTokenClaims": {
      "iss": "https://oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE",
      "sub": "system:serviceaccount:dev-tools:report-preview",
      "aud": ["sts.amazonaws.com"]
    }
  },
  "intendedWorkload": {
    "namespace": "payments",
    "serviceAccount": "payments-api",
    "annotation": "eks.amazonaws.com/role-arn=arn:aws:iam::111122223333:role/prod-secrets-irsa"
  },
  "kubernetesAudit": [
    "03:19:41Z exec into report-preview by system:serviceaccount:dev-tools:ci-runner"
  ],
  "runtimeTelemetry": "03:22:08Z report-preview reads its projected token file; Kubernetes audit logs do not record in-container file reads.",
  "lateralMovement": {
    "destination": "payments-db.cluster-example.us-east-1.rds.amazonaws.com:5432",
    "flow": "10.20.14.37 -> 10.30.8.19 ACCEPT",
    "networkPolicy": "No namespace egress policy"
  }
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `03:19:41Z  A compromised ci-runner service account execs into report-preview in namespace dev-tools.
03:22:08Z  The pod reads its own projected OIDC token. Its sub is system:serviceaccount:dev-tools:report-preview and aud is sts.amazonaws.com.
03:22:09Z  AssumeRoleWithWebIdentity succeeds for prod-secrets-irsa because the trust checks aud only. An IRSA annotation is not an authorization boundary when the caller invokes STS directly.
03:22:14Z  The assumed role retrieves prod/payments/database from Secrets Manager.
03:24:02Z  VPC Flow Logs show the pod connecting to the production RDS endpoint with the retrieved credential.
03:31:00Z  The STS session can remain valid even after the pod is deleted unless permissions deny it or the session expires.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "A development pod assumed a production IRSA role. What validates the security boundary failure?",
        choices: [
          {
            id: "a",
            text: "Match subjectFromWebIdentityToken to system:serviceaccount:dev-tools:report-preview, verify aud is sts.amazonaws.com, and compare both claims with the role trust. The trust omits the required payments service-account sub, so STS correctly accepted the wrong workload under an overbroad policy.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -18,
            reasoning:
              "IRSA authorization is the role trust policy. Checking aud prevents a token minted for another audience, while checking sub binds the role to one Kubernetes namespace and service account. The successful GetSecretValue confirms impact.",
          },
          {
            id: "b",
            text: "Close the alert because report-preview has no eks.amazonaws.com/role-arn annotation and therefore cannot use IRSA.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 12,
            reasoning:
              "The annotation configures automatic credential injection; it does not stop code from calling AssumeRoleWithWebIdentity directly with a valid projected token and a known role ARN.",
          },
          {
            id: "c",
            text: "Rotate the database password and treat that as sufficient validation.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "Rotation limits one consequence, but it does not explain why STS issued credentials or identify every secret the role could read. The token claims and trust policy establish the root cause.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "How do you determine which workloads and resources were reached through the role?",
        choices: [
          {
            id: "a",
            text: "Query CloudTrail for every prod-secrets-irsa session and correlate roleSessionName, source VPC endpoint, and web-identity subject. Enumerate secrets read and KMS decrypts, inspect Kubernetes audit events for exec and TokenRequest activity, and review VPC Flow Logs for RDS or service-to-service connections from the pod and namespace.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -17,
            reasoning:
              "The role session shows AWS API reach, Kubernetes audit logs show cluster actions, and flow logs show network lateral movement. Because sub was unconstrained, the search must cover every service account using this OIDC provider, not only the named pod.",
          },
          {
            id: "b",
            text: "Search only for pods carrying the prod-secrets-irsa annotation.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 11,
            reasoning:
              "A caller can bypass the annotation and invoke STS directly. This search would miss the compromised service account shown in the evidence.",
          },
          {
            id: "c",
            text: "Inspect the report-preview container logs and stop if they show only one GetSecretValue call.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "Container logs may be altered or incomplete. CloudTrail records the role's AWS calls, while network and Kubernetes logs expose non-AWS lateral movement.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "What containment closes both the active session and the trust-policy path?",
        choices: [
          {
            id: "a",
            text: "Add a temporary explicit deny to prod-secrets-irsa for secret and KMS use so existing sessions fail, then change the trust to require both aud=sts.amazonaws.com and sub=system:serviceaccount:payments:payments-api. Isolate the compromised namespace, preserve pod and audit evidence, rotate every retrieved secret, and then recreate the affected workloads.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -22,
            reasoning:
              "Changing trust blocks new sessions but does not invalidate credentials already issued. A permissions deny applies to active sessions, and secret rotation invalidates the non-AWS database credential that already left Secrets Manager.",
          },
          {
            id: "b",
            text: "Delete the compromised pod and make no IAM or secret changes.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 14,
            reasoning:
              "Deleting a pod does not revoke its copied STS credentials or the database password. Any other service account in the cluster can still use the broad trust.",
          },
          {
            id: "c",
            text: "Add the missing sub condition but wait for the current role session and database password to expire naturally.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -7,
            reasoning:
              "The trust fix prevents a repeat, but it has no retroactive effect on an issued session. Database credentials may have a much longer lifetime than STS credentials.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "What recovery proves workload identity and network segmentation now work?",
        choices: [
          {
            id: "a",
            text: "Restore the role with least privilege to the single secret and a KMS ViaService condition, enforce Kubernetes RBAC that prevents unauthorized exec and TokenRequest use, and add namespace egress policies. Test that payments/payments-api can assume the role and dev-tools/report-preview receives AccessDenied. Alert on unexpected web-identity subjects and verify the rotated database credential from a clean payments pod.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "Recovery needs positive and negative tests at STS, Secrets Manager, and the network layer. Monitoring the OIDC subject catches a future trust regression even when the API call itself is otherwise valid.",
          },
          {
            id: "b",
            text: "Grant the entire payments namespace access by changing sub to system:serviceaccount:payments:* for convenience.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "Namespace scoping is better than trusting the cluster, but every service account in payments would inherit production-secret access. Bind the exact service account unless multiple identities have a documented need.",
          },
          {
            id: "c",
            text: "Remove the aud condition and rely only on the Kubernetes service-account name.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 9,
            reasoning:
              "Both claims matter. Without aud, a token intended for another relying party could satisfy an incomplete trust policy.",
          },
        ],
      },
    ],
    takeaways: [
      "An IRSA role trust should bind the EKS OIDC provider to both aud=sts.amazonaws.com and the exact system:serviceaccount:namespace:name sub.",
      "The service-account annotation configures credential delivery; the IAM trust policy is the authorization boundary for AssumeRoleWithWebIdentity.",
      "Changing a trust policy blocks new sessions but does not revoke credentials already issued. Use a temporary permissions deny and rotate any retrieved secrets.",
      "Correlate CloudTrail role sessions with Kubernetes audit logs and VPC Flow Logs to cover AWS API, cluster, and network lateral movement.",
      "Kubernetes RBAC and namespace egress policy limit the path to projected tokens and downstream databases even when a container is compromised.",
    ],
  },
  {
    id: "INC-4751",
    title: "CloudTrail tampering, GuardDuty deletion, and global IAM persistence",
    severity: "CRITICAL",
    domainId: "logging-monitoring",
    services: ["CloudTrail", "GuardDuty", "IAM", "STS", "Organizations"],
    summary:
      "An assumed automation role stopped an account trail and deleted the GuardDuty detector in the unused ap-southeast-2 region, then created a global IAM backdoor user and access key. The organization trail's log archive in account 444455556666 retained the events.",
    initialMeter: 92,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "source": "Organization trail delivered to log archive account 444455556666",
  "Records": [
    {
      "eventTime": "2026-04-16T11:02:04Z",
      "eventSource": "cloudtrail.amazonaws.com",
      "eventName": "StopLogging",
      "awsRegion": "ap-southeast-2",
      "sourceIPAddress": "198.51.100.61",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/security-automation/job-8841"
      },
      "requestParameters": { "name": "apac-member-trail" }
    },
    {
      "eventTime": "2026-04-16T11:03:19Z",
      "eventSource": "guardduty.amazonaws.com",
      "eventName": "DeleteDetector",
      "awsRegion": "ap-southeast-2",
      "sourceIPAddress": "198.51.100.61",
      "requestParameters": { "detectorId": "12abc34d567e8fa901bc2d34eexample" }
    },
    {
      "eventTime": "2026-04-16T11:05:42Z",
      "eventSource": "iam.amazonaws.com",
      "eventName": "CreateUser",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "198.51.100.61",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/security-automation/job-8841"
      },
      "requestParameters": { "userName": "backup-auditor" },
      "responseElements": { "user": { "arn": "arn:aws:iam::111122223333:user/backup-auditor" } }
    },
    {
      "eventTime": "2026-04-16T11:06:03Z",
      "eventSource": "iam.amazonaws.com",
      "eventName": "CreateAccessKey",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "198.51.100.61",
      "requestParameters": { "userName": "backup-auditor" },
      "responseElements": {
        "accessKey": {
          "userName": "backup-auditor",
          "accessKeyId": "AKIAUNUSEDREGIONEXAMPLE",
          "status": "Active",
          "createDate": "2026-04-16T11:06:03Z"
        }
      }
    },
    {
      "eventTime": "2026-04-16T11:09:27Z",
      "eventSource": "ec2.amazonaws.com",
      "eventName": "DescribeInstances",
      "awsRegion": "ap-southeast-2",
      "sourceIPAddress": "198.51.100.61",
      "userIdentity": {
        "type": "IAMUser",
        "arn": "arn:aws:iam::111122223333:user/backup-auditor",
        "accessKeyId": "AKIAUNUSEDREGIONEXAMPLE"
      }
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "compromisedRole": {
    "arn": "arn:aws:iam::111122223333:role/security-automation",
    "permissions": [
      "cloudtrail:StopLogging on *",
      "guardduty:DeleteDetector on *",
      "iam:CreateUser on *",
      "iam:CreateAccessKey on user/*",
      "iam:AttachUserPolicy on user/*"
    ],
    "maxSessionDuration": 14400
  },
  "backdoorUser": {
    "arn": "arn:aws:iam::111122223333:user/backup-auditor",
    "created": "2026-04-16T11:05:42Z",
    "attachedManagedPolicy": "arn:aws:iam::aws:policy/AdministratorAccess",
    "accessKeys": [{ "id": "AKIAUNUSEDREGIONEXAMPLE", "status": "Active" }],
    "scopeNote": "IAM users and access keys are global to the AWS account; backup-auditor is not an ap-southeast-2 user."
  },
  "organizationControls": {
    "trailAdminAccount": "444455556666",
    "scpDenyTampering": "missing",
    "guardDutyDelegatedAdministrator": "444455556666, but never designated in ap-southeast-2"
  }
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "region": {
    "name": "ap-southeast-2",
    "approvedWorkloads": 0,
    "classification": "enabled but unused"
  },
  "memberTrail": {
    "name": "apac-member-trail",
    "isLogging": false,
    "isOrganizationTrail": false,
    "homeRegion": "ap-southeast-2"
  },
  "organizationTrail": {
    "name": "security-org-trail",
    "ownerAccount": "999900001111 (Organizations management account)",
    "multiRegion": true,
    "includeGlobalServiceEvents": true,
    "isLogging": true,
    "destination": "s3://org-log-archive-444455556666/AWSLogs/o-a1b2c3d4e5/111122223333/"
  },
  "guardDuty": {
    "memberDetectorInApSoutheast2": "deleted",
    "delegatedAdminStatus": "Region never enrolled; the detector was standalone, so a local role could delete it",
    "findingExportBucket": "s3://guardduty-findings-444455556666"
  },
  "regionalActivity": "The CLI profile selected ap-southeast-2 for regional APIs. IAM creation events remain global-service events and are recorded in us-east-1 by CloudTrail."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `11:02:04Z  security-automation calls StopLogging on the account-local trail in ap-southeast-2.
11:03:19Z  The same session calls DeleteDetector. Deletion removes that regional detector; it is not the same as merely disabling monitoring.
11:05:42Z  CreateUser creates backup-auditor in IAM. IAM is global within account 111122223333 even though the attacker chose an unused region for other activity.
11:06:03Z  CreateAccessKey returns a new long-lived key once. The organization trail records metadata, not a usable secret value.
11:07:12Z  AdministratorAccess is attached to backup-auditor.
11:09:27Z  The key calls the EC2 regional endpoint in ap-southeast-2. This proves use of the global credential in that region, not a regional IAM user.
11:12:00Z  The security account's regional inventory notices that the GuardDuty detector is absent.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "The account trail is dark and GuardDuty has no detector in an unused region. What confirms coordinated evasion?",
        choices: [
          {
            id: "a",
            text: "Use the organization trail copy to correlate StopLogging, DeleteDetector, CreateUser, CreateAccessKey, AttachUserPolicy, and the new key's regional API use by source IP and session. Record that backup-auditor is a global IAM user whose credential was used against ap-southeast-2 services.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -19,
            reasoning:
              "The sequence combines defense impairment with persistence. A separately owned organization trail survives member-level StopLogging and resolves the global-IAM versus regional-activity distinction.",
          },
          {
            id: "b",
            text: "Ignore the IAM user because it was created in an unused region and cannot affect production regions.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 15,
            reasoning:
              "IAM users and their access keys are account-global. The awsRegion on global-service records does not confine the principal to a region.",
          },
          {
            id: "c",
            text: "Validate only StopLogging and reopen the trail ticket separately from the GuardDuty and IAM changes.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "Restoring logging matters, but splitting the correlated events misses the active administrator credential and the deliberate detector deletion.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "Where do you search when both regional controls were impaired?",
        choices: [
          {
            id: "a",
            text: "Query the organization trail across all regions for the automation role session, backup-auditor, and its access key ID. Enumerate all IAM users, policies, keys, roles, and trust changes because IAM is global. Use credential reports and access-key-last-used data, inspect every regional GuardDuty detector and trail, and preserve exported findings in 444455556666.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -17,
            reasoning:
              "Attackers use quiet regions for regional resources while IAM persistence applies everywhere. Organization-level evidence and a full control inventory bound both portions of the incident.",
          },
          {
            id: "b",
            text: "Search ap-southeast-2 only because that is the region in the initial alert.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 13,
            reasoning:
              "The key can call any enabled region, and IAM changes are not regional. This search would miss persistence and activity elsewhere.",
          },
          {
            id: "c",
            text: "Run ListUsers in each region and compare the regional user lists.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -3,
            reasoning:
              "ListUsers returns the same global IAM inventory. Regional CloudTrail and service inventories should be compared, not fictional regional IAM user sets.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "Which actions remove persistence and restore both detective controls without destroying evidence?",
        choices: [
          {
            id: "a",
            text: "Attach an emergency deny to security-automation and revoke its older role sessions, deactivate the backup-auditor access key, and detach its AdministratorAccess policy after capturing the state. StartLogging on apac-member-trail, create a new GuardDuty detector in ap-southeast-2 under the delegated-admin configuration, and keep the organization trail and archived findings unchanged.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -23,
            reasoning:
              "The role deny stops the original session, and key deactivation stops the durable credential while retaining forensic metadata. DeleteDetector requires detector recreation; UpdateDetector cannot update an object that no longer exists.",
          },
          {
            id: "b",
            text: "Delete backup-auditor, all related CloudTrail objects, and the organization trail before recreating the controls.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 17,
            reasoning:
              "Deleting the evidence store repeats the evasion and removes attribution. Capture and deny first; clean up the IAM user only after investigation and recovery approvals.",
          },
          {
            id: "c",
            text: "Call StartLogging and CreateDetector but leave both the automation role and backdoor access key active.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "Visibility returns briefly, but either credential can disable it again or operate in another region.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "What prevents a member-account administrator from repeating the sequence?",
        choices: [
          {
            id: "a",
            text: "Keep a multi-region organization trail and delegated GuardDuty administration in 444455556666. Apply SCP denies for cloudtrail:StopLogging, cloudtrail:DeleteTrail, guardduty:DeleteDetector, and unauthorized IAM persistence, with tested security-role exceptions. Auto-enable GuardDuty for new regions and accounts, alert on these APIs, and verify with denied test calls plus fresh events in the log archive.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "An SCP and separately administered services create controls a member-account role cannot remove. Test events verify both prevention and delivery instead of assuming configuration equals coverage.",
          },
          {
            id: "b",
            text: "Disable ap-southeast-2 and consider the global IAM backdoor remediated automatically.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 10,
            reasoning:
              "Region controls do not delete or disable account-global IAM credentials. The key remains usable against other endpoints until explicitly contained.",
          },
          {
            id: "c",
            text: "Rely on the account-local trail in every region and let local administrators stop it during maintenance.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "Regional trails add coverage, but local ownership preserves the same tampering path. The durable copy belongs in a security account with organization guardrails.",
          },
        ],
      },
    ],
    takeaways: [
      "Correlate StopLogging or DeleteDetector with IAM persistence APIs; defense impairment is often the first part of a larger sequence.",
      "IAM users and access keys are global to an AWS account. Regional endpoints and CloudTrail records show where activity occurred, not a regional IAM identity.",
      "DeleteDetector removes the regional GuardDuty detector. Recovery uses CreateDetector and delegated-admin configuration, not UpdateDetector on a missing detector. Designate the administrator in every Region, because a member managed through Organizations cannot disable its own detector.",
      "A multi-region organization trail delivered to a separate log-archive account can preserve events after a member trail is stopped.",
      "Deactivate a backdoor key and deny compromised role sessions before cleanup; preserve principal, policy, and finding metadata for the investigation.",
    ],
  },
  {
    id: "INC-4864",
    title: "S3 ransomware with an external KMS key and version deletion attempts",
    severity: "CRITICAL",
    domainId: "data-protection",
    services: ["S3", "KMS", "CloudTrail", "IAM", "AWS Backup"],
    summary:
      "A compromised backup role copied current S3 objects over themselves using an SSE-KMS key owned by account 777788889999. Versioning retained the original versions, and attempts to delete them failed because the role lacked s3:DeleteObjectVersion.",
    initialMeter: 89,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "Records": [
    {
      "eventTime": "2026-04-17T20:14:31Z",
      "eventSource": "s3.amazonaws.com",
      "eventName": "CopyObject",
      "eventCategory": "Data",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "203.0.113.146",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/archive-writer/sync-771"
      },
      "requestParameters": {
        "bucketName": "legal-archive-111122223333",
        "key": "cases/2026/brief-1042.pdf",
        "x-amz-copy-source": "legal-archive-111122223333/cases/2026/brief-1042.pdf?versionId=v31-good",
        "x-amz-server-side-encryption": "aws:kms",
        "x-amz-server-side-encryption-aws-kms-key-id": "arn:aws:kms:us-east-1:777788889999:key/9876abcd-12ab-34cd-56ef-9876543210ab"
      },
      "responseElements": { "x-amz-version-id": "v32-external-kms" }
    },
    {
      "eventTime": "2026-04-17T20:16:02Z",
      "eventSource": "s3.amazonaws.com",
      "eventName": "DeleteObject",
      "eventCategory": "Data",
      "sourceIPAddress": "203.0.113.146",
      "requestParameters": {
        "bucketName": "legal-archive-111122223333",
        "key": "cases/2026/brief-1042.pdf",
        "versionId": "v31-good"
      },
      "errorCode": "AccessDenied",
      "errorMessage": "User is not authorized to perform s3:DeleteObjectVersion",
      "analysisNote": "DeleteObject is the API operation; s3:DeleteObjectVersion is the IAM action evaluated when versionId is supplied."
    },
    {
      "eventTime": "2026-04-17T20:18:47Z",
      "eventSource": "s3.amazonaws.com",
      "eventName": "CopyObject",
      "eventCategory": "Data",
      "sourceIPAddress": "203.0.113.146",
      "requestParameters": {
        "bucketName": "legal-archive-111122223333",
        "key": "exports/client-index.csv",
        "x-amz-copy-source": "legal-archive-111122223333/exports/client-index.csv?versionId=k18-good",
        "x-amz-server-side-encryption": "aws:kms",
        "x-amz-server-side-encryption-aws-kms-key-id": "arn:aws:kms:us-east-1:777788889999:key/9876abcd-12ab-34cd-56ef-9876543210ab"
      },
      "responseElements": { "x-amz-version-id": "k19-external-kms" }
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "compromisedRole": {
    "arn": "arn:aws:iam::111122223333:role/archive-writer",
    "policy": {
      "Version": "2012-10-17",
      "Statement": [
        {
          "Effect": "Allow",
          "Action": ["s3:GetObject", "s3:GetObjectVersion", "s3:PutObject", "s3:ListBucket"],
          "Resource": ["arn:aws:s3:::legal-archive-111122223333", "arn:aws:s3:::legal-archive-111122223333/*"]
        },
        {
          "Effect": "Allow",
          "Action": ["kms:Decrypt", "kms:Encrypt", "kms:ReEncrypt*", "kms:GenerateDataKey*"],
          "Resource": [
            "arn:aws:kms:us-east-1:111122223333:key/1111aaaa-22bb-33cc-44dd-5555eeee6666",
            "arn:aws:kms:us-east-1:777788889999:key/9876abcd-12ab-34cd-56ef-9876543210ab"
          ]
        }
      ]
    },
    "notAllowed": ["s3:DeleteObjectVersion"]
  },
  "bucketPolicyGap": {
    "principal": "arn:aws:iam::111122223333:role/archive-writer",
    "allowed": ["s3:GetObjectVersion", "s3:PutObject"],
    "missingDenyConditions": [
      "s3:x-amz-server-side-encryption must be aws:kms",
      "s3:x-amz-server-side-encryption-aws-kms-key-id must equal the approved key ARN"
    ]
  },
  "externalKeyPolicy": {
    "keyAccount": "777788889999",
    "keyArn": "arn:aws:kms:us-east-1:777788889999:key/9876abcd-12ab-34cd-56ef-9876543210ab",
    "principal": "arn:aws:iam::111122223333:role/archive-writer",
    "actions": ["kms:Encrypt", "kms:Decrypt", "kms:ReEncrypt*", "kms:GenerateDataKey*"]
  }
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "bucket": {
    "name": "legal-archive-111122223333",
    "versioning": "Enabled",
    "mfaDelete": "Disabled",
    "objectLock": "Disabled",
    "defaultEncryption": "aws:kms with arn:aws:kms:us-east-1:111122223333:key/1111aaaa-22bb-33cc-44dd-5555eeee6666",
    "note": "An explicit SSE-KMS key on CopyObject overrides the bucket default for the new version."
  },
  "sampleVersionInventory": [
    {
      "key": "cases/2026/brief-1042.pdf",
      "latest": "v32-external-kms",
      "latestKeyAccount": "777788889999",
      "knownGood": "v31-good",
      "knownGoodKeyAccount": "111122223333"
    },
    {
      "key": "exports/client-index.csv",
      "latest": "k19-external-kms",
      "latestKeyAccount": "777788889999",
      "knownGood": "k18-good",
      "knownGoodKeyAccount": "111122223333"
    }
  ],
  "applicationImpact": "GetObject without a version ID selects the newest version and fails with KMS AccessDenied for the application role.",
  "inventory": "Daily S3 Inventory includes version IDs and encryption status; last complete report is 2026-04-17T00:00:00Z."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `20:11Z  archive-writer credentials are used from 203.0.113.146, outside the backup provider's published ranges.
20:14Z  CopyObject reads known-good version v31-good and writes a new current version encrypted under a KMS key in 777788889999.
20:16Z  The attacker calls DeleteObject with versionId=v31-good. Authorization evaluates s3:DeleteObjectVersion and denies the request.
20:18Z  A second key receives an externally encrypted current version. The application now fails because it cannot use the external key.
20:23Z  Versioning remains enabled. There are no delete markers, and the sampled prior versions are still readable with the account-owned key.
Control  MFA Delete and Object Lock are both off, so an identity that later gains s3:DeleteObjectVersion could permanently remove the recovery versions.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "Is this destructive encryption, and what evidence shows recovery is still possible?",
        choices: [
          {
            id: "a",
            text: "Confirm the new current versions were created by CopyObject with an external SSE-KMS key, then list object versions and test a prior version with the account-owned key in an isolated recovery role. Treat the failed DeleteObject calls with version IDs as attempts to exercise s3:DeleteObjectVersion.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -19,
            reasoning:
              "The attacker changed availability by writing inaccessible current versions rather than changing the bytes in place. Versioning preserved immutable version IDs in this incident, and the failed deletion attempts show intent to destroy that recovery path.",
          },
          {
            id: "b",
            text: "Assume the old bytes were overwritten permanently because each S3 key can hold only one object.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 14,
            reasoning:
              "With versioning enabled, a PutObject or CopyObject creates a new version. The prior version remains until explicitly deleted with version-aware permission or expired by lifecycle.",
          },
          {
            id: "c",
            text: "Validate only that bucket default encryption points to the local KMS key.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "Default encryption does not override a valid explicit SSE-KMS key in the request. The CloudTrail request and version metadata identify the actual key used.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "How do you identify every affected and still-recoverable object?",
        choices: [
          {
            id: "a",
            text: "Query S3 data events for CopyObject and PutObject by archive-writer, then produce a version-aware inventory of key, version ID, IsLatest, KMS key ARN, size, ETag, and last modified time. Check lifecycle expiration, delete markers, failed and successful version deletions, and ask account 777788889999 to preserve its KMS audit evidence.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -17,
            reasoning:
              "A current-key listing hides prior versions and cannot separate affected objects from recoverable ones. Cross-account KMS use also leaves relevant key-side evidence with the key owner.",
          },
          {
            id: "b",
            text: "Run ListObjectsV2 and count only the current keys that return AccessDenied.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 11,
            reasoning:
              "ListObjectsV2 is not version-aware. It misses recovery versions, deleted versions, and keys whose current external version has not yet been read by an application.",
          },
          {
            id: "c",
            text: "Use the previous daily inventory as the complete final list and ignore activity after midnight.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "The inventory is a useful baseline but predates the incident. Combine it with current ListObjectVersions results and data events.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "What stops new encrypted versions while protecting the good versions?",
        choices: [
          {
            id: "a",
            text: "Deny archive-writer and its active sessions from s3:PutObject, s3:DeleteObject, and s3:DeleteObjectVersion, then disable the compromised credential path. Add a bucket-policy deny when SSE-KMS is absent or the requested KMS key ARN is not the approved account-owned key. Freeze lifecycle expiration, preserve data events, and do not delete either current or prior versions during triage.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -22,
            reasoning:
              "The identity deny stops active credentials, while the bucket deny protects against another broad identity and rejects external keys. Freezing lifecycle protects older versions from automatic expiration during recovery.",
          },
          {
            id: "b",
            text: "Delete every current version immediately and empty the versioned bucket to remove the ransomware objects.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 18,
            reasoning:
              "Bulk deletion risks removing the known-good versions and forensic metadata. Version-aware restoration should occur from an inventory and under a recovery role.",
          },
          {
            id: "c",
            text: "Change bucket default encryption to the local key and leave archive-writer active.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "A caller can continue supplying the external key explicitly. Default encryption is not a deny control.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "How do you restore service and make future versions resistant to deletion?",
        choices: [
          {
            id: "a",
            text: "For each verified key, CopyObject the known-good version onto the same key using the approved account-owned KMS key, creating a new recovered current version. Verify checksums and application reads before retaining evidence under legal policy. Add Object Lock retention for protected data, tightly control s3:DeleteObjectVersion, evaluate MFA Delete, and alarm on external KMS key ARNs and version deletions.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -17,
            reasoning:
              "A version-specific copy restores the prior bytes without discarding history. Object Lock supplies retention enforcement; versioning by itself does not stop a principal that has DeleteObjectVersion.",
          },
          {
            id: "b",
            text: "Ask the external account to delete its KMS key before restoring the old versions.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 9,
            reasoning:
              "Key deletion does not restore availability and can destroy access to evidence. Recovery depends on the local prior versions, not destruction in another account.",
          },
          {
            id: "c",
            text: "Remove the external versions with delete markers and assume the previous versions automatically become the current version for every API.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "A delete marker changes current-version behavior but is not a controlled bulk restore and can confuse applications. Copying a verified version creates an explicit recovered current version with the approved key.",
          },
        ],
      },
    ],
    takeaways: [
      "An explicit SSE-KMS key on PutObject or CopyObject can override bucket default encryption unless a bucket-policy deny restricts the key ARN.",
      "Versioning preserves prior versions after an overwrite, but it does not prevent a principal with s3:DeleteObjectVersion from destroying them.",
      "Deleting a specific S3 version uses the DeleteObject API with versionId; IAM evaluates the s3:DeleteObjectVersion action.",
      "Recover by copying a verified prior version into a new current version under an account-owned KMS key, then verify checksums and application reads.",
      "Object Lock retention, tightly controlled version deletion, lifecycle safeguards, and data-event alerts make the version recovery path durable.",
    ],
  },
  {
    id: "INC-4978",
    title: "SQL injection and volumetric DDoS through an exposed ALB origin",
    severity: "CRITICAL",
    domainId: "infrastructure",
    services: ["CloudFront", "AWS WAF", "Elastic Load Balancing", "Shield Advanced", "CloudWatch"],
    summary:
      "A SQL injection flood hit CloudFront outside the WAF rate rule's narrow scope while a second stream bypassed CloudFront through the public ALB DNS name. The origin lacked both a CloudFront custom-header check and a security-group restriction to the CloudFront origin-facing prefix list.",
    initialMeter: 91,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "Records": [
    {
      "eventTime": "2026-04-18T14:02:51Z",
      "eventSource": "wafv2.amazonaws.com",
      "eventName": "UpdateWebACL",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "203.0.113.201",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/edge-deploy/release-220"
      },
      "requestParameters": {
        "name": "prod-edge",
        "scope": "CLOUDFRONT",
        "changeSummary": "RateLimit raised from 2000 to 100000; scope-down remains URI /login; SQLi managed-rule override remains COUNT"
      }
    },
    {
      "eventTime": "2026-04-18T14:04:10Z",
      "eventSource": "ec2.amazonaws.com",
      "eventName": "AuthorizeSecurityGroupIngress",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "203.0.113.201",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/edge-deploy/release-220"
      },
      "requestParameters": {
        "groupId": "sg-0a1b2c3d4e5f67890",
        "ipPermissions": [{ "fromPort": 443, "toPort": 443, "ipProtocol": "tcp", "ipRanges": [{ "cidrIp": "0.0.0.0/0" }] }]
      }
    }
  ],
  "wafSample": {
    "timestamp": "2026-04-18T14:37:12Z",
    "clientIp": "192.0.2.40",
    "uri": "/search?q=invoice%27%20OR%201%3D1--",
    "terminatingRuleId": "Default_Action",
    "sqlInjectionRuleAction": "COUNT",
    "rateRuleScopeMatch": false
  }
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "webAcl": {
    "name": "prod-edge",
    "scope": "CLOUDFRONT",
    "defaultAction": "ALLOW",
    "rules": [
      {
        "name": "AWSManagedRulesSQLiRuleSet",
        "override": "COUNT",
        "visibility": "sampled requests enabled"
      },
      {
        "name": "LoginRateLimit",
        "type": "RateBasedStatement",
        "limit": 100000,
        "aggregateKey": "IP",
        "scopeDown": "URI path starts with /login"
      }
    ]
  },
  "cloudFrontOrigin": {
    "distribution": "E2EXAMPLEEDGE",
    "domainName": "prod-origin-123456.us-east-1.elb.amazonaws.com",
    "customHeaders": [],
    "originProtocolPolicy": "https-only"
  },
  "originControlsMissing": [
    "ALB listener rule requiring a secret CloudFront origin header",
    "ALB security-group ingress from com.amazonaws.global.cloudfront.origin-facing only"
  ]
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "cloudFront": {
    "distributionId": "E2EXAMPLEEDGE",
    "requestsPerSecondBaseline": 1800,
    "requestsPerSecondPeak": 96000,
    "fiveXXErrorRate": 38.4,
    "originLatencyP95Ms": 18400
  },
  "alb": {
    "dnsName": "prod-origin-123456.us-east-1.elb.amazonaws.com",
    "scheme": "internet-facing",
    "securityGroup": "sg-0a1b2c3d4e5f67890",
    "ingress443": "0.0.0.0/0",
    "listenerRule": "forward all HTTPS requests to app target group",
    "cloudFrontManagedPrefixList": "com.amazonaws.global.cloudfront.origin-facing (not used)"
  },
  "requestStreams": [
    {
      "path": "CloudFront -> ALB",
      "source": "192.0.2.40",
      "volumeRps": 61000,
      "payload": "SQLi probes against /search",
      "wafResult": "Allowed; managed SQLi rule counted"
    },
    {
      "path": "Direct ALB DNS -> ALB",
      "source": "198.51.100.92",
      "volumeRps": 35000,
      "payload": "GET /search and large POST bodies",
      "wafResult": "CloudFront web ACL bypassed"
    }
  ],
  "shieldAdvanced": {
    "subscription": "Active",
    "cloudFrontProtection": "Active",
    "albProtection": "Not created",
    "srtAccessRole": "Configured",
    "proactiveEngagement": "Not configured"
  },
  "database": "Read-only replica logs show SQL syntax errors; no confirmed successful statement yet."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `14:02Z  A deployment raises the WAF rate limit and leaves the managed SQL injection rule in COUNT mode.
14:04Z  The ALB security group opens HTTPS to 0.0.0.0/0 for a health-check workaround.
14:31Z  CloudFront request volume rises sharply on /search. The rate rule applies only to /login and does not aggregate these requests.
14:34Z  Attackers resolve the ALB DNS name and send a second stream directly to the origin, bypassing the CloudFront web ACL.
14:37Z  ALB target 5xx errors and latency spike. Database logs show SQL parse failures, so injection impact still requires investigation.
14:40Z  Shield Advanced detects a possible application-layer event on CloudFront. The ALB has no Shield protection and proactive engagement is not configured.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "What distinguishes the WAF gap from the direct-origin bypass?",
        choices: [
          {
            id: "a",
            text: "Correlate CloudFront and WAF logs with ALB access logs. Requests carrying a CloudFront request ID reached the WAF but were allowed because SQLi was COUNT and /search missed the rate scope; requests present only in ALB logs reached the public origin directly. Validate both streams against Shield and target metrics.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -19,
            reasoning:
              "The incident has two control failures with different fixes. WAF tuning addresses traffic through CloudFront, while an origin boundary is required to stop direct ALB traffic.",
          },
          {
            id: "b",
            text: "Assume every ALB request passed through CloudFront because CloudFront is configured as the public endpoint.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 14,
            reasoning:
              "An internet-facing ALB with open ingress remains independently reachable. DNS architecture does not enforce the path.",
          },
          {
            id: "c",
            text: "Treat the event only as DDoS because SQL injection attempts during high traffic cannot affect data.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "Volume and injection can occur together. Database, application, and WAF evidence must establish whether any payload succeeded.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "How do you measure availability and data impact without losing the two traffic paths?",
        choices: [
          {
            id: "a",
            text: "Partition ALB logs by CloudFront-identifying fields and direct sources, then compare URI, status, bytes, target time, and request rate. Review WAF full logs and sampled requests, Shield event metrics, application errors, and database audit logs for successful queries or changed data. Check whether any other distribution or ALB shares the open origin security group.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -17,
            reasoning:
              "Availability metrics quantify the volumetric event, while application and database logs determine SQLi impact. Shared security groups or origins expand the bypass beyond one distribution.",
          },
          {
            id: "b",
            text: "Count unique source IPs and declare the attack contained once the top ten are blocked.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 12,
            reasoning:
              "Distributed floods rotate addresses, and direct-origin exposure remains. IP count alone does not measure data impact or close the architectural bypass.",
          },
          {
            id: "c",
            text: "Review only CloudFront standard logs because they contain all requests to the application.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "Direct ALB requests never enter CloudFront logs. Both edge and origin logs are necessary.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "What controls both the active flood and the origin bypass?",
        choices: [
          {
            id: "a",
            text: "Change verified SQLi rules to BLOCK and deploy a tested rate-based rule covering abusive /search traffic. Have CloudFront add a rotated secret origin header and require it in the ALB listener, then restrict ALB HTTPS ingress to the com.amazonaws.global.cloudfront.origin-facing managed prefix list. Engage the Shield Response Team through Shield Advanced and protect the ALB while preserving logs.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -23,
            reasoning:
              "WAF reduces layer-7 abuse at the edge. The managed prefix list limits network ingress to CloudFront origin-facing servers, and the secret header distinguishes this distribution from other CloudFront customers. SRT can assist with the active volumetric response.",
          },
          {
            id: "b",
            text: "Make the ALB internal immediately without validating CloudFront connectivity or preserving the active request evidence.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -7,
            reasoning:
              "An internal origin can be a future design, but an unplanned scheme change can cause a full outage and does not by itself tune the edge WAF. Apply reversible origin restrictions during the incident.",
          },
          {
            id: "c",
            text: "Block the two sample IP addresses and leave SQLi in COUNT mode, the rate scope unchanged, and ALB ingress open.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 16,
            reasoning:
              "Sample IP blocking does not handle a distributed attack and leaves both identified paths available.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "What proves the edge design fails closed during the next attack?",
        choices: [
          {
            id: "a",
            text: "Create and test Shield Advanced protections and health checks for CloudFront and the ALB, configure proactive engagement and current SRT contacts, and retain WAF logs centrally. Load-test rate rules in nonproduction, test SQLi payloads are blocked, verify direct ALB requests fail without the secret header, and confirm only the CloudFront origin-facing prefix list can reach port 443.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "Recovery tests edge filtering, origin authentication, network reachability, and response operations separately. Shield health and contact configuration shortens escalation when availability degrades again.",
          },
          {
            id: "b",
            text: "Keep all managed WAF rules in COUNT permanently to avoid false positives and rely on Shield for SQL injection.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 10,
            reasoning:
              "Shield mitigates DDoS; it is not a replacement for application-layer SQLi rules. COUNT observes a request but does not block it.",
          },
          {
            id: "c",
            text: "Require the custom header but leave the ALB security group open to the internet.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "The header is useful but can leak through code, logs, or configuration. Prefix-list restriction supplies an independent network boundary.",
          },
        ],
      },
    ],
    takeaways: [
      "A CloudFront web ACL does not inspect requests sent directly to an internet-facing ALB origin.",
      "Restrict ALB ingress to the CloudFront origin-facing managed prefix list and require a secret custom origin header; either control alone is weaker.",
      "A WAF rule in COUNT records matches but does not block them, and a rate rule protects only requests inside its scope-down statement.",
      "Correlate CloudFront, WAF, and ALB logs to separate edge traffic from direct-origin traffic, then use application and database logs to assess SQLi impact.",
      "Shield Advanced and the Shield Response Team support DDoS response, but WAF tuning and origin access controls remain necessary for layer-7 abuse.",
    ],
  },
  {
    id: "INC-5092",
    title: "EC2 and RDS snapshot sharing used for data exfiltration",
    severity: "CRITICAL",
    domainId: "data-protection",
    services: ["EC2", "RDS", "KMS", "CloudTrail", "AWS Config", "Organizations"],
    summary:
      "A compromised backup operator shared an unencrypted EBS snapshot with account 777788889999 and made an unencrypted manual RDS snapshot publicly restorable. Attempts to publish encrypted snapshots failed because encrypted snapshots cannot be public.",
    initialMeter: 88,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "Records": [
    {
      "eventTime": "2026-04-19T05:41:08Z",
      "eventSource": "ec2.amazonaws.com",
      "eventName": "ModifySnapshotAttribute",
      "awsRegion": "us-west-2",
      "sourceIPAddress": "192.0.2.171",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/backup-operator/manual-export"
      },
      "requestParameters": {
        "snapshotId": "snap-0123456789abcdef0",
        "attributeType": "CREATE_VOLUME_PERMISSION",
        "operationType": "ADD",
        "userIds": ["777788889999"]
      }
    },
    {
      "eventTime": "2026-04-19T05:43:26Z",
      "eventSource": "ec2.amazonaws.com",
      "eventName": "ModifySnapshotAttribute",
      "awsRegion": "us-west-2",
      "sourceIPAddress": "192.0.2.171",
      "requestParameters": {
        "snapshotId": "snap-0fedcba9876543210",
        "attributeType": "CREATE_VOLUME_PERMISSION",
        "operationType": "ADD",
        "groupNames": ["all"]
      },
      "errorCode": "Client.InvalidParameter",
      "errorMessage": "Encrypted snapshots cannot be made public."
    },
    {
      "eventTime": "2026-04-19T05:46:53Z",
      "eventSource": "rds.amazonaws.com",
      "eventName": "ModifyDBSnapshotAttribute",
      "awsRegion": "us-west-2",
      "sourceIPAddress": "192.0.2.171",
      "requestParameters": {
        "dBSnapshotIdentifier": "finance-reporting-manual-2026-04-19",
        "attributeName": "restore",
        "valuesToAdd": ["all"]
      }
    },
    {
      "eventTime": "2026-04-19T05:48:09Z",
      "eventSource": "rds.amazonaws.com",
      "eventName": "ModifyDBSnapshotAttribute",
      "awsRegion": "us-west-2",
      "sourceIPAddress": "192.0.2.171",
      "requestParameters": {
        "dBSnapshotIdentifier": "payments-encrypted-manual-2026-04-19",
        "attributeName": "restore",
        "valuesToAdd": ["all"]
      },
      "errorCode": "InvalidParameterValue",
      "errorMessage": "Encrypted DB snapshots cannot be public."
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "role": "arn:aws:iam::111122223333:role/backup-operator",
  "identityPolicy": {
    "Effect": "Allow",
    "Action": [
      "ec2:ModifySnapshotAttribute",
      "ec2:DescribeSnapshotAttribute",
      "ec2:CopySnapshot",
      "rds:ModifyDBSnapshotAttribute",
      "rds:DescribeDBSnapshotAttributes",
      "rds:CopyDBSnapshot"
    ],
    "Resource": "*"
  },
  "constraints": {
    "permissionsBoundary": "none",
    "scpDenySnapshotSharing": "none",
    "sessionMfa": false
  },
  "kmsFacts": {
    "snap-0fedcba9876543210": {
      "encrypted": true,
      "key": "arn:aws:kms:us-west-2:111122223333:key/aaaa1111-bbbb-2222-cccc-3333dddd4444",
      "publicSharing": "not supported",
      "accountSharing": "requires permission on the customer managed KMS key"
    },
    "payments-encrypted-manual-2026-04-19": {
      "encrypted": true,
      "key": "alias/aws/rds",
      "sharing": "Snapshots encrypted with the default AWS managed RDS key cannot be shared. Copy to a customer managed key before an approved cross-account share."
    }
  }
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "ebsSnapshots": [
    {
      "id": "snap-0123456789abcdef0",
      "sourceVolume": "vol-0abc1111def222233",
      "encrypted": false,
      "sizeGiB": 1200,
      "createVolumePermissions": ["111122223333", "777788889999"],
      "data": "analytics export and application configuration"
    },
    {
      "id": "snap-0fedcba9876543210",
      "encrypted": true,
      "publicAttempt": "failed"
    }
  ],
  "rdsSnapshots": [
    {
      "id": "finance-reporting-manual-2026-04-19",
      "type": "manual",
      "engine": "postgres",
      "encrypted": false,
      "restoreAttribute": ["all"],
      "dataClassification": "confidential"
    },
    {
      "id": "payments-encrypted-manual-2026-04-19",
      "type": "manual",
      "encrypted": true,
      "kmsKey": "alias/aws/rds",
      "publicAttempt": "failed"
    }
  ],
  "exposureChecks": {
    "ebsBlockPublicAccess": "disabled",
    "configEbsSnapshotPublicRestorable": "NON_COMPLIANT history not alarmed",
    "configRdsSnapshotsPublicProhibited": "NON_COMPLIANT history not alarmed"
  },
  "copyStatus": "Sharing or public restore permission creates exposure; available source-account evidence does not yet prove that another account copied either snapshot."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `05:41Z  ModifySnapshotAttribute adds account 777788889999 to createVolumePermission on an unencrypted EBS snapshot.
05:43Z  An attempt to add group all to an encrypted EBS snapshot fails. EBS does not allow encrypted snapshots to be public.
05:46Z  ModifyDBSnapshotAttribute adds all to the restore attribute of an unencrypted manual RDS snapshot, making it publicly restorable.
05:48Z  The same public change against an encrypted RDS snapshot fails. Encrypted DB snapshots cannot be public.
05:52Z  AWS Config records noncompliance, but no EventBridge or Security Hub automation pages the security team.
Unknown  A recipient can copy a shared snapshot into its account. Removing the source permission later does not delete a copy already made.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "Which changes created exposure, and which attempts were blocked by service rules?",
        choices: [
          {
            id: "a",
            text: "Confirm createVolumePermission on snap-0123456789abcdef0 includes 777788889999 and the RDS restore attribute includes all. Record that the encrypted public-sharing attempts failed: encrypted EBS and RDS snapshots cannot be public. Treat successful sharing as exposure while separately proving whether a copy occurred.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -18,
            reasoning:
              "The current attributes establish unauthorized access paths. They do not alone prove data was copied, and failed encrypted-public attempts should not be reported as successful exfiltration.",
          },
          {
            id: "b",
            text: "Report all four snapshots as public because ModifySnapshotAttribute and ModifyDBSnapshotAttribute appeared in CloudTrail.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 12,
            reasoning:
              "Two API calls failed and the EBS success grants one external account rather than the public group. Event outcome and current attributes matter.",
          },
          {
            id: "c",
            text: "Dismiss the successful changes because no network transfer appears in VPC Flow Logs.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -3,
            reasoning:
              "Snapshot sharing is a control-plane path and recipient copies do not traverse the source VPC. Flow Logs are not the validating source.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "How do you determine whether the snapshots were copied or restored?",
        choices: [
          {
            id: "a",
            text: "Inventory EBS createVolumePermission and RDS restore attributes in every region, including other manual snapshots changed by the role. Search organization CloudTrail for CopySnapshot and CopyDBSnapshot in any known recipient accounts, review KMS grants and key policies for encrypted account shares, and escalate to the external account owner or AWS support process for evidence outside the organization.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -17,
            reasoning:
              "Sharing is configured in the source account, but a recipient initiates its own copy. Organization visibility can correlate member accounts; a truly external account requires coordinated investigation.",
          },
          {
            id: "b",
            text: "Assume removing the share proves no recipient ever copied the data.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 13,
            reasoning:
              "Revocation prevents future access to the source snapshot but cannot recall a copy already owned by another account.",
          },
          {
            id: "c",
            text: "Inspect only snapshots in us-west-2 because IAM permissions cannot operate in other regions.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "Snapshot resources are regional, but the role can call enabled regions unless policy conditions constrain it. Search all approved and enabled regions.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "What immediately removes source exposure without overstating what can be recalled?",
        choices: [
          {
            id: "a",
            text: "Deny the backup-operator session from both snapshot-modification APIs and revoke the compromised session. Use ModifySnapshotAttribute with REMOVE for account 777788889999, and ModifyDBSnapshotAttribute with valuesToRemove=[all]. Preserve CloudTrail and attribute evidence, inspect customer-managed KMS grants, and state explicitly that recipient-owned copies require separate containment.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -21,
            reasoning:
              "Removing the attributes closes new restores and copies from the source. Session denial prevents the actor from re-adding them, while the response acknowledges the ownership boundary for existing copies.",
          },
          {
            id: "b",
            text: "Delete the source snapshots immediately and assume all external copies disappear with them.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 17,
            reasoning:
              "Deletion destroys source evidence and recovery material but does not delete a snapshot copied into another account.",
          },
          {
            id: "c",
            text: "Remove the public RDS value all but leave the EBS external-account permission and active role session unchanged.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "This closes one exposure path only. The external EBS share and credential capable of recreating both paths remain.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "Which controls prevent public and unauthorized cross-account snapshot sharing?",
        choices: [
          {
            id: "a",
            text: "Enable EBS Snapshot Block Public Access in block-all-sharing mode, restrict ModifySnapshotAttribute and ModifyDBSnapshotAttribute with SCPs and tightly scoped break-glass roles, and alarm AWS Config findings and CloudTrail changes. Encrypt future snapshots with customer managed KMS keys whose policies name only approved accounts, then test that public changes and an unapproved account share are denied.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -16,
            reasoning:
              "EBS Block Public Access prevents public EBS exposure, while IAM and SCP controls are still needed for named-account sharing and RDS attributes. Customer managed keys add a second authorization boundary to approved encrypted sharing.",
          },
          {
            id: "b",
            text: "Encrypt all snapshots with default AWS managed keys and grant external accounts access to those keys when needed.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 9,
            reasoning:
              "AWS managed keys are not customer-editable for this purpose, and RDS snapshots encrypted with the default AWS managed key cannot be shared. Approved sharing needs a customer managed key and explicit policy.",
          },
          {
            id: "c",
            text: "Enable EBS Snapshot Block Public Access and rely on it to prevent every RDS and named-account share.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "The setting addresses public EBS snapshots. It does not govern RDS snapshot attributes or all explicit EBS account permissions.",
          },
        ],
      },
    ],
    takeaways: [
      "EC2 ModifySnapshotAttribute changes EBS createVolumePermission; RDS ModifyDBSnapshotAttribute changes a manual DB snapshot's restore attribute.",
      "Encrypted EBS and RDS snapshots cannot be public. Approved encrypted cross-account sharing requires supported manual snapshots and customer managed KMS key permissions.",
      "Snapshots encrypted with the default AWS managed RDS key cannot be shared; copy to a customer managed key only for an approved workflow.",
      "Removing a share blocks future source access but cannot recall a snapshot that a recipient already copied into its own account.",
      "Use EBS Snapshot Block Public Access, SCP and IAM restrictions, AWS Config alerts, and KMS key policy as complementary controls.",
    ],
  },
  {
    id: "INC-5207",
    title: "Federated STS session hijack used for Bedrock, Lambda, and GPU abuse",
    severity: "CRITICAL",
    domainId: "threat-detection",
    services: ["IAM", "STS", "Lambda", "Amazon Bedrock", "EC2", "CloudTrail"],
    summary:
      "Temporary credentials from a SAML-federated data-science role were stolen and reused from 192.0.2.88 to invoke Lambda and Amazon Bedrock and launch GPU EC2 instances. The role allowed eight-hour sessions and broad compute permissions.",
    initialMeter: 93,
    tabs: [
      {
        id: "cloudtrail",
        label: "CloudTrail Logs",
        content: `{
  "Records": [
    {
      "eventTime": "2026-04-20T07:31:18Z",
      "eventSource": "sts.amazonaws.com",
      "eventName": "AssumeRoleWithSAML",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "203.0.113.120",
      "requestParameters": {
        "roleArn": "arn:aws:iam::111122223333:role/DataScienceFederated",
        "principalArn": "arn:aws:iam::111122223333:saml-provider/CorpIdP"
      },
      "responseElements": {
        "subject": "data-scientist@example.invalid",
        "audience": "https://signin.aws.amazon.com/saml"
      }
    },
    {
      "eventTime": "2026-04-20T08:04:52Z",
      "eventSource": "lambda.amazonaws.com",
      "eventName": "Invoke",
      "eventCategory": "Data",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "192.0.2.88",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/DataScienceFederated/data-scientist@example.invalid",
        "accessKeyId": "ASIAFEDERATEDSESSIONEXAMPLE"
      },
      "requestParameters": { "functionName": "feature-export", "invocationType": "RequestResponse" }
    },
    {
      "eventTime": "2026-04-20T08:08:11Z",
      "eventSource": "bedrock.amazonaws.com",
      "eventName": "InvokeModel",
      "eventCategory": "Management",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "192.0.2.88",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/DataScienceFederated/data-scientist@example.invalid",
        "accessKeyId": "ASIAFEDERATEDSESSIONEXAMPLE"
      },
      "requestParameters": { "modelId": "example.vendor-model-v1", "contentType": "application/json" }
    },
    {
      "eventTime": "2026-04-20T08:13:39Z",
      "eventSource": "ec2.amazonaws.com",
      "eventName": "RunInstances",
      "awsRegion": "us-west-2",
      "sourceIPAddress": "192.0.2.88",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::111122223333:assumed-role/DataScienceFederated/data-scientist@example.invalid",
        "accessKeyId": "ASIAFEDERATEDSESSIONEXAMPLE"
      },
      "requestParameters": {
        "instanceType": "p4d.24xlarge",
        "minCount": 1,
        "maxCount": 8,
        "subnetId": "subnet-0abc1234def567890",
        "iamInstanceProfile": { "name": "ML-GPU-Worker" }
      },
      "responseElements": { "instancesSet": ["i-001example", "i-002example", "i-003example"] }
    }
  ]
}`,
      },
      {
        id: "iam",
        label: "IAM / Resource Policies",
        content: `{
  "role": {
    "arn": "arn:aws:iam::111122223333:role/DataScienceFederated",
    "maxSessionDurationSeconds": 28800,
    "trustPolicy": {
      "Effect": "Allow",
      "Principal": { "Federated": "arn:aws:iam::111122223333:saml-provider/CorpIdP" },
      "Action": "sts:AssumeRoleWithSAML",
      "Condition": {
        "StringEquals": { "SAML:aud": "https://signin.aws.amazon.com/saml" }
      }
    },
    "missingTrustControls": ["approved data-science group assertion", "shorter session policy", "incident deny for new federation"],
    "permissions": [
      "lambda:InvokeFunction on arn:aws:lambda:us-east-1:111122223333:function:feature-*",
      "bedrock:InvokeModel on *",
      "ec2:RunInstances on *",
      "ec2:CreateTags on *",
      "iam:PassRole on arn:aws:iam::111122223333:role/ML-GPU-Worker"
    ]
  },
  "activeSession": {
    "accessKeyId": "ASIAFEDERATEDSESSIONEXAMPLE",
    "tokenIssueTime": "2026-04-20T07:31:18Z",
    "expiration": "2026-04-20T15:31:18Z",
    "longLivedIamAccessKey": false
  },
  "sessionRevocationState": {
    "inlinePolicyName": "AWSRevokeOlderSessions",
    "presentBeforeContainment": false,
    "mechanism": "The IAM Revoke sessions action creates an inline deny for role sessions issued before the revocation timestamp."
  }
}`,
      },
      {
        id: "infra",
        label: "Infrastructure",
        content: `{
  "lambda": {
    "function": "feature-export",
    "invocationsFromSession": 17,
    "destination": "s3://ml-feature-exports-111122223333/",
    "cloudWatchLogs": "enabled",
    "cloudTrailDataEvents": "enabled"
  },
  "bedrock": {
    "region": "us-east-1",
    "modelInvocationsFromSession": 4860,
    "modelInvocationLogging": "CloudWatch Logs with prompts and responses redacted by incident export",
    "estimatedCostUsd": 1840
  },
  "ec2": {
    "region": "us-west-2",
    "requested": 8,
    "launched": 3,
    "instanceType": "p4d.24xlarge",
    "subnet": "subnet-0abc1234def567890",
    "publicIps": true,
    "state": "running",
    "userDataPreserved": true
  },
  "identityProvider": {
    "subject": "data-scientist@example.invalid",
    "lastInteractiveMfa": "2026-04-20T07:30:52Z",
    "sessionCookieTheftAlert": "high confidence",
    "accountDisabled": false
  },
  "anomaly": "The same ASIA access key moves from 203.0.113.120 to 192.0.2.88 and then calls services never used by this subject in us-west-2."
}`,
      },
      {
        id: "timeline",
        label: "Timeline",
        content: `07:31Z  CorpIdP issues a SAML assertion after MFA, and STS creates an eight-hour DataScienceFederated session from 203.0.113.120.
08:04Z  The same temporary ASIA access key invokes feature-export from 192.0.2.88. MFA at federation time does not bind the copied credentials to the original device.
08:08Z  InvokeModel begins at high frequency. CloudTrail identifies the API and role; Bedrock model invocation logging holds approved prompt and response evidence.
08:13Z  RunInstances requests up to eight p4d.24xlarge instances in us-west-2 with MinCount 1 and passes ML-GPU-Worker. Capacity permits three to launch.
08:18Z  Near-real-time SIEM impossible-travel analytics and EC2 quota automation alert. Cost Anomaly Detection may corroborate spend later; the federated session remains valid until 15:31Z unless policy denies it.
Pending  The IAM role's Revoke sessions action has not yet been used, and the IdP account can still obtain a new SAML assertion.
`,
      },
    ],
    stages: [
      {
        name: "Detect & Validate",
        prompt: "How do you distinguish stolen temporary credentials from legitimate federated work?",
        choices: [
          {
            id: "a",
            text: "Correlate the same ASIA access key and role session across the initial SAML event and later Lambda, Bedrock, and EC2 calls. Validate the source-IP change, new regions and services, GPU scale, IdP cookie-theft alert, and subject baseline. Preserve CloudTrail management and data events and model invocation logs under their approved data-handling rules.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -19,
            reasoning:
              "A temporary key can be replayed until expiration. Session-level correlation proves that the anomalous calls belong to the issued federation session rather than to a newly created IAM access key.",
          },
          {
            id: "b",
            text: "Dismiss the activity because the original SAML login used MFA.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 15,
            reasoning:
              "MFA protects issuance, not every subsequent signed API request. Copied temporary credentials can be replayed without another MFA challenge.",
          },
          {
            id: "c",
            text: "Validate only the cost spike and omit Lambda and Bedrock logs because billing proves the root cause.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -4,
            reasoning:
              "Cost detects abuse but does not show data access, invoked code, prompts, responses, or the precise session path.",
          },
        ],
      },
      {
        name: "Investigate & Assess Blast Radius",
        prompt: "What is the full blast-radius query for this federated session?",
        choices: [
          {
            id: "a",
            text: "Search every region for the access key ID, assumed-role ARN, session issuer, and subject from token issuance through containment. Review Lambda input/output logs, Bedrock invocation metadata and protected content logs, EC2 RunInstances and the instance profile it passed, instance user data without executing it, network egress, and any downstream calls made by ML-GPU-Worker. Check the IdP for additional assertions and sessions for the subject.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -18,
            reasoning:
              "The stolen session spans services and regions, while an EC2 instance profile creates a second credential lineage. IdP review identifies whether the actor can mint replacement sessions after AWS containment.",
          },
          {
            id: "b",
            text: "Inspect us-east-1 only because STS issued the role there.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 13,
            reasoning:
              "STS credentials are not restricted to the issuance region unless policy conditions enforce that. The evidence already shows RunInstances in us-west-2.",
          },
          {
            id: "c",
            text: "Terminate the GPU instances before capturing user data, attached roles, volumes, or egress evidence.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "Stopping compute cost is urgent, but immediate termination can destroy volatile and instance-store evidence. Isolate and stop after preserving the minimum required state.",
          },
        ],
      },
      {
        name: "Contain the Threat",
        prompt: "How do you stop the current session and prevent the compromised user from obtaining another one?",
        choices: [
          {
            id: "a",
            text: "Add emergency explicit denies to DataScienceFederated for Lambda invoke, Bedrock invoke, RunInstances, and PassRole, then use the IAM role Revoke sessions action so it creates the AWSRevokeOlderSessions inline policy for sessions issued before now. Disable the IdP subject and temporarily deny new AssumeRoleWithSAML sessions in the role trust. Isolate and stop the GPU instances after preserving evidence.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -24,
            reasoning:
              "Role permission changes affect active sessions immediately. The IAM revoke action adds a time-based inline deny for older role sessions, while the IdP and trust changes stop the attacker from simply obtaining new temporary credentials.",
          },
          {
            id: "b",
            text: "Try to deactivate ASIAFEDERATEDSESSIONEXAMPLE as an IAM user access key and leave the role trust unchanged.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 17,
            reasoning:
              "ASIA identifies temporary credentials, not a long-lived IAM user key that can be deactivated. Use role policy and session revocation controls, and close new federation.",
          },
          {
            id: "c",
            text: "Reduce MaxSessionDuration and wait until 15:31Z for the already issued session to expire.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -6,
            reasoning:
              "A duration change affects future sessions, not the expiration of credentials already issued. The active session can continue spending and accessing data until denied.",
          },
        ],
      },
      {
        name: "Escalate, Recover & Verify",
        prompt: "What recovery restores federation without recreating the hijack and abuse paths?",
        choices: [
          {
            id: "a",
            text: "Rebuild the role with least-privilege resource and region constraints, a shorter session duration, constrained PassRole, and trusted SAML group or subject attributes in the trust policy. Reset the IdP subject and sessions, require phishing-resistant MFA, and alert on session-key geography and new-service use. Verify the old access key is denied, an unauthorized subject cannot assume the role, and a fresh approved session performs only expected calls; later remove the emergency revoke policy through change control.",
            grade: "OPTIMAL",
            scoreDelta: 25,
            meterDelta: -17,
            reasoning:
              "Recovery limits both who can obtain a session and what that session can do. Negative tests prove the stolen key and unauthorized federation path stay closed, while a positive test avoids leaving the team unable to work.",
          },
          {
            id: "b",
            text: "Delete AWSRevokeOlderSessions immediately and restore the original broad permissions because the old session used MFA.",
            grade: "RISKY",
            scoreDelta: 4,
            meterDelta: 12,
            reasoning:
              "That removes containment before the old credentials expire and restores the exact compute and data paths used in the incident.",
          },
          {
            id: "c",
            text: "Keep the emergency deny forever and make no IdP or trust-policy changes.",
            grade: "PARTIAL",
            scoreDelta: 12,
            meterDelta: -5,
            reasoning:
              "The deny limits AWS impact but leaves the compromised identity and broad issuance path unresolved. Durable recovery uses scoped access and a repaired federation control plane.",
          },
        ],
      },
    ],
    takeaways: [
      "Temporary STS credentials can be replayed without another MFA prompt; correlate the ASIA access key and role session across regions and services.",
      "Role permission changes apply to active sessions. Use explicit denies for immediate containment rather than waiting for temporary credentials to expire.",
      "The IAM role Revoke sessions action creates an AWSRevokeOlderSessions inline policy that denies role sessions issued before its timestamp; it is not an IAM user access-key deactivation.",
      "Stop replacement sessions at the identity provider and role trust in addition to revoking older sessions.",
      "Bedrock model invocation logging, Lambda data events and logs, EC2 user data, and downstream instance-profile calls cover different parts of the blast radius.",
      "Constrain federated roles by approved SAML attributes, session duration, resources, regions, and PassRole targets, then test both denied and allowed paths.",
    ],
  },
];
