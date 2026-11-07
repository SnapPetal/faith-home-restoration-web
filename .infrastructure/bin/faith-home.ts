#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { FaithHomeStack } from "../lib/faith-home-stack";
import { prepareCombinedIsolation } from "../lib/prepare-combined-isolation";
import { FaithIsolation } from "../lib/faith-isolation";

const env = { account: "664759038511", region: "us-east-1" };
const app = new cdk.App();
const stack = new FaithHomeStack(app, "faith-home-app-stack", {
  env,
  synthesizer: new cdk.DefaultStackSynthesizer({
    qualifier: "faithh001",
    fileAssetsBucketName: "faith-home-cdk-assets-664759038511-us-east-1",
    deployRoleArn: "arn:aws:iam::664759038511:role/FaithHomeCdkDeploy",
    cloudFormationExecutionRole:
      "arn:aws:iam::664759038511:role/FaithHomeCfnExecution",
    fileAssetPublishingRoleArn:
      "arn:aws:iam::664759038511:role/FaithHomeCdkFilePublisher",
    useLookupRoleForStackOperations: false,
    generateBootstrapVersionRule: false,
  }),
});
prepareCombinedIsolation(stack);
cdk.Aspects.of(stack).add(new FaithIsolation());
// The OIDC administration stack is deliberately absent from the routine app.
