#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { TwinForgeStack } from '../lib/twinforge-stack';

const app = new cdk.App();

new TwinForgeStack(app, 'TwinForgeStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? 'ap-south-1',
  },
  description:
    'TwinForge 3D Smart Factory Digital Twin (IoT Core, Lambda, Step Functions, EventBridge, DynamoDB, SiteWise, TwinMaker, API Gateway, Cognito, CloudWatch, CloudFront)',
});
