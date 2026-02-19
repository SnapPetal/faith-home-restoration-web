# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

Website for Faith Home Restoration (faithhomerestoration.org) — a Christ-centered women's recovery program. The repo contains two independent projects:

1. **React web app** (repo root) — Create React App (CRA), React 19, React Router v7, React Bootstrap
2. **AWS CDK infrastructure** (`.infrastructure/`) — TypeScript CDK v2, deploys the site to CloudFront + Route53 and runs a scheduled Lambda for Aplos→Klaviyo donation sync

## React App Commands

```bash
yarn install       # Install dependencies
yarn start         # Dev server at http://localhost:3000
yarn build         # Production build to build/
yarn test          # Run tests (interactive watch mode)
yarn test --watchAll=false  # Run tests once (CI mode)
yarn lint          # ESLint check
yarn lint:fix      # ESLint auto-fix
yarn format        # Prettier format
```

## Infrastructure Commands (run from `.infrastructure/`)

```bash
cd .infrastructure
yarn install       # Install CDK deps
yarn build         # TypeScript compile
yarn test          # Run CDK tests
yarn cdk synth     # Synthesize CloudFormation
yarn cdk deploy    # Deploy to AWS (us-east-1, account 664759038511)
yarn lambda:aplos:local  # Run the Aplos→Klaviyo Lambda locally
```

To deploy the full site: run `yarn build` from the root first (CDK references `../build`), then deploy from `.infrastructure/`.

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
- Lambda (Aplos→Klaviyo sync): triggered daily via EventBridge; reads Aplos contributions API and posts a Klaviyo event. API keys stored in AWS Secrets Manager (`KlaviyoApiKey`, `AplosPrivateKey`). The stack does **not** create these secrets — they must be created manually before deploying.

### Routing

All routes are client-side. The CloudFront distribution must be configured to serve `index.html` for all paths (handled by `cdk-simplewebsite-deploy`).
