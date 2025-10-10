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

## Infrastructure: CDK for Klaviyo Webhook

A new API Gateway REST API with a POST /klaviyo-webhook route is provided. It invokes a Node.js (Node 18) Lambda that forwards the incoming JSON payload to the Klaviyo API. The Lambda pulls the Klaviyo API key from AWS Secrets Manager at runtime.

What it does

- Accepts POST JSON at /klaviyo-webhook
- Reads the Klaviyo API key from Secrets Manager (secret name is configurable)
- Forwards the payload to Klaviyo (default endpoint /api/events/). You can override the endpoint by including an `endpoint` field in the request body and the actual request body in `payload`.

Security notes

- Do not hardcode your Klaviyo API key. Store it in Secrets Manager.
- Consider adding an API key, JWT, or a signature mechanism on the API Gateway to restrict who can call your webhook.

### Prerequisites

- AWS account and credentials configured (matching the account/region in .infrastructure/bin/faith-home.ts)
- Node.js 18+
- AWS CDK installed (npx cdk or npm i -g aws-cdk)

### Configure the secret

Create an AWS Secrets Manager secret that contains your Klaviyo API key. You can store it as a raw string or JSON.

Option A: Raw string value

- Name: KlaviyoApiKey (default expected by the stack)
- Secret value (plain text): YOUR_KLAVIYO_API_KEY

Option B: JSON value

- Name: KlaviyoApiKey
- Secret value (JSON): { "KLAVIYO_API_KEY": "YOUR_KLAVIYO_API_KEY" }

If you use a different secret name, pass it via the CDK parameter KlaviyoApiKeySecretName.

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

Outputs

- KlaviyoWebhookUrl: The full URL for the POST endpoint, e.g., https://xxxx.execute-api.us-east-1.amazonaws.com/prod/klaviyo-webhook

### Testing the webhook

Send a POST request:

curl -X POST "https://<api-id>.execute-api.us-east-1.amazonaws.com/prod/klaviyo-webhook" \
 -H "Content-Type: application/json" \
 -d '{
"endpoint": "/api/events/",
"payload": {
"data": {
"type": "event",
"attributes": {
"metric": {"data": {"type": "metric", "attributes": {"name": "Test Event"}}},
"profile": {"data": {"type": "profile", "attributes": {"email": "test@example.com"}}},
"properties": {"source": "webhook"},
"time": 1731091200
}
}
}
}'

You may adjust the payload according to the Klaviyo API you are calling.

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
