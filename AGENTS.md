# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Repository Overview

Website for Faith Home Restoration (faithhomerestoration.org) — a Christ-centered women's recovery program. The repo contains two independent projects:

1. **React web app** (repo root) — Create React App (CRA), React 19, React Router v7, React Bootstrap
2. **AWS CDK infrastructure** (`.infrastructure/`) — TypeScript CDK v2, deploys the site to CloudFront + Route53 and runs a scheduled Lambda for Aplos→Klaviyo donation sync

## React App Commands

```bash
pnpm install       # Install dependencies
pnpm start         # Dev server at http://localhost:3000
pnpm build         # Production build to build/
pnpm test          # Run tests (interactive watch mode)
pnpm test --watchAll=false  # Run tests once (CI mode)
pnpm lint          # ESLint check
pnpm lint:fix      # ESLint auto-fix
pnpm format        # Prettier format
```

## Infrastructure Commands (run from `.infrastructure/`)

```bash
cd .infrastructure
pnpm install       # Install CDK deps
pnpm build         # TypeScript compile
pnpm test          # Run CDK tests
pnpm cdk synth     # Synthesize CloudFormation
pnpm cdk deploy    # Deploy to AWS (us-east-1, account 664759038511)
pnpm lambda:aplos:local  # Run the Aplos→Klaviyo Lambda locally
```

To deploy the full site: run `pnpm build` from the root first (CDK references `../build`), then deploy from `.infrastructure/`.

AWS access for this repo uses the local `thonbecker` profile:

```bash
aws-vault exec thonbecker -- aws sts get-caller-identity
aws-vault exec thonbecker -- pnpm cdk diff
aws-vault exec thonbecker -- pnpm cdk deploy --require-approval never
```

Do not pass an explicit `--backend` to `aws-vault` unless the user's environment specifically requires it.

## Architecture

### React App

- `src/index.jsx` — Entry point; wraps app in `BrowserRouter`, imports Bootstrap CSS globally
- `src/App.jsx` — Route definitions using React Router v7 nested routes
- `src/Layout.jsx` — Shell with dark navbar, `<Outlet />`, and footer; nav links close mobile menu on click
- `src/pages/` — Page components: `Home`, `About`, `Donate`, `Testimonials`, `NoPage`
- `src/components/` — Reusable components: `FacebookFeed`, `FacebookShareButton`
- `public/images/` — Static images served directly (logo, etc.)

### Infrastructure (`.infrastructure/`)

- `bin/faith-home.ts` — CDK app entry point; stack name `faith-home-app-stack`, region `us-east-1`
- `lib/faith-home-stack.ts` — CDK stack: CloudFront site via `cdk-simplewebsite-deploy`, HTTPS redirect from apex to `www`
- Lambda (Aplos→Klaviyo sync): triggered every 30 minutes via EventBridge; reads Aplos contributions API and posts a Klaviyo event. API keys are stored in AWS Secrets Manager (`KlaviyoApiKey`, `AplosPrivateKey`). Sync checkpoint state is stored in SSM Parameter Store at `/faith-home/aplos-klaviyo/sync-state`. The CDK stack creates placeholder secrets, but the secret values must be replaced manually with real credentials after deploy.
- Monitoring: the Aplos sync Lambda has a CloudWatch alarm for `Errors >= 1` over a 30-minute period. Alerts publish to the existing confirmed Nextcloud SNS topic (`nextcloud-monitoring-stack-NextcloudRecoveryTopic032445D7-yZKC3bssjsY2`). Lambda logs are retained for 90 days.

### Aplos→Klaviyo Troubleshooting

- Current stack: `faith-home-app-stack` in `us-east-1`, AWS account `664759038511`
- Lambda logical ID: `AplosToKlaviyoFunction86B1F945`
- Current Lambda physical name can be found with:

```bash
aws-vault exec thonbecker -- aws cloudformation describe-stack-resources \
  --stack-name faith-home-app-stack \
  --region us-east-1
```

- Recent Lambda logs:

```bash
aws-vault exec thonbecker -- aws logs tail \
  /aws/lambda/<physical-lambda-name> \
  --since 1h \
  --region us-east-1 \
  --format short
```

- Sync state is stored in SSM Parameter Store at `/faith-home/aplos-klaviyo/sync-state`:

```bash
aws-vault exec thonbecker -- aws ssm get-parameter \
  --name /faith-home/aplos-klaviyo/sync-state \
  --region us-east-1
```

- Aplos API auth expects the contribution/contact request header in the documented `Authorization: Bearer: <token>` format, including the colon after `Bearer`.
- The Aplos private key secret may be stored as PEM or raw base64 PKCS#8. The Lambda normalizes both formats.
- If logs repeatedly show the same `skippedContributionIds`, check whether skipped records are advancing `lastSuccessfulSyncAt` and being added to `processedContributionIds`. Records without donor email should not pin the checkpoint forever.

### Klaviyo Audience Administration

- The local Klaviyo private API key and audience configuration are stored in `api/.env`; never print or commit the key.
- The configured marketing list is `Email Subscribers` with list ID `WCLiLQ`.
- Before any destructive profile operation, verify the list name and member count, export a backup when appropriate, and get explicit confirmation immediately before deletion.
- Removing profiles from a list is different from permanently deleting profiles. Prefer suppression or unsubscribe when the goal is only to stop marketing email.

### Routing

All routes are client-side. The CloudFront distribution must be configured to serve `index.html` for all paths (handled by `cdk-simplewebsite-deploy`).
