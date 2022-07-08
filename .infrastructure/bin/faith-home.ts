#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { FaithHomeStack } from '../lib/faith-home-stack';

const app = new cdk.App();
new FaithHomeStack(app, 'faith-home-app-stack');
