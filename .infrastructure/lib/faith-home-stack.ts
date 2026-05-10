import {
  Duration,
  Stack,
  StackProps,
  CfnParameter,
  SecretValue,
  CfnCondition,
  Fn,
} from "aws-cdk-lib";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cloudwatchActions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as events from "aws-cdk-lib/aws-events";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as lambdaNodejs from "aws-cdk-lib/aws-lambda-nodejs";
import * as logs from "aws-cdk-lib/aws-logs";
import { Construct } from "constructs";
import { CreateCloudfrontSite } from "cdk-simplewebsite-deploy";
import { HttpsRedirect } from "aws-cdk-lib/aws-route53-patterns";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as ssm from "aws-cdk-lib/aws-ssm";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as sns from "aws-cdk-lib/aws-sns";
import * as path from "path";

export class FaithHomeStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const klaviyoApiKeySecretName = new CfnParameter(
      this,
      "KlaviyoApiKeySecretName",
      {
        type: "String",
        default: "KlaviyoApiKey",
      },
    );
    const aplosClientId = new CfnParameter(this, "AplosClientId", {
      type: "String",
    });
    const aplosPrivateKeySecretName = new CfnParameter(
      this,
      "AplosPrivateKeySecretName",
      {
        type: "String",
        default: "AplosPrivateKey",
      },
    );
    const klaviyoBaseUrl = new CfnParameter(this, "KlaviyoBaseUrl", {
      type: "String",
      default: "https://a.klaviyo.com",
    });
    const aplosAuthBaseUrl = new CfnParameter(this, "AplosAuthBaseUrl", {
      type: "String",
      default: "https://app.aplos.com",
    });
    const aplosBaseUrl = new CfnParameter(this, "AplosBaseUrl", {
      type: "String",
      default: "https://app.aplos.com",
    });
    const aplosEndpoint = new CfnParameter(this, "AplosEndpoint", {
      type: "String",
      default: "/hermes/api/v1/contributions",
    });
    const klaviyoMetricName = new CfnParameter(this, "KlaviyoMetricName", {
      type: "String",
      default: "Faith Home Donation",
    });
    const aplosSyncAlarmEmail = new CfnParameter(
      this,
      "AplosSyncAlarmEmail",
      {
        type: "String",
        default: "thon.becker+faithhome-alerts@gmail.com",
        description:
          "Optional email address to subscribe to Aplos sync Lambda failure alerts.",
      },
    );
    const hasAplosSyncAlarmEmail = new CfnCondition(
      this,
      "HasAplosSyncAlarmEmail",
      {
        expression: Fn.conditionNot(
          Fn.conditionEquals(aplosSyncAlarmEmail.valueAsString, ""),
        ),
      },
    );

    // Create CloudFront site with cost and security optimizations
    new CreateCloudfrontSite(this, "WebsiteFaithHome", {
      websiteFolder: "../build",
      indexDoc: "index.html",
      hostedZone: "faithhomerestoration.org",
      domain: "www.faithhomerestoration.org",
      // Cost optimization: Use PriceClass_100 (North America & Europe only)
      // This reduces CloudFront costs by ~40-50% for US-based nonprofits
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      // Security: Enable IPv6 for better accessibility and security
      enableIpv6: true,
      // Security: Enable security headers policy (CSP, HSTS, X-Frame-Options, etc.)
      enableSecurityHeaders: true,
      // Optional: Enable CloudFront access logging for security monitoring
      // enableLogging: true,  // Uncomment to enable (adds minimal cost)
    });

    // HTTPS redirect from apex domain to www subdomain
    new HttpsRedirect(this, "Redirect", {
      recordNames: ["faithhomerestoration.org"],
      targetDomain: "www.faithhomerestoration.org",
      zone: route53.HostedZone.fromHostedZoneAttributes(this, "HostedZone", {
        hostedZoneId: "Z0878553POS6ZQYYVRG9",
        zoneName: "faithhomerestoration.org",
      }),
    });

    const klaviyoSecret = new secretsmanager.Secret(this, "KlaviyoApiKeySecret", {
      secretName: klaviyoApiKeySecretName.valueAsString,
      secretStringValue: SecretValue.unsafePlainText(
        "REPLACE_WITH_REAL_KLAVIYO_API_KEY",
      ),
      description:
        "Placeholder Klaviyo private API key for Faith Home Aplos sync. Replace after deploy.",
    });
    const aplosPrivateKeySecret = new secretsmanager.Secret(
      this,
      "AplosPrivateKeySecret",
      {
        secretName: aplosPrivateKeySecretName.valueAsString,
        secretStringValue: SecretValue.unsafePlainText(
          JSON.stringify({
            PRIVATE_KEY: "REPLACE_WITH_REAL_APLOS_PRIVATE_KEY",
          }),
        ),
        description:
          "Placeholder Aplos private key for Faith Home donation sync. Replace after deploy.",
      },
    );
    const syncStateParameter = new ssm.StringParameter(this, "AplosSyncState", {
      parameterName: "/faith-home/aplos-klaviyo/sync-state",
      stringValue: JSON.stringify({
        lastSuccessfulSyncAt: null,
        processedContributionIds: [],
      }),
    });
    const aplosToKlaviyoLogGroup = new logs.LogGroup(
      this,
      "AplosToKlaviyoLogGroup",
      {
        retention: logs.RetentionDays.THREE_MONTHS,
      },
    );

    const aplosToKlaviyoFunction = new lambdaNodejs.NodejsFunction(
      this,
      "AplosToKlaviyoFunction",
      {
        runtime: lambda.Runtime.NODEJS_22_X,
        entry: path.join(__dirname, "..", "lambda", "aplos-to-klaviyo.ts"),
        handler: "handler",
        timeout: Duration.minutes(2),
        memorySize: 512,
        logGroup: aplosToKlaviyoLogGroup,
        environment: {
          KLAVIYO_API_KEY_SECRET_NAME: klaviyoApiKeySecretName.valueAsString,
          KLAVIYO_BASE_URL: klaviyoBaseUrl.valueAsString,
          APLOS_CLIENT_ID: aplosClientId.valueAsString,
          APLOS_PRIVATE_KEY_SECRET_NAME:
            aplosPrivateKeySecretName.valueAsString,
          APLOS_AUTH_BASE_URL: aplosAuthBaseUrl.valueAsString,
          APLOS_BASE_URL: aplosBaseUrl.valueAsString,
          APLOS_ENDPOINT: aplosEndpoint.valueAsString,
          APLOS_SYNC_STATE_PARAM_NAME: syncStateParameter.parameterName,
          KLAVIYO_METRIC_NAME: klaviyoMetricName.valueAsString,
        },
        bundling: {
          target: "node22",
        },
      },
    );

    klaviyoSecret.grantRead(aplosToKlaviyoFunction);
    aplosPrivateKeySecret.grantRead(aplosToKlaviyoFunction);
    syncStateParameter.grantRead(aplosToKlaviyoFunction);
    syncStateParameter.grantWrite(aplosToKlaviyoFunction);

    new events.Rule(this, "AplosToKlaviyoSchedule", {
      schedule: events.Schedule.rate(Duration.minutes(30)),
      targets: [new targets.LambdaFunction(aplosToKlaviyoFunction)],
    });

    const aplosSyncAlarmTopic = new sns.Topic(
      this,
      "AplosToKlaviyoAlarmTopic",
      {
        displayName: "Faith Home Aplos sync alerts",
      },
    );
    const aplosSyncAlarmSubscription = new sns.CfnSubscription(
      this,
      "AplosToKlaviyoAlarmEmailSubscription",
      {
        protocol: "email",
        topicArn: aplosSyncAlarmTopic.topicArn,
        endpoint: aplosSyncAlarmEmail.valueAsString,
      },
    );
    aplosSyncAlarmSubscription.cfnOptions.condition = hasAplosSyncAlarmEmail;

    const aplosSyncErrorAlarm = new cloudwatch.Alarm(
      this,
      "AplosToKlaviyoErrorAlarm",
      {
        metric: aplosToKlaviyoFunction.metricErrors({
          period: Duration.minutes(30),
          statistic: "Sum",
        }),
        threshold: 1,
        evaluationPeriods: 1,
        comparisonOperator:
          cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        alarmDescription:
          "Aplos to Klaviyo sync Lambda failed at least once in a 30-minute period.",
      },
    );
    aplosSyncErrorAlarm.addAlarmAction(
      new cloudwatchActions.SnsAction(aplosSyncAlarmTopic),
    );
  }
}
