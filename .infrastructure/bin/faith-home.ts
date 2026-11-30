#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { FaithHomeStack } from "../lib/faith-home-stack";

const env = { account: "664759038511", region: "us-east-1" };
const app = new cdk.App();
new FaithHomeStack(app, "faith-home-app-stack", { env });
