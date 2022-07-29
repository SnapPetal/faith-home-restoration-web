#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import {FaithHomeStack} from '../lib/faith-home-stack';

const app = new cdk.App();
new FaithHomeStack(app, 'faith-home-app-stack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});
