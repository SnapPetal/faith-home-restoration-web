# Faith Home Restoration

Website for Faith Home Restoration - a Christ-centered recovery program providing a safe, structured environment for women seeking freedom from substance abuse.

This repository contains the static website and an AWS CDK infrastructure project used to host the site and expose a newsletter signup API for Klaviyo.

- App: static HTML, built with a small Node script, in the repo root
- Infrastructure: .infrastructure (AWS CDK v2, TypeScript)

## About the Organization

Faith Home Restoration was established in August 2013, providing a safe, Christ-centered home for women seeking recovery from substance abuse. The organization offers:

- Structured recovery programs with spiritual guidance
- Bible study and prayer support
- Life skills development and job readiness training
- Supportive community living environment
- Volunteer mentoring and practical assistance

## Website Features

This website includes:

- **Home Page**: Mission overview, program highlights, and testimonials
- **About Page**: Organization history, leadership, and vision
- **Testimonials**: Stories of lives transformed through the program
- **Donate Page**: Information for supporters and donors
- **Social Media Links**: Direct links to the Faith Home Facebook and Instagram pages

### Technology Stack

- Static HTML pages at clean URLs
- A small Node build step that shares the header, footer, and signup form
- Bootstrap 5 and Bootstrap Icons
- [htmx](https://htmx.org/) for the email updates form

### Faith Home updates signup

The site includes a shared email updates form for people who want to stay up to
date with everything happening at Faith Home Restoration, including ministry
news, prayer needs, events, and ways to get involved. The form submits to the
private `api.faithhomerestoration.org/newsletter/subscribe` API, which reads
the Klaviyo private key from Secrets Manager and adds the address to the
`Email Subscribers` list. The list should have double opt-in enabled so
Klaviyo sends the confirmation email before the subscription becomes active.

The static build can override the API URL with `NEWSLETTER_API_URL`; the
default is the production API URL. htmx posts the form as
`application/x-www-form-urlencoded` and sends `HX-Request: true`. The Lambda
returns an HTML alert for those requests and keeps the JSON response for other
callers.

## Development

### Prerequisites

- Node.js 24 (managed with mise)
- pnpm package manager

### Getting Started

Install dependencies:

```bash
pnpm install
```

mise tasks wrap the same commands:

```bash
mise run build
mise run start
mise run lint
mise run test
mise run synth
```

### Available Scripts

#### `pnpm start`

Serves the built site locally. Open [http://localhost:3000](http://localhost:3000). Clean URLs such as `/about` and unknown paths (the 404 page) work the same way they do on CloudFront. Run `pnpm build` first.

#### `pnpm build`

Builds the static site into the `dist` folder. Shared header, footer, and signup markup are assembled from `site/partials`.

#### `pnpm lint`

Runs ESLint on the site scripts and build step.

#### `pnpm lint:fix`

Runs ESLint and automatically fixes fixable issues.

#### `pnpm format`

Formats code using Prettier.

---

## Infrastructure: CDK for Aplos → Klaviyo Sync (EventBridge + Lambda)

This project provisions a scheduled job (EventBridge Rule) that triggers a Node.js (Node 24) Lambda every 30 minutes. The Lambda reads updated Aplos contributions and posts donation events to Klaviyo. It also provisions a separate API Gateway + Lambda endpoint for the Faith Home email updates form. API credentials are stored in AWS Secrets Manager, while sync checkpoint state is stored in SSM Parameter Store.

What it does

- Triggers every 30 minutes using Amazon EventBridge (`rate(30 minutes)`)
- Reads the Klaviyo API key and the Aplos private key from Secrets Manager (secret names are configurable)
- Authenticates to Aplos using public-key cryptography:
  - Requests an encrypted access token using your Aplos Client ID
  - Decrypts the token with your private key
  - Calls Aplos APIs with the documented `Authorization: Bearer: <token>` header
- Creates or updates the donor's Klaviyo profile and posts a `Faith Home Donation` event. The event uses the Aplos contribution id as `unique_id` so repeated syncs do not create a second gift. This path does not set email marketing consent and does not add the donor to a Klaviyo list.
- Stores `lastSuccessfulSyncAt` and recently processed contribution IDs in `/faith-home/aplos-klaviyo/sync-state`
- Publishes Lambda failure alerts to SNS when the Lambda has at least one error in a 30-minute period

Newsletter API

- Endpoint: `POST https://api.faithhomerestoration.org/newsletter/subscribe`
- Request body: JSON `{ "email": "person@example.com" }`, or the htmx form fields `email` and `website`
- An `HX-Request: true` header returns an HTML alert; other callers still receive JSON
- CORS allows `https://www.faithhomerestoration.org` and `https://faithhomerestoration.org`, including the htmx request headers
- Uses the existing Klaviyo private API key secret and `Email Subscribers` list
- Returns a generic error response so Klaviyo details and credentials are not exposed

Notes and security

- Do not hardcode your API keys. Store them in Secrets Manager.
- Secrets Manager stores sensitive credentials. SSM Parameter Store stores non-secret sync state.
- The Lambda log group is retained for 90 days.

### Prerequisites

- AWS account and credentials configured (matching the account/region in .infrastructure/bin/faith-home.ts)
- Node.js 22+
- AWS CDK installed (npx cdk or npm i -g aws-cdk)

### Configure the secrets

Important: The CDK stack creates placeholder Secrets Manager secrets. Replace their values after deploy, or supply different names via stack parameters. Each secret can be a raw string or a small JSON object.

Klaviyo secret (one of):

- Name: KlaviyoApiKey (default expected by the stack)
  - Plain text value: YOUR_KLAVIYO_API_KEY
  - or JSON value: { "KLAVIYO_API_KEY": "YOUR_KLAVIYO_API_KEY" }

Aplos private key secret (one of):

- Name: AplosPrivateKey (default expected by the stack)
  - Plain text value: -----BEGIN PRIVATE KEY-----\n...PEM CONTENT...\n-----END PRIVATE KEY-----
  - or JSON value (recommended):
    {
    "PRIVATE_KEY": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----",
    "aplos-account-id": "YOUR_ACCOUNT_ID"
    }

Notes:

- The Lambda will prefer the aplos-account-id from this secret (JSON field names tried: APLOS_ACCOUNT_ID, aplos-account-id, ACCOUNT_ID, ACCOUNTID). If not present, it falls back to the APLOS_ACCOUNT_ID environment variable.

You will also need your Aplos Client ID (a stack parameter). The Lambda will request an encrypted access token using this client ID and decrypt it with your private key.

Tip: You can create these via the AWS Console (Secrets Manager) or CLI, for example:

- aws secretsmanager create-secret --name KlaviyoApiKey --secret-string 'YOUR_KLAVIYO_API_KEY'
- aws secretsmanager create-secret --name AplosPrivateKey --secret-string '{"PRIVATE_KEY":"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"}'

### Local testing (Lambda)

You can run the scheduled Lambda locally without deploying to AWS. This is useful for verifying your Aplos auth flow and Klaviyo event calls.

Prerequisites:

- Node.js 22+
- From the repo root: `pnpm install`

Provide credentials via environment variables to bypass Secrets Manager during local runs:

- KLAVIYO_API_KEY: your Klaviyo Private API key (for the official SDK)
- APLOS_CLIENT_ID: your Aplos client ID
- APLOS_PRIVATE_KEY_PEM: your PEM-encoded private key (used to decrypt the Aplos token)
- APLOS_ACCOUNT_ID: optional; if set, will be sent as the `aplos-account-id` header
- APLOS_AUTH_BASE_URL/APLOS_BASE_URL/APLOS_ENDPOINT: optional; override defaults if needed

Example run:

cd .infrastructure
KLAVIYO_API_KEY=pk_XXXX \\
APLOS_CLIENT_ID=YOUR_CLIENT_ID \\
APLOS_PRIVATE_KEY_PEM="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----" \\
APLOS_ACCOUNT_ID=123456 \\
pnpm lambda:aplos:local

The script imports the Lambda handler and invokes it once. When `KLAVIYO_API_KEY` and `APLOS_PRIVATE_KEY_PEM` are provided, the function will not attempt to read from Secrets Manager.

Tip: For a dry run against Aplos without posting to Klaviyo, set `DRY_RUN=true` when running locally.

### Deploy

From the project root:

- Build the static site (so CloudFront deploy has the latest `dist` output):
  pnpm build

- Install infrastructure dependencies (first time or when deps change):
  cd .infrastructure
  pnpm install

- Synthesize and deploy the CDK stack:
  pnpm cdk synth
  pnpm cdk deploy

By default, the stack name is faith-home-app-stack and the region is us-east-1 (see .infrastructure/bin/faith-home.ts). You can change these as needed.

Parameters

- KlaviyoApiKeySecretName (default: KlaviyoApiKey)
- KlaviyoBaseUrl (default: https://a.klaviyo.com)
- AplosClientId (no default)
- AplosPrivateKeySecretName (default: AplosPrivateKey)
- AplosAuthBaseUrl (default: https://app.aplos.com)
- AplosBaseUrl (default: https://app.aplos.com)
- AplosEndpoint (default: /hermes/api/v1/contributions)
- KlaviyoMetricName (default: Faith Home Donation)
- AplosSyncAlarmTopicArn (default: arn:aws:sns:us-east-1:664759038511:nextcloud-monitoring-stack-NextcloudRecoveryTopic032445D7-yZKC3bssjsY2)

Environment variables (pre-configured in the stack, can be overridden in code):

- APLOS_ENDPOINT (default: /hermes/api/v1/contributions)
- APLOS_SYNC_STATE_PARAM_NAME (default: /faith-home/aplos-klaviyo/sync-state)
- APLOS_SYNC_LOOKBACK_HOURS (default: 72)
- APLOS_PAGE_SIZE (default: 100)
- DRY_RUN (default: false)

Note: The stack does not store or read an Aplos access token from Parameter Store. Each run requests an encrypted token from Aplos, decrypts it with the private key, and uses it for that run.

Monitoring:

- Lambda errors alarm: `Errors >= 1` over 30 minutes
- Alert topic: existing confirmed Nextcloud SNS recovery topic
- Lambda logs: retained for 90 days

There is no API Gateway exposed for this workflow. The job runs automatically on the defined schedule.

---

## Project Structure

```
FaithHomeWeb/
├── public/              # Images, favicons, and other static assets
├── site/
│   ├── pages/           # Page content (Home, About, Donate, Testimonials, 404)
│   ├── partials/        # Shared header, footer, and signup form
│   ├── css/             # Site styles
│   ├── js/              # htmx helpers, testimonials filter, Facebook share
│   └── vendor/          # Vendored htmx
├── scripts/             # Static site build and local server
├── .infrastructure/     # AWS CDK infrastructure code
└── dist/                # Production build output (generated)
```

## Contact

For more information about Faith Home Restoration:

- Website: [faithhomerestoration.org](https://faithhomerestoration.org)
- Facebook: [@faithhomerestoration](https://www.facebook.com/faithhomerestoration/)
- Instagram: [@faithhomerestoration](https://www.instagram.com/faithhomerestoration/)
- Email: amycrawford@faithhomerestoration.org

## License

The site is static HTML served from S3 and CloudFront.
