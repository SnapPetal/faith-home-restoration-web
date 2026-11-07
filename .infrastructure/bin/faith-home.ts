#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { FaithHomeStack } from "../lib/faith-home-stack";
import { GithubOidcStack } from "../lib/github-oidc-stack";

const env = { account: "664759038511", region: "us-east-1" };

import { prepareAplosRuntimeBoundary } from "../lib/prepare-aplos-runtime-boundary";

const app = new cdk.App();
const website = new FaithHomeStack(app, "faith-home-app-stack", { env });
prepareAplosRuntimeBoundary(website);

new GithubOidcStack(app, "faith-home-github-oidc-stack", {
  env,
  terminationProtection: true,
  repository: "SnapPetal/faith-home-restoration-web",
  repositoryIds: { ownerId: "6395602", repoId: "511735399" },
  environment: "production",
  roleName: "GitHubActionsFaithHomeWebProdDeploy",
  providerArn:
    "arn:aws:iam::664759038511:oidc-provider/token.actions.githubusercontent.com",
});
