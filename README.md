# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `yarn start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `yarn test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `yarn build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `yarn eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `yarn build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)

# FaithHomeWeb

This repository contains the React web app and an AWS CDK infrastructure project used to host the site and expose a webhook for Klaviyo.

- App: React (Create React App) in the root
- Infrastructure: .infrastructure (AWS CDK v2, TypeScript)

## Web App (CRA)

The default CRA documentation follows below. For infrastructure instructions, see the next section.

## Infrastructure: CDK for Daily Aplos → Klaviyo Sync (EventBridge + Lambda)

This project provisions a scheduled job (EventBridge Rule) that triggers a Node.js (Node 18) Lambda once per day. The Lambda reads from the Aplos API and posts a Klaviyo event via the Klaviyo API. Both API keys are stored securely in AWS Secrets Manager.

What it does

- Triggers once per day using Amazon EventBridge (rate(1 day))
- Reads Aplos and Klaviyo API keys from Secrets Manager (secret names are configurable)
- Calls an Aplos endpoint (configurable) to fetch data
- Posts a minimal Klaviyo Event (JSON:API format) using the Klaviyo Events API

Notes and security

- Do not hardcode your API keys. Store them in Secrets Manager.
- You can adjust the Aplos endpoint, auth scheme, and event mapping later if needed.

### Prerequisites

- AWS account and credentials configured (matching the account/region in .infrastructure/bin/faith-home.ts)
- Node.js 18+
- AWS CDK installed (npx cdk or npm i -g aws-cdk)

### Configure the secrets

Create AWS Secrets Manager secrets that contain your API keys. Each secret can be a raw string or JSON.

Klaviyo secret (one of):
- Name: KlaviyoApiKey (default expected by the stack)
  - Plain text value: YOUR_KLAVIYO_API_KEY
  - or JSON value: { "KLAVIYO_API_KEY": "YOUR_KLAVIYO_API_KEY" }

Aplos secret (one of):
- Name: AplosApiKey (default expected by the stack)
  - Plain text value: YOUR_APLOS_API_KEY_OR_TOKEN
  - or JSON value: { "APLOS_API_KEY": "YOUR_APLOS_API_KEY_OR_TOKEN" }

### Deploy

From the project root:

- Build the web app (so CloudFront deploy has the latest build):
  yarn build

- Install infrastructure dependencies (first time or when deps change):
  cd .infrastructure
  yarn install

- Synthesize and deploy the CDK stack:
  yarn cdk synth
  yarn cdk deploy

By default, the stack name is faith-home-app-stack and the region is us-east-1 (see .infrastructure/bin/faith-home.ts). You can change these as needed.

Parameters

- KlaviyoApiKeySecretName (default: KlaviyoApiKey)
- KlaviyoBaseUrl (default: https://a.klaviyo.com)
- AplosApiKeySecretName (default: AplosApiKey)
- AplosBaseUrl (default: https://api.aplos.com)

Environment variables (pre-configured in the stack, can be overridden in code):
- APLOS_ENDPOINT (default: /api/v1/donations)
- APLOS_AUTH_SCHEME (default: Bearer)

There is no API Gateway exposed for this workflow. The job runs automatically on the defined schedule.

---

# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `yarn start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `yarn test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `yarn build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `yarn eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `yarn build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
