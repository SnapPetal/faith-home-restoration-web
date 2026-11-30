# Faith Home Infrastructure

AWS CDK v2 infrastructure for faithhomerestoration.org.

## What This Stack Deploys

- Static HTML site to S3 + CloudFront using `cdk-simplewebsite-deploy`
- CloudFront security headers, including a Content-Security-Policy for Google Analytics 4 and Google Ads conversion domains
- Route53 records for `www.faithhomerestoration.org`
- HTTPS redirect from apex `faithhomerestoration.org` to `www`
- A scheduled Aplos to Klaviyo donation sync Lambda
- Secrets Manager placeholders for Klaviyo and Aplos credentials
- SSM Parameter Store sync checkpoint state
- CloudWatch alarm for Lambda failures, published to the Faith Home Alerts SNS topic

## Commands

Run from `.infrastructure/`:

```bash
pnpm install
pnpm build
pnpm test
pnpm cdk synth
pnpm cdk diff
pnpm cdk deploy
pnpm lambda:aplos:local
```

For AWS operations, use the local profile:

```bash
aws-vault exec thonbecker -- pnpm cdk diff
aws-vault exec thonbecker -- pnpm cdk deploy --require-approval never
```

## CDK bootstrap and GitHub credentials

The app uses CDK's default `hnb659fds` synthesizer and the existing `CDKToolkit`
bootstrap in account `664759038511`, region `us-east-1`. It publishes to
`cdk-hnb659fds-assets-664759038511-us-east-1` and reads
`/cdk-bootstrap/hnb659fds/version`. Do not bootstrap a separate `faithh001`
environment; the removed custom deployment setup never provisioned that version
parameter.

The production environment's `AWS_ROLE_TO_ASSUME` is
`GitHubActionsFaithHomeWebProdDeploy`. Its inline policy is maintained in
`lib/faith-entry-policy.json`: it can assume the existing CDK deployment and file
publishing roles, describe the Faith stack, and read the bootstrap version.
The standard bootstrap's CloudFormation execution role has its existing
`AdministratorAccess` policy; this uses that bootstrap rather than the old
Faith-only execution role. OIDC trust is unchanged.

The OIDC administration stack is not part of routine application deployment.
After changing the entry policy, an IAM administrator must reconcile its existing
inline policy (merging source alone does not update that role):

```bash
aws iam put-role-policy \
  --role-name GitHubActionsFaithHomeWebProdDeploy \
  --policy-name GithubDeployRoleDefaultPolicyE8F540D1 \
  --policy-document file://lib/faith-entry-policy.json
```

## Aplos To Klaviyo Sync

The Lambda runs every 30 minutes through EventBridge.

Secrets Manager:

- `KlaviyoApiKey`
- `AplosPrivateKey`

SSM Parameter Store:

- `/faith-home/aplos-klaviyo/sync-state`

The Lambda does not use a stored Aplos access token. Each run requests an encrypted token from Aplos, decrypts it with the Aplos private key, and uses it in the documented `Authorization: Bearer: <token>` header.

Each synced gift is sent to Klaviyo as a `Faith Home Donation` event with the contribution id as `unique_id`. The donation sync updates the donor profile and does not subscribe that profile to email marketing. List `WCLiLQ` is used only by the website newsletter signup Lambda.

## Monitoring

- Lambda log retention: 90 days
- CloudWatch alarm: Lambda `Errors >= 1` over 30 minutes
- Alert SNS topic: `faith-home-alerts` (display name `Faith Home Alerts`), owned by this stack
- Email subscription: `thon.becker@gmail.com` (confirm the AWS subscription email after deploy)
