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
- CloudWatch alarm for Lambda failures, published to the existing confirmed Nextcloud SNS topic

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
- Alert SNS topic: `nextcloud-monitoring-stack-NextcloudRecoveryTopic032445D7-yZKC3bssjsY2`

The stack imports the existing Nextcloud topic by ARN instead of managing an email subscription directly.
