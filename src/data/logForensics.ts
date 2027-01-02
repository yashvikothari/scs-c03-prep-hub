import type { LogForensicsDrill } from "../types/content";

export const logForensics: LogForensicsDrill[] = [
  {
    id: "LOG-01",
    title: "Return traffic rejected by a stateless subnet NACL",
    source: "VPC Flow Logs",
    domainId: "infrastructure",
    services: ["Amazon VPC", "VPC Flow Logs", "Network ACLs", "Amazon EC2"],
    difficulty: "INTERMEDIATE",
    prompt:
      "A client at 203.0.113.24 can start a TLS connection to an EC2 web server, but the connection never completes. The two version 2 flow records use the default field order and come from the web server's ENI. Which control is misconfigured, and what traffic must be allowed?",
    log: `2 111122223333 eni-0a1b2c3d4e5f67890 203.0.113.24 10.0.1.25 51514 443 6 10 840 1776042000 1776042060 ACCEPT OK
2 111122223333 eni-0a1b2c3d4e5f67890 10.0.1.25 203.0.113.24 443 51514 6 1 60 1776042000 1776042060 REJECT OK`,
    options: [
      {
        id: "A",
        text: "The subnet NACL's outbound rules reject the server's return packet to client ephemeral port 51514. Add a lower-numbered outbound TCP allow rule for the required client ephemeral-port range and source network.",
        correct: true,
        rationale:
          "The inbound client packet to TCP 443 is accepted, while the reverse packet from TCP 443 to TCP 51514 is rejected. NACLs are stateless, so their outbound rules must explicitly allow the return path.",
      },
      {
        id: "B",
        text: "The security group needs an outbound rule for TCP 51514 because security groups do not track connection state.",
        correct: false,
        rationale:
          "Security groups are stateful. A response to traffic allowed inbound is permitted without a matching outbound ephemeral-port rule; that return-path requirement is characteristic of a NACL.",
      },
      {
        id: "C",
        text: "The route table is missing a route to 203.0.113.24, as shown by log-status REJECT.",
        correct: false,
        rationale:
          "REJECT is the flow-log action produced when a security control rejects traffic. The log-status value is OK, which means the record was captured normally; it is not a route-status field.",
      },
      {
        id: "D",
        text: "The client must use source port 443 so both directions match the web-server ingress rule.",
        correct: false,
        rationale:
          "Clients normally choose an ephemeral source port. The response correctly reverses the tuple, using source port 443 and destination port 51514.",
      },
    ],
    breakdown: [
      {
        field: "interface-id",
        value: "eni-0a1b2c3d4e5f67890",
        meaning: "Both records were observed on the same web-server network interface.",
      },
      {
        field: "srcaddr → dstaddr",
        value: "203.0.113.24 → 10.0.1.25, then 10.0.1.25 → 203.0.113.24",
        meaning: "The second record is the server's return direction, not a second client request.",
      },
      {
        field: "srcport → dstport",
        value: "51514 → 443, then 443 → 51514",
        meaning: "TCP 51514 is the client-selected ephemeral port that must be reachable on the return path.",
      },
      {
        field: "protocol",
        value: "6",
        meaning: "IP protocol 6 is TCP.",
      },
      {
        field: "action",
        value: "ACCEPT, then REJECT",
        meaning: "The request passed a VPC traffic filter, but the response did not.",
      },
      {
        field: "log-status",
        value: "OK",
        meaning: "Flow-log collection completed normally; the rejection is traffic disposition, not a logging error.",
      },
    ],
    rootCause:
      "The subnet's stateless NACL allows inbound TCP 443 but lacks a matching outbound allow for the client's ephemeral destination port 51514, so the server's SYN-ACK or response is rejected.",
    remediation:
      "After checking rule-number precedence, run `aws ec2 create-network-acl-entry --network-acl-id acl-0123456789abcdef0 --egress --rule-number 120 --protocol 6 --port-range From=1024,To=65535 --cidr-block 203.0.113.0/24 --rule-action allow` (narrow the CIDR and ephemeral range to the real client population), then retest and confirm both directions are ACCEPT.",
    examTip:
      "For default version 2 records, read the five-tuple in order and then action. Security groups are stateful; NACLs require explicit request and return-path rules, and the lowest matching NACL rule number wins.",
  },
  {
    id: "LOG-02",
    title: "Accepted high-volume egress from a compromised workload",
    source: "VPC Flow Logs",
    domainId: "threat-detection",
    services: ["Amazon VPC", "VPC Flow Logs", "Amazon EC2", "NAT Gateway"],
    difficulty: "ADVANCED",
    prompt:
      "An object-access alert shows that 708 MiB of restricted data was read immediately before this one-minute flow. Asset inventory maps eni-02fedcba987654321 and 10.0.7.23 to instance i-0123abc456def7890 (batch-worker-03). The subnet uses a NAT gateway. Which endpoint should responders contain first, and what does the flow prove?",
    log: `2 222233334444 eni-02fedcba987654321 10.0.7.23 198.51.100.77 49822 443 6 8021 742891322 1776128400 1776128460 ACCEPT OK
2 222233334444 eni-02fedcba987654321 198.51.100.77 10.0.7.23 443 49822 6 642 103882 1776128400 1776128460 ACCEPT OK`,
    options: [
      {
        id: "A",
        text: "Contain batch-worker-03 by quarantining eni-02fedcba987654321. Its private address initiated an accepted TLS flow to 198.51.100.77 and sent about 743 MB; the correlated object event supports exfiltration, although flow logs cannot show payload content.",
        correct: true,
        rationale:
          "The first record's source tuple identifies the originating workload before NAT translation, and its byte count is overwhelmingly outbound. ACCEPT confirms that VPC controls allowed the flow, not that it was benign.",
      },
      {
        id: "B",
        text: "Contain 198.51.100.77 as the compromised AWS instance because it returned 103,882 bytes to 10.0.7.23.",
        correct: false,
        rationale:
          "198.51.100.77 is the external peer. The large first record originates at private address 10.0.7.23 on the known workload ENI.",
      },
      {
        id: "C",
        text: "Contain only the NAT gateway because all private instances behind it are indistinguishable in flow logs.",
        correct: false,
        rationale:
          "This log was collected on the workload ENI, so it retains the originating private address and interface. Replacing or blocking the NAT gateway would disrupt unrelated workloads and would not remediate the compromised instance.",
      },
      {
        id: "D",
        text: "No containment is justified because ACCEPT means AWS inspected and approved the transferred content.",
        correct: false,
        rationale:
          "ACCEPT only means the packet passed the applicable security group and NACL checks. VPC Flow Logs do not inspect TLS content or classify business intent.",
      },
    ],
    breakdown: [
      {
        field: "interface-id",
        value: "eni-02fedcba987654321",
        meaning: "Inventory ties the observed interface directly to batch-worker-03.",
      },
      {
        field: "srcaddr",
        value: "10.0.7.23",
        meaning: "At the workload ENI, this is the private source before the NAT gateway translates it.",
      },
      {
        field: "dstaddr:dstport",
        value: "198.51.100.77:443",
        meaning: "The workload opened TLS traffic to an external RFC 5737 test address.",
      },
      {
        field: "packets / bytes",
        value: "8,021 / 742,891,322 outbound",
        meaning: "The direction and volume are consistent with a large upload; the reverse flow is much smaller.",
      },
      {
        field: "action",
        value: "ACCEPT",
        meaning: "The configured VPC controls permitted the egress.",
      },
      {
        field: "log-status",
        value: "OK",
        meaning: "The record is complete for this aggregation interval rather than NODATA or SKIPDATA.",
      },
    ],
    rootCause:
      "The compromised batch-worker-03 workload initiated an allowed, high-volume TLS egress session from 10.0.7.23 to 198.51.100.77; correlated object access establishes the data source, while the flow log establishes origin, destination, direction, and volume rather than payload contents.",
    remediation:
      "Preserve volatile evidence, then isolate the source ENI with `aws ec2 modify-network-interface-attribute --network-interface-id eni-02fedcba987654321 --groups sg-0a1b2c3d4e5f67890`. Revoke the instance role's active sessions, block 198.51.100.77 at the egress control, and search for the same destination across flow logs.",
    examTip:
      "Choose the observation point before interpreting NAT traffic. A workload-ENI record identifies the private origin; a NAT-gateway ENI or internet-side record can show translated addresses. ACCEPT says only that network policy allowed the packets.",
  },
  {
    id: "LOG-03",
    title: "CloudTrail and GuardDuty defenses disabled by one role session",
    source: "CloudTrail",
    domainId: "logging-monitoring",
    services: ["AWS CloudTrail", "Amazon GuardDuty", "AWS IAM", "AWS STS"],
    difficulty: "ADVANCED",
    prompt:
      "An organization trail in a separate log-archive account captured these management events. Identify the actor correlation and the security impact of the sequence.",
    log: `{
  "Records": [
    {
      "eventVersion": "1.10",
      "eventTime": "2026-04-14T02:11:08Z",
      "eventSource": "cloudtrail.amazonaws.com",
      "eventName": "StopLogging",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "198.51.100.44",
      "userAgent": "aws-cli/2.17.4",
      "userIdentity": {
        "type": "AssumedRole",
        "principalId": "AROASYNTHSECOPS01:breakglass-17",
        "arn": "arn:aws:sts::333344445555:assumed-role/SecurityBreakGlass/breakglass-17",
        "accountId": "333344445555",
        "sessionContext": {
          "sessionIssuer": {
            "type": "Role",
            "arn": "arn:aws:iam::333344445555:role/SecurityBreakGlass",
            "userName": "SecurityBreakGlass"
          },
          "attributes": {
            "creationDate": "2026-04-14T02:06:51Z",
            "mfaAuthenticated": "false"
          }
        }
      },
      "requestParameters": { "name": "member-security-trail" },
      "responseElements": null,
      "requestID": "11111111-aaaa-4444-8888-111111111111",
      "managementEvent": true
    },
    {
      "eventVersion": "1.10",
      "eventTime": "2026-04-14T02:12:19Z",
      "eventSource": "guardduty.amazonaws.com",
      "eventName": "UpdateDetector",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "198.51.100.44",
      "userAgent": "aws-cli/2.17.4",
      "userIdentity": {
        "type": "AssumedRole",
        "principalId": "AROASYNTHSECOPS01:breakglass-17",
        "arn": "arn:aws:sts::333344445555:assumed-role/SecurityBreakGlass/breakglass-17",
        "accountId": "333344445555"
      },
      "requestParameters": {
        "detectorId": "12abc34d567e8fa901bc2d34e567890f",
        "enable": false
      },
      "responseElements": null,
      "requestID": "22222222-bbbb-4444-8888-222222222222",
      "managementEvent": true
    },
    {
      "eventVersion": "1.10",
      "eventTime": "2026-04-14T02:13:02Z",
      "eventSource": "guardduty.amazonaws.com",
      "eventName": "DeleteDetector",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "198.51.100.44",
      "userAgent": "aws-cli/2.17.4",
      "userIdentity": {
        "type": "AssumedRole",
        "principalId": "AROASYNTHSECOPS01:breakglass-17",
        "arn": "arn:aws:sts::333344445555:assumed-role/SecurityBreakGlass/breakglass-17",
        "accountId": "333344445555"
      },
      "requestParameters": { "detectorId": "12abc34d567e8fa901bc2d34e567890f" },
      "responseElements": null,
      "requestID": "33333333-cccc-4444-8888-333333333333",
      "managementEvent": true
    }
  ]
}`,
    options: [
      {
        id: "A",
        text: "The same SecurityBreakGlass role session from 198.51.100.44 stopped trail delivery, disabled the GuardDuty detector, and then deleted it. Treat this as coordinated defense evasion and contain that session immediately.",
        correct: true,
        rationale:
          "The assumed-role ARN, principalId session suffix, source IP, user agent, account, region, and tight timestamps all correlate. The API names and request parameters show loss of both logging delivery and GuardDuty detection.",
      },
      {
        id: "B",
        text: "Three unrelated administrators performed routine maintenance because each event has a different requestID.",
        correct: false,
        rationale:
          "A request ID identifies an API request, not a person or session. The identity and network fields are identical across the three events.",
      },
      {
        id: "C",
        text: "Only GuardDuty finding publication was paused; the detector and its configuration remain intact after DeleteDetector.",
        correct: false,
        rationale:
          "UpdateDetector with enable=false disables monitoring, and DeleteDetector removes the detector. Re-enabling a deleted detector requires creating and configuring a detector again.",
      },
      {
        id: "D",
        text: "StopLogging deleted previously delivered CloudTrail objects, so the log-archive account has no usable evidence.",
        correct: false,
        rationale:
          "StopLogging stops new delivery for that trail; it does not delete existing S3 objects. A separately controlled organization trail can preserve the very event that attempted to suppress logging.",
      },
    ],
    breakdown: [
      {
        field: "userIdentity.arn",
        value: "arn:aws:sts::333344445555:assumed-role/SecurityBreakGlass/breakglass-17",
        meaning: "All events were made by the same assumed-role session.",
      },
      {
        field: "sourceIPAddress",
        value: "198.51.100.44",
        meaning: "The identical external source strengthens the session correlation.",
      },
      {
        field: "eventName",
        value: "StopLogging → UpdateDetector → DeleteDetector",
        meaning: "The ordered APIs suppress CloudTrail delivery and then GuardDuty monitoring.",
      },
      {
        field: "requestParameters.enable",
        value: "false",
        meaning: "The UpdateDetector call explicitly disabled the detector before deletion.",
      },
      {
        field: "mfaAuthenticated",
        value: "false",
        meaning: "The role session was not established with MFA according to the recorded session attributes.",
      },
      {
        field: "eventTime",
        value: "02:11:08Z–02:13:02Z",
        meaning: "The actions occurred within 114 seconds, consistent with one scripted sequence.",
      },
    ],
    rootCause:
      "A non-MFA SecurityBreakGlass session from 198.51.100.44 used authorized management APIs for coordinated defense evasion: it stopped the trail and disabled and deleted the regional GuardDuty detector.",
    remediation:
      "Deny and revoke the compromised role session, preserve the log-archive evidence, and immediately run `aws cloudtrail start-logging --name member-security-trail`. Because the detector was deleted, recreate it with `aws guardduty create-detector --enable --finding-publishing-frequency FIFTEEN_MINUTES --region us-east-1`, then enroll the account under the GuardDuty delegated administrator and restore publishing destinations and protection plans. A member managed through Organizations cannot disable its own detector.",
    examTip:
      "Correlate CloudTrail activity by role session ARN or principalId, source IP, and time—not requestID. Put organization logs in a separately administered account so StopLogging in a workload account cannot erase already delivered evidence.",
  },
  {
    id: "LOG-04",
    title: "Overbroad IRSA trust grants a development pod production secrets",
    source: "CloudTrail",
    domainId: "iam",
    services: ["Amazon EKS", "AWS IAM", "AWS STS", "AWS Secrets Manager", "AWS CloudTrail"],
    difficulty: "ADVANCED",
    prompt:
      "Decode the trust-policy condition in the first event, then correlate the web-identity subject with the role session that read the secret. Which Kubernetes identity crossed the intended trust boundary?",
    log: `{
  "Records": [
    {
      "eventVersion": "1.10",
      "eventTime": "2026-04-15T08:54:03Z",
      "eventSource": "iam.amazonaws.com",
      "eventName": "UpdateAssumeRolePolicy",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "192.0.2.10",
      "userIdentity": {
        "type": "AssumedRole",
        "arn": "arn:aws:sts::444455556666:assumed-role/PlatformAdmin/change-8421",
        "accountId": "444455556666"
      },
      "requestParameters": {
        "roleName": "prod-secrets-reader",
        "policyDocument": "%7B%22Version%22%3A%222012-10-17%22%2C%22Statement%22%3A%5B%7B%22Effect%22%3A%22Allow%22%2C%22Principal%22%3A%7B%22Federated%22%3A%22arn%3Aaws%3Aiam%3A%3A444455556666%3Aoidc-provider%2Foidc.eks.us-east-1.amazonaws.com%2Fid%2FEXAMPLE%22%7D%2C%22Action%22%3A%22sts%3AAssumeRoleWithWebIdentity%22%2C%22Condition%22%3A%7B%22StringEquals%22%3A%7B%22oidc.eks.us-east-1.amazonaws.com%2Fid%2FEXAMPLE%3Aaud%22%3A%22sts.amazonaws.com%22%7D%2C%22StringLike%22%3A%7B%22oidc.eks.us-east-1.amazonaws.com%2Fid%2FEXAMPLE%3Asub%22%3A%22system%3Aserviceaccount%3A%2A%3A%2A%22%7D%7D%7D%5D%7D"
      },
      "responseElements": null,
      "managementEvent": true
    },
    {
      "eventVersion": "1.10",
      "eventTime": "2026-04-15T09:14:22Z",
      "eventSource": "sts.amazonaws.com",
      "eventName": "AssumeRoleWithWebIdentity",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "10.42.18.63",
      "userAgent": "aws-sdk-go-v2/1.30.3 os/linux lang/go#1.22.5",
      "userIdentity": {
        "type": "WebIdentityUser",
        "principalId": "oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE:sts.amazonaws.com:system:serviceaccount:dev:reporter",
        "userName": "system:serviceaccount:dev:reporter",
        "identityProvider": "arn:aws:iam::444455556666:oidc-provider/oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE"
      },
      "requestParameters": {
        "roleArn": "arn:aws:iam::444455556666:role/prod-secrets-reader",
        "roleSessionName": "reporter-pod-7f9c6",
        "durationSeconds": 3600
      },
      "responseElements": {
        "subjectFromWebIdentityToken": "system:serviceaccount:dev:reporter",
        "audience": "sts.amazonaws.com",
        "provider": "arn:aws:iam::444455556666:oidc-provider/oidc.eks.us-east-1.amazonaws.com/id/EXAMPLE",
        "assumedRoleUser": {
          "assumedRoleId": "AROASYNTHPRODREAD:reporter-pod-7f9c6",
          "arn": "arn:aws:sts::444455556666:assumed-role/prod-secrets-reader/reporter-pod-7f9c6"
        }
      },
      "managementEvent": true
    },
    {
      "eventVersion": "1.10",
      "eventTime": "2026-04-15T09:14:29Z",
      "eventSource": "secretsmanager.amazonaws.com",
      "eventName": "GetSecretValue",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "10.42.18.63",
      "userAgent": "aws-sdk-go-v2/1.30.3 os/linux lang/go#1.22.5",
      "userIdentity": {
        "type": "AssumedRole",
        "principalId": "AROASYNTHPRODREAD:reporter-pod-7f9c6",
        "arn": "arn:aws:sts::444455556666:assumed-role/prod-secrets-reader/reporter-pod-7f9c6",
        "accountId": "444455556666",
        "sessionContext": {
          "sessionIssuer": {
            "type": "Role",
            "arn": "arn:aws:iam::444455556666:role/prod-secrets-reader",
            "userName": "prod-secrets-reader"
          }
        }
      },
      "requestParameters": {
        "secretId": "arn:aws:secretsmanager:us-east-1:444455556666:secret:prod/payments/db-AbCdEf",
        "versionStage": "AWSCURRENT"
      },
      "responseElements": null,
      "managementEvent": true
    }
  ]
}`,
    options: [
      {
        id: "A",
        text: "The Kubernetes service account dev/reporter assumed prod-secrets-reader and read the production secret. The trust policy's sub pattern system:serviceaccount:*:* allows every namespace and service account from that OIDC provider instead of one intended identity.",
        correct: true,
        rationale:
          "subjectFromWebIdentityToken gives the authoritative Kubernetes sub. The subsequent assumedRoleId and session name match the GetSecretValue principal, while the decoded StringLike wildcard is the overbroad trust condition.",
      },
      {
        id: "B",
        text: "The service account is prod/prod-secrets-reader because the IAM role name determines the Kubernetes namespace and service-account name.",
        correct: false,
        rationale:
          "An IAM role name does not define the token subject. IRSA identity comes from the OIDC token's sub claim, here system:serviceaccount:dev:reporter.",
      },
      {
        id: "C",
        text: "PlatformAdmin read the secret because it updated the trust policy twenty minutes earlier.",
        correct: false,
        rationale:
          "PlatformAdmin created the authorization weakness, but GetSecretValue was called by the prod-secrets-reader session issued to the web identity.",
      },
      {
        id: "D",
        text: "The aud condition alone restricts the role to the intended Kubernetes service account.",
        correct: false,
        rationale:
          "aud=sts.amazonaws.com validates the token audience. It does not identify a namespace or service account; the sub condition must do that.",
      },
    ],
    breakdown: [
      {
        field: "decoded trust sub condition",
        value: "system:serviceaccount:*:*",
        meaning: "StringLike wildcards permit every service account in every namespace for this cluster issuer.",
      },
      {
        field: "responseElements.subjectFromWebIdentityToken",
        value: "system:serviceaccount:dev:reporter",
        meaning: "The token belongs to service account reporter in namespace dev.",
      },
      {
        field: "requestParameters.roleArn",
        value: "arn:aws:iam::444455556666:role/prod-secrets-reader",
        meaning: "This is the IAM role the pod requested through IRSA.",
      },
      {
        field: "responseElements.audience",
        value: "sts.amazonaws.com",
        meaning: "The OIDC token had the expected STS audience, but that does not constrain its Kubernetes subject.",
      },
      {
        field: "assumedRoleId / principalId",
        value: "AROASYNTHPRODREAD:reporter-pod-7f9c6",
        meaning: "The shared value links the STS issuance to the Secrets Manager call.",
      },
      {
        field: "requestParameters.secretId",
        value: "prod/payments/db-AbCdEf",
        meaning: "The overprivileged role session requested the current production database secret.",
      },
    ],
    rootCause:
      "The prod-secrets-reader trust policy used StringLike sub=system:serviceaccount:*:*, so the dev namespace's reporter service account could obtain a production role session and call GetSecretValue.",
    remediation:
      "Replace the wildcard trust with exact `StringEquals` conditions for aud=sts.amazonaws.com and sub=system:serviceaccount:payments:invoice-reader using `aws iam update-assume-role-policy --role-name prod-secrets-reader --policy-document file://exact-irsa-trust.json`. Quarantine the dev/reporter pod, revoke older role sessions with a temporary TokenIssueTime deny, and rotate the exposed secret.",
    examTip:
      "For IRSA, read the token's sub as system:serviceaccount:<namespace>:<service-account>. The OIDC provider and aud establish issuer and audience; only a tightly scoped sub binds the role to the intended workload.",
  },
  {
    id: "LOG-05",
    title: "EC2 instance-profile credentials used outside AWS",
    source: "GuardDuty",
    domainId: "threat-detection",
    services: ["Amazon GuardDuty", "Amazon EC2", "AWS IAM", "Amazon S3"],
    difficulty: "ADVANCED",
    prompt:
      "GuardDuty generated this finding while the instance was still running. What has GuardDuty established, and which containment actions address both the workload and already issued temporary credentials?",
    log: `{
  "schemaVersion": "2.0",
  "accountId": "555566667777",
  "region": "us-west-2",
  "partition": "aws",
  "id": "4f6a8c0e2b4d6f8091a3c5e7f9b1d3a5",
  "arn": "arn:aws:guardduty:us-west-2:555566667777:detector/98abc76d54e3210f98abc76d54e3210f/finding/4f6a8c0e2b4d6f8091a3c5e7f9b1d3a5",
  "type": "UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS",
  "resource": {
    "resourceType": "AccessKey",
    "accessKeyDetails": {
      "accessKeyId": "ASIAFAKE000000000001",
      "principalId": "AROASYNTHAPPNODE:i-0abc123def4567890",
      "userName": "app-node-role",
      "userType": "AssumedRole"
    },
    "instanceDetails": {
      "instanceId": "i-0abc123def4567890",
      "instanceType": "m6i.large",
      "instanceState": "running",
      "availabilityZone": "us-west-2b",
      "iamInstanceProfile": {
        "arn": "arn:aws:iam::555566667777:instance-profile/app-node-profile",
        "id": "AIPASYNTHAPPNODE01"
      },
      "networkInterfaces": [
        {
          "networkInterfaceId": "eni-0555aaaabbbbccccd",
          "privateIpAddress": "10.20.4.19",
          "subnetId": "subnet-0123456789abcdef0",
          "vpcId": "vpc-0123456789abcdef0"
        }
      ]
    }
  },
  "service": {
    "serviceName": "guardduty",
    "detectorId": "98abc76d54e3210f98abc76d54e3210f",
    "action": {
      "actionType": "AWS_API_CALL",
      "awsApiCallAction": {
        "api": "GetObject",
        "serviceName": "s3.amazonaws.com",
        "callerType": "Remote IP",
        "remoteIpDetails": {
          "ipAddressV4": "203.0.113.91",
          "organization": {
            "asn": 64500,
            "asnOrg": "Example Transit",
            "isp": "Example ISP",
            "org": "Example Network"
          },
          "country": { "countryCode": "ZZ", "countryName": "Synthetic" },
          "city": { "cityName": "Example City" }
        },
        "affectedResources": {
          "AWS::S3::Bucket": "example-private-artifacts"
        }
      }
    },
    "resourceRole": "TARGET",
    "eventFirstSeen": "2026-04-16T03:40:12.000Z",
    "eventLastSeen": "2026-04-16T03:44:51.000Z",
    "archived": false,
    "count": 6
  },
  "severity": 8.2,
  "createdAt": "2026-04-16T03:46:05.000Z",
  "updatedAt": "2026-04-16T03:46:05.000Z",
  "title": "EC2 instance credentials were used outside AWS.",
  "description": "Credentials issued to i-0abc123def4567890 were used from 203.0.113.91 to call Amazon S3 APIs."
}`,
    options: [
      {
        id: "A",
        text: "Temporary credentials for app-node-role that GuardDuty associated with i-0abc123def4567890 were used from 203.0.113.91 outside AWS. Quarantine the instance ENI and revoke sessions issued before containment; merely detaching the profile is insufficient.",
        correct: true,
        rationale:
          "The finding maps the assumed-role principal to the instance profile and records repeated S3 API use from an external IP. Existing STS credentials can remain usable until expiration unless policy explicitly denies older sessions.",
      },
      {
        id: "B",
        text: "The instance's static IAM user password was used externally, so resetting the EC2 operating-system password fully contains the event.",
        correct: false,
        rationale:
          "The userType is AssumedRole and the access key prefix is for temporary credentials. An EC2 OS password does not revoke AWS API credentials.",
      },
      {
        id: "C",
        text: "GuardDuty proves that the S3 GetObject payload contained malware, so delete the bucket before investigating the instance.",
        correct: false,
        rationale:
          "The finding identifies anomalous credential use; it does not inspect object payloads. Deleting evidence is destructive and does not revoke the credentials.",
      },
      {
        id: "D",
        text: "Because the instance is still running, the external call must be legitimate NAT egress from that instance.",
        correct: false,
        rationale:
          "This finding type is raised when EC2-issued credentials are observed from an IP outside AWS, not merely from the instance through ordinary AWS network paths. The running state increases containment urgency.",
      },
    ],
    breakdown: [
      {
        field: "type",
        value: "UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS",
        meaning: "GuardDuty detected EC2-origin temporary credentials being used from outside AWS.",
      },
      {
        field: "resource.accessKeyDetails.userName",
        value: "app-node-role",
        meaning: "This instance role authorized the observed API calls.",
      },
      {
        field: "resource.instanceDetails.instanceId",
        value: "i-0abc123def4567890",
        meaning: "GuardDuty associated credential issuance with this EC2 instance.",
      },
      {
        field: "remoteIpDetails.ipAddressV4",
        value: "203.0.113.91",
        meaning: "The credentials were exercised from the external source reported in the finding.",
      },
      {
        field: "action / api",
        value: "AWS_API_CALL / GetObject",
        meaning: "The stolen session called the S3 GetObject API.",
      },
      {
        field: "count",
        value: "6",
        meaning: "GuardDuty aggregated six related observations in the finding window.",
      },
    ],
    rootCause:
      "Temporary credentials issued through app-node-profile to app-node-role on i-0abc123def4567890 were exfiltrated and then used from 203.0.113.91 outside AWS. The finding proves credential misuse, but the extraction path still requires instance forensics.",
    remediation:
      "Snapshot evidence and isolate the workload with `aws ec2 modify-network-interface-attribute --network-interface-id eni-0555aaaabbbbccccd --groups sg-0b1c2d3e4f5a67890`. Immediately attach a temporary explicit deny to app-node-role for sessions with aws:TokenIssueTime before the containment timestamp (the IAM console's Revoke sessions action builds this control), then replace the instance and investigate IMDS and application access paths.",
    examTip:
      "Removing an instance profile stops new role credentials but does not instantly invalidate credentials already issued. Pair instance isolation with session revocation or a time-bounded explicit deny, and preserve the instance for root-cause analysis.",
  },
  {
    id: "LOG-06",
    title: "Successful anomalous S3 object download",
    source: "S3 Server Access",
    domainId: "data-protection",
    services: ["Amazon S3", "S3 Server Access Logging", "AWS IAM"],
    difficulty: "INTERMEDIATE",
    prompt:
      "The bucket's normal exports use VPC endpoints, but this server access record has an external remote IP. Determine whether the sensitive object was successfully read and identify the authenticated requester.",
    log: `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa example-sensitive-bucket [17/Apr/2026:01:22:33 +0000] 192.0.2.84 arn:aws:iam::666677778888:user/legacy-report-export 7F4A9C2D1E6B3A80 REST.GET.OBJECT finance/2026/payroll.csv "GET /finance/2026/payroll.csv HTTP/1.1" 200 - 4832017 4832017 92 88 "-" "aws-cli/2.17.3 md/Botocore#1.35.3" - nG4qSyntheticHostId6sKQp0yXv9rT2mL8aBcDeFgHiJkLmNoPqRsTuVwXyZ0= SigV4 ECDHE-RSA-AES128-GCM-SHA256 AuthHeader example-sensitive-bucket.s3.us-east-1.amazonaws.com TLSv1.2 - -`,
    options: [
      {
        id: "A",
        text: "IAM user legacy-report-export successfully downloaded finance/2026/payroll.csv from 192.0.2.84; HTTP 200 and 4,832,017 bytes sent show a completed authenticated GetObject response.",
        correct: true,
        rationale:
          "Requester is an IAM ARN, operation is REST.GET.OBJECT, status is 200, error code is '-', and bytes sent equals object size. Together these fields show a successful full-object read.",
      },
      {
        id: "B",
        text: "The request was denied because '-' in the error-code field means AccessDenied.",
        correct: false,
        rationale:
          "A dash means no error value was recorded. An authorization failure would normally show a 403 status and an error such as AccessDenied.",
      },
      {
        id: "C",
        text: "REST.GET.OBJECT means the user uploaded a new payroll.csv object with 4,832,017 request bytes.",
        correct: false,
        rationale:
          "GET is a read operation. In this position, bytes sent records response bytes delivered by S3 to the requester.",
      },
      {
        id: "D",
        text: "The 64-character first field identifies legacy-report-export as the requester, while the requester field is the bucket owner.",
        correct: false,
        rationale:
          "The first field is the bucket owner's canonical ID. The explicit IAM ARN in the requester field identifies who authenticated the request.",
      },
    ],
    breakdown: [
      {
        field: "bucket",
        value: "example-sensitive-bucket",
        meaning: "This is the bucket that served the logged request.",
      },
      {
        field: "remote IP",
        value: "192.0.2.84",
        meaning: "The request arrived from an external RFC 5737 test address rather than the expected VPC endpoint path.",
      },
      {
        field: "requester",
        value: "arn:aws:iam::666677778888:user/legacy-report-export",
        meaning: "An authenticated IAM user authorized the operation.",
      },
      {
        field: "operation",
        value: "REST.GET.OBJECT",
        meaning: "S3 processed an object read.",
      },
      {
        field: "key",
        value: "finance/2026/payroll.csv",
        meaning: "This is the sensitive object requested.",
      },
      {
        field: "HTTP status / error",
        value: "200 / -",
        meaning: "The request succeeded without an S3 error code.",
      },
      {
        field: "bytes sent / object size",
        value: "4,832,017 / 4,832,017",
        meaning: "S3 returned the entire object in the response.",
      },
      {
        field: "authentication type",
        value: "AuthHeader",
        meaning: "The request used header-based Signature Version 4 authentication, not anonymous access.",
      },
    ],
    rootCause:
      "The legacy-report-export IAM user retained permission to read the payroll key and used that authorization from anomalous external address 192.0.2.84, resulting in a successful full-object GetObject response.",
    remediation:
      "Apply an immediate explicit deny with `aws iam put-user-policy --user-name legacy-report-export --policy-name IncidentDenySensitiveS3 --policy-document file://incident-deny-sensitive-s3.json`, then use CloudTrail S3 data events to identify and inactivate the user's active access key, assess every key read by the identity, and restrict future bucket access to approved VPC endpoints.",
    examTip:
      "In S3 server access logs, read requester, operation, key, status, error code, and bytes together. Delivery is best effort, so use CloudTrail data events for API-level correlation rather than treating one access-log line as a complete timeline.",
  },
  {
    id: "LOG-07",
    title: "SQL injection probe reaches an ALB target",
    source: "ALB Access",
    domainId: "infrastructure",
    services: ["Application Load Balancer", "AWS WAF", "Amazon EC2", "VPC Flow Logs"],
    difficulty: "ADVANCED",
    prompt:
      "Interpret the ALB and target status fields and the three processing-time fields. Does this line prove a direct-to-origin request or a successful SQL injection?",
    log: `https 2026-04-18T06:41:12.345678Z app/prod-api/50dc6c495c0c9188 203.0.113.73:53118 10.0.3.17:8080 0.001 3.742 0.000 500 500 412 981 "GET https://api.example.test:443/search?q=%27%20UNION%20SELECT%20password%20FROM%20users-- HTTP/1.1" "sqlmap/1.8.4" ECDHE-RSA-AES128-GCM-SHA256 TLSv1.2 arn:aws:elasticloadbalancing:us-east-1:777788889999:targetgroup/prod-api/6d0ecf831eec9f09 "Root=1-661f4e08-0123456789abcdef01234567" "api.example.test" "arn:aws:acm:us-east-1:777788889999:certificate/11111111-2222-3333-4444-555555555555" 1 2026-04-18T06:41:12.344000Z "forward" "-" "-" "10.0.3.17:8080" "500" "-" "-"`,
    options: [
      {
        id: "A",
        text: "The ALB forwarded a SQLi-shaped request from 203.0.113.73 to 10.0.3.17:8080. The target returned 500 after 3.742 seconds; ALB queuing and response handling were negligible. This proves neither successful data extraction nor direct-origin access.",
        correct: true,
        rationale:
          "target_status_code is 500 and target_processing_time dominates, so the backend produced the error after handling the forwarded request. An ALB access record necessarily describes traffic through the ALB; direct-origin traffic requires other evidence.",
      },
      {
        id: "B",
        text: "The ALB itself rejected the request before selecting a target because request_processing_time is 0.001 seconds.",
        correct: false,
        rationale:
          "A target address, target processing time, target status code, and forward action are present. Those fields show that the request reached a target.",
      },
      {
        id: "C",
        text: "The 500 target status proves the UNION SELECT returned database passwords to the client.",
        correct: false,
        rationale:
          "A SQLi-shaped input and server error justify investigation, but the log contains no response body or proof that the query executed or returned data.",
      },
      {
        id: "D",
        text: "The private target address proves the client bypassed the ALB and connected directly to 10.0.3.17.",
        correct: false,
        rationale:
          "The target field records where the ALB forwarded the request. It does not expose a direct client-to-target path; VPC Flow Logs, target logs, and security-group rules are needed to test for bypass.",
      },
    ],
    breakdown: [
      {
        field: "client:port",
        value: "203.0.113.73:53118",
        meaning: "This is the client endpoint observed by the ALB.",
      },
      {
        field: "target:port",
        value: "10.0.3.17:8080",
        meaning: "The ALB selected this private backend target.",
      },
      {
        field: "request_processing_time",
        value: "0.001 seconds",
        meaning: "The ALB spent about one millisecond receiving and preparing the request before dispatch.",
      },
      {
        field: "target_processing_time",
        value: "3.742 seconds",
        meaning: "Most latency occurred while the backend processed the request.",
      },
      {
        field: "response_processing_time",
        value: "0.000 seconds",
        meaning: "The ALB added negligible time while sending the target response to the client.",
      },
      {
        field: "elb_status_code / target_status_code",
        value: "500 / 500",
        meaning: "The target supplied the 500 response and the ALB relayed it.",
      },
      {
        field: "request",
        value: "GET /search?q=' UNION SELECT password FROM users--",
        meaning: "The decoded query is a SQL injection probe, but the access log does not establish exploit success.",
      },
    ],
    rootCause:
      "A SQL injection probe was not blocked before the ALB forwarded it to the application; target 10.0.3.17 spent 3.742 seconds processing it and returned HTTP 500. The record does not prove successful injection or a direct-origin bypass.",
    remediation:
      "Inspect the matching application trace, enable an appropriately scoped AWS WAF SQL injection rule, and remove any public target ingress with `aws ec2 revoke-security-group-ingress --group-id sg-0c1d2e3f4a5b67890 --protocol tcp --port 8080 --cidr 0.0.0.0/0`; then allow port 8080 only from the ALB security group and verify bypass attempts in VPC Flow Logs.",
    examTip:
      "ALB timing order is request, target, response. A target status of '-' often means no target response was obtained; a numeric target status plus a forward action shows backend involvement. ALB logs cannot record requests that bypass the ALB.",
  },
  {
    id: "LOG-08",
    title: "Managed WAF body-size rule blocks an oversized request",
    source: "AWS WAF",
    domainId: "infrastructure",
    services: ["AWS WAF", "Application Load Balancer", "AWS Managed Rules"],
    difficulty: "ADVANCED",
    prompt:
      "Determine which rule terminated evaluation and explain what the label and oversizeFields do—and do not—prove about the request body.",
    log: `{
  "timestamp": 1776494525123,
  "formatVersion": 1,
  "webaclId": "arn:aws:wafv2:us-east-1:777788889999:regional/webacl/prod-api/11111111-aaaa-4444-8888-111111111111",
  "terminatingRuleId": "AWSManagedCommon",
  "terminatingRuleType": "MANAGED_RULE_GROUP",
  "action": "BLOCK",
  "terminatingRuleMatchDetails": [],
  "httpSourceName": "ALB",
  "httpSourceId": "777788889999-app/prod-api/50dc6c495c0c9188",
  "ruleGroupList": [
    {
      "ruleGroupId": "AWS#AWSManagedRulesCommonRuleSet",
      "terminatingRule": {
        "ruleId": "SizeRestrictions_BODY",
        "action": "BLOCK",
        "ruleMatchDetails": []
      },
      "nonTerminatingMatchingRules": [],
      "excludedRules": null,
      "customerConfig": null
    }
  ],
  "rateBasedRuleList": [],
  "nonTerminatingMatchingRules": [],
  "requestHeadersInserted": null,
  "responseCodeSent": null,
  "httpRequest": {
    "clientIp": "198.51.100.146",
    "country": "ZZ",
    "headers": [
      { "name": "host", "value": "api.example.test" },
      { "name": "content-type", "value": "application/json" },
      { "name": "content-length", "value": "24576" }
    ],
    "uri": "/v1/profile/import",
    "args": "",
    "httpVersion": "HTTP/1.1",
    "httpMethod": "POST",
    "requestId": "1-661ff47d-0123456789abcdef01234567",
    "fragment": "",
    "scheme": "https",
    "host": "api.example.test"
  },
  "labels": [
    { "name": "awswaf:managed:aws:core-rule-set:SizeRestrictions_Body" }
  ],
  "oversizeFields": ["REQUEST_BODY"]
}`,
    options: [
      {
        id: "A",
        text: "The web ACL rule AWSManagedCommon terminated evaluation with BLOCK because its AWS managed Common Rule Set inner rule SizeRestrictions_BODY matched. REQUEST_BODY was oversized, so the log does not prove that bytes beyond the ALB inspection limit were inspected or malicious.",
        correct: true,
        rationale:
          "terminatingRuleType identifies a managed rule group, action is BLOCK, and ruleGroupList names the inner terminating rule. The label records the rule match; oversizeFields warns that the complete body was not available for normal inspection.",
      },
      {
        id: "B",
        text: "The request was counted and forwarded because managed-rule labels are non-terminating metadata regardless of the action field.",
        correct: false,
        rationale:
          "The top-level action is BLOCK and the inner terminating rule also records BLOCK. Labels can accompany either terminating or non-terminating matches; they do not override the action.",
      },
      {
        id: "C",
        text: "The log proves SQL injection occurred in the last byte of the 24 KiB body because REQUEST_BODY appears in oversizeFields.",
        correct: false,
        rationale:
          "oversizeFields says the body exceeded the inspection limit. It neither reveals the uninspected bytes nor classifies them as SQL injection.",
      },
      {
        id: "D",
        text: "The ALB generated the block because httpSourceName is ALB; AWS WAF only observed the response.",
        correct: false,
        rationale:
          "httpSourceName identifies the protected resource integration. The WAF action and terminating-rule fields show that AWS WAF blocked the request before it reached the ALB target.",
      },
    ],
    breakdown: [
      {
        field: "terminatingRuleId",
        value: "AWSManagedCommon",
        meaning: "This is the web ACL rule that references the managed rule group and ended evaluation.",
      },
      {
        field: "terminatingRuleType",
        value: "MANAGED_RULE_GROUP",
        meaning: "The terminating web ACL rule uses an AWS managed rule group rather than a rate-based or regular rule.",
      },
      {
        field: "action",
        value: "BLOCK",
        meaning: "AWS WAF stopped the request instead of allowing or merely counting it.",
      },
      {
        field: "inner terminating rule",
        value: "SizeRestrictions_BODY",
        meaning: "The Common Rule Set's body-size restriction produced the terminating match.",
      },
      {
        field: "labels",
        value: "awswaf:managed:aws:core-rule-set:SizeRestrictions_Body",
        meaning: "The managed rule applied its namespaced label, useful for correlation and downstream label matching.",
      },
      {
        field: "oversizeFields",
        value: "REQUEST_BODY",
        meaning: "The request body exceeded the amount available for inspection; this field is a caveat, not a payload verdict.",
      },
      {
        field: "content-length",
        value: "24576",
        meaning: "The client declared a 24 KiB body, larger than the default 8 KiB ALB body-inspection limit.",
      },
    ],
    rootCause:
      "A 24 KiB POST body exceeded the ALB-protected web ACL's body-inspection limit and matched the AWS managed Common Rule Set's SizeRestrictions_BODY rule, which terminated the request with BLOCK.",
    remediation:
      "Keep the block while validating whether the endpoint legitimately requires large JSON bodies. Retrieve the exact rule configuration and lock token with `aws wafv2 get-web-acl --scope REGIONAL --region us-east-1 --name prod-api --id 11111111-aaaa-4444-8888-111111111111`; if a business exception is required, scope it to the exact path and method rather than broadly excluding SizeRestrictions_BODY, and route large uploads through a safer design such as presigned S3 upload.",
    examTip:
      "Read top-level terminatingRuleId, terminatingRuleType, and action first, then inspect ruleGroupList for the inner rule. For ALB, AWS WAF inspects the first 8 KiB of the body by default, and you can raise the limit to 64 KiB; oversize handling and labels must not be mistaken for full-payload inspection.",
  },
  {
    id: "LOG-09",
    title: "EBS snapshot shared with an external account",
    source: "CloudTrail",
    domainId: "data-protection",
    services: ["Amazon EBS", "Amazon EC2", "AWS CloudTrail"],
    difficulty: "INTERMEDIATE",
    prompt:
      "The approved backup account is 999900001111, but the event adds a different account. Identify the permission change and the exact reversal API parameters.",
    log: `{
  "eventVersion": "1.10",
  "userIdentity": {
    "type": "AssumedRole",
    "principalId": "AROASYNTHBACKUP01:manual-share",
    "arn": "arn:aws:sts::888899990000:assumed-role/BackupOperator/manual-share",
    "accountId": "888899990000",
    "sessionContext": {
      "sessionIssuer": {
        "type": "Role",
        "arn": "arn:aws:iam::888899990000:role/BackupOperator",
        "userName": "BackupOperator"
      }
    }
  },
  "eventTime": "2026-04-19T11:07:44Z",
  "eventSource": "ec2.amazonaws.com",
  "eventName": "ModifySnapshotAttribute",
  "awsRegion": "us-east-2",
  "sourceIPAddress": "203.0.113.122",
  "userAgent": "aws-cli/2.17.4",
  "requestParameters": {
    "snapshotId": "snap-0abc1234def567890",
    "attributeType": "CREATE_VOLUME_PERMISSION",
    "createVolumePermission": {
      "add": {
        "items": [
          { "userId": "121212121212" }
        ]
      }
    }
  },
  "responseElements": { "_return": true },
  "requestID": "99999999-dddd-4444-8888-999999999999",
  "eventID": "aaaaaaaa-eeee-4444-8888-aaaaaaaaaaaa",
  "readOnly": false,
  "managementEvent": true,
  "recipientAccountId": "888899990000"
}`,
    options: [
      {
        id: "A",
        text: "BackupOperator added create-volume permission for external account 121212121212 on snap-0abc1234def567890. Reverse it with ModifySnapshotAttribute using operation-type remove and that user ID.",
        correct: true,
        rationale:
          "The API, attributeType, nested add list, and successful response show a cross-account EBS snapshot share. Removing the same account from createVolumePermission revokes future volume creation from this snapshot.",
      },
      {
        id: "B",
        text: "The role copied the snapshot into account 121212121212; deleting the source snapshot will also delete the external copy.",
        correct: false,
        rationale:
          "ModifySnapshotAttribute changes access permission; it is not CopySnapshot. Any copy already created in another account is independent and is not revoked by deleting or unsharing the source.",
      },
      {
        id: "C",
        text: "The event shared the snapshot with the public group all because every cross-account share is represented by a group value.",
        correct: false,
        rationale:
          "The request names a specific userId. A public EBS snapshot permission would use the group all rather than a 12-digit account ID.",
      },
      {
        id: "D",
        text: "The event is read-only inventory because CloudTrail marks snapshot attribute lookups as management events.",
        correct: false,
        rationale:
          "readOnly is false, the event name begins Modify, and responseElements._return is true. Management events can make control-plane changes.",
      },
    ],
    breakdown: [
      {
        field: "eventName",
        value: "ModifySnapshotAttribute",
        meaning: "This EC2 control-plane API changes an EBS snapshot attribute.",
      },
      {
        field: "snapshotId",
        value: "snap-0abc1234def567890",
        meaning: "This is the source snapshot whose sharing permission changed.",
      },
      {
        field: "attributeType",
        value: "CREATE_VOLUME_PERMISSION",
        meaning: "The changed attribute governs who can create a volume from the snapshot.",
      },
      {
        field: "createVolumePermission.add.items[0].userId",
        value: "121212121212",
        meaning: "A specific external AWS account was added; it is not the approved backup account.",
      },
      {
        field: "responseElements._return",
        value: "true",
        meaning: "EC2 reported that the modification request succeeded.",
      },
      {
        field: "userIdentity.arn",
        value: "arn:aws:sts::888899990000:assumed-role/BackupOperator/manual-share",
        meaning: "This role session initiated the unauthorized share.",
      },
    ],
    rootCause:
      "The BackupOperator/manual-share session successfully added external account 121212121212 to the EBS snapshot's createVolumePermission, enabling that account to create volumes or copies from the snapshot.",
    remediation:
      "Run `aws ec2 modify-snapshot-attribute --region us-east-2 --snapshot-id snap-0abc1234def567890 --attribute createVolumePermission --operation-type remove --user-ids 121212121212`, then verify with describe-snapshot-attribute, investigate whether the external account already copied the data, and restrict ModifySnapshotAttribute with SCP and IAM conditions.",
    examTip:
      "For EBS, ModifySnapshotAttribute changes createVolumePermission; for RDS, ModifyDBSnapshotAttribute changes the restore attribute. Unsharing prevents new use but cannot recall a snapshot copy or volume already created by the other account.",
  },
  {
    id: "LOG-10",
    title: "KMS key disabled and scheduled for deletion",
    source: "CloudTrail",
    domainId: "data-protection",
    services: ["AWS KMS", "AWS CloudTrail", "AWS IAM"],
    difficulty: "INTERMEDIATE",
    prompt:
      "At 03:15Z there are no later key-management events. What is the customer managed key's current state, and in which order must responders restore cryptographic use?",
    log: `{
  "Records": [
    {
      "eventVersion": "1.10",
      "eventTime": "2026-04-20T03:10:14Z",
      "eventSource": "kms.amazonaws.com",
      "eventName": "DisableKey",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "192.0.2.201",
      "userAgent": "aws-cli/2.17.4",
      "userIdentity": {
        "type": "AssumedRole",
        "principalId": "AROASYNTHKEYADMIN:cleanup-04",
        "arn": "arn:aws:sts::101010101010:assumed-role/KeyAdmin/cleanup-04",
        "accountId": "101010101010"
      },
      "requestParameters": {
        "keyId": "arn:aws:kms:us-east-1:101010101010:key/12345678-90ab-cdef-1234-567890abcdef"
      },
      "responseElements": null,
      "requestID": "10101010-aaaa-4444-8888-101010101010",
      "managementEvent": true
    },
    {
      "eventVersion": "1.10",
      "eventTime": "2026-04-20T03:12:09Z",
      "eventSource": "kms.amazonaws.com",
      "eventName": "ScheduleKeyDeletion",
      "awsRegion": "us-east-1",
      "sourceIPAddress": "192.0.2.201",
      "userAgent": "aws-cli/2.17.4",
      "userIdentity": {
        "type": "AssumedRole",
        "principalId": "AROASYNTHKEYADMIN:cleanup-04",
        "arn": "arn:aws:sts::101010101010:assumed-role/KeyAdmin/cleanup-04",
        "accountId": "101010101010"
      },
      "requestParameters": {
        "keyId": "arn:aws:kms:us-east-1:101010101010:key/12345678-90ab-cdef-1234-567890abcdef",
        "pendingWindowInDays": 7
      },
      "responseElements": null,
      "requestID": "20202020-bbbb-4444-8888-202020202020",
      "managementEvent": true
    }
  ]
}`,
    options: [
      {
        id: "A",
        text: "The key is PendingDeletion with a seven-day waiting period. Call CancelKeyDeletion first; cancellation leaves it Disabled, so call EnableKey second.",
        correct: true,
        rationale:
          "ScheduleKeyDeletion changes the state from Disabled to PendingDeletion. AWS KMS does not automatically enable a key when deletion is canceled, so restoration requires both APIs in that order.",
      },
      {
        id: "B",
        text: "The key remains Disabled; call EnableKey first and cancellation will happen automatically.",
        correct: false,
        rationale:
          "The later ScheduleKeyDeletion event supersedes the Disabled state with PendingDeletion. A pending-deletion key must have deletion canceled before it can be enabled.",
      },
      {
        id: "C",
        text: "The key remains Enabled during the seven-day waiting period and can decrypt data until its deletion date.",
        correct: false,
        rationale:
          "A key in PendingDeletion cannot be used in cryptographic operations. The waiting period is a recovery window, not a grace period for continued use.",
      },
      {
        id: "D",
        text: "The key was permanently deleted at 03:12:09Z, so only restoring the same key material under a new key ID can recover ciphertext.",
        correct: false,
        rationale:
          "ScheduleKeyDeletion starts a waiting period of 7–30 days. Before the deletion date, an authorized principal can cancel deletion.",
      },
    ],
    breakdown: [
      {
        field: "eventName[0]",
        value: "DisableKey",
        meaning: "The role first stopped the key from performing cryptographic operations.",
      },
      {
        field: "eventName[1]",
        value: "ScheduleKeyDeletion",
        meaning: "The later event moved the key into PendingDeletion.",
      },
      {
        field: "pendingWindowInDays",
        value: "7",
        meaning: "AWS KMS will wait seven days before irreversible deletion, unless deletion is canceled.",
      },
      {
        field: "keyId",
        value: "12345678-90ab-cdef-1234-567890abcdef",
        meaning: "Both management events affect the same customer managed key.",
      },
      {
        field: "userIdentity.arn",
        value: "arn:aws:sts::101010101010:assumed-role/KeyAdmin/cleanup-04",
        meaning: "The same KeyAdmin role session performed both actions.",
      },
      {
        field: "sourceIPAddress",
        value: "192.0.2.201",
        meaning: "The matching synthetic external address further correlates the sequence.",
      },
    ],
    rootCause:
      "The KeyAdmin/cleanup-04 session first disabled the customer managed KMS key and then scheduled that same key for deletion with the minimum seven-day pending window, leaving it unusable in PendingDeletion.",
    remediation:
      "Run `aws kms cancel-key-deletion --region us-east-1 --key-id arn:aws:kms:us-east-1:101010101010:key/12345678-90ab-cdef-1234-567890abcdef`, verify the state is Disabled, then run `aws kms enable-key --region us-east-1 --key-id arn:aws:kms:us-east-1:101010101010:key/12345678-90ab-cdef-1234-567890abcdef`. Revoke the role session and require approval controls for future deletion scheduling.",
    examTip:
      "CancelKeyDeletion does not restore an Enabled state; it returns the key to Disabled. The exam commonly tests the recovery order: cancel deletion, then enable the key.",
  },
];
