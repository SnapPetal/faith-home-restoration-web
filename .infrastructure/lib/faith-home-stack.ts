import {
  Stack,
  StackProps,
  CfnParameter,
  Duration,
} from "aws-cdk-lib";
import * as route53 from "aws-cdk-lib/aws-route53";
import { Construct } from "constructs";
import { CreateCloudfrontSite } from "cdk-simplewebsite-deploy";
import { HttpsRedirect } from "aws-cdk-lib/aws-route53-patterns";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as path from "path";

export class FaithHomeStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    new CreateCloudfrontSite(this, "WebsiteFaithHome", {
      websiteFolder: "../build",
      indexDoc: "index.html",
      hostedZone: "faithhomerestoration.org",
      domain: "www.faithhomerestoration.org",
    });

    new HttpsRedirect(this, "Redirect", {
      recordNames: ["faithhomerestoration.org"],
      targetDomain: "www.faithhomerestoration.org",
      zone: route53.HostedZone.fromHostedZoneAttributes(this, "HostedZone", {
        hostedZoneId: "Z0878553POS6ZQYYVRG9",
        zoneName: "faithhomerestoration.org",
      }),
    });

    // Parameters for Klaviyo integration
    const klaviyoSecretName = new CfnParameter(
      this,
      "KlaviyoApiKeySecretName",
      {
        type: "String",
        description:
          "Name of the Secrets Manager secret holding the Klaviyo API key (raw string or JSON with KLAVIYO_API_KEY).",
        default: "KlaviyoApiKey",
      },
    );

    const klaviyoBaseUrl = new CfnParameter(this, "KlaviyoBaseUrl", {
      type: "String",
      description: "Base URL for Klaviyo API.",
      default: "https://a.klaviyo.com",
    });

    // Parameters for Aplos integration
    const aplosSecretName = new CfnParameter(this, "AplosApiKeySecretName", {
      type: "String",
      description:
        "Name of the Secrets Manager secret holding the Aplos API key/token (raw string or JSON with APLOS_API_KEY).",
      default: "AplosApiKey",
    });

    const aplosBaseUrl = new CfnParameter(this, "AplosBaseUrl", {
      type: "String",
      description: "Base URL for Aplos API.",
      default: "https://api.aplos.com",
    });

    // Import secret references and grant read to Lambda
    const klaviyoSecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      "KlaviyoSecret",
      klaviyoSecretName.valueAsString,
    );

    const aplosSecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      "AplosSecret",
      aplosSecretName.valueAsString,
    );

    // Scheduled Lambda to fetch from Aplos and create a Klaviyo event
    const aplosToKlaviyoFn = new NodejsFunction(
      this,
      "AplosToKlaviyoFunction",
      {
        entry: path.join(__dirname, "../lambda/aplos-to-klaviyo.ts"),
        handler: "handler",
        runtime: Runtime.NODEJS_18_X,
        timeout: Duration.seconds(30),
        environment: {
          KLAVIYO_API_KEY_SECRET_NAME: klaviyoSecretName.valueAsString,
          KLAVIYO_BASE_URL: klaviyoBaseUrl.valueAsString,
          APLOS_API_KEY_SECRET_NAME: aplosSecretName.valueAsString,
          APLOS_BASE_URL: aplosBaseUrl.valueAsString,
          // Optional overrides
          APLOS_ENDPOINT: "/api/v1/donations",
          APLOS_AUTH_SCHEME: "Bearer",
        },
        bundling: {
          externalModules: ["aws-sdk"],
          target: "node18",
          platform: "node",
        },
      },
    );

    klaviyoSecret.grantRead(aplosToKlaviyoFn);
    aplosSecret.grantRead(aplosToKlaviyoFn);

    // EventBridge rule to run once per day
    const dailyRule = new events.Rule(this, "DailyAplosSyncRule", {
      schedule: events.Schedule.rate(Duration.days(1)),
    });
    dailyRule.addTarget(new targets.LambdaFunction(aplosToKlaviyoFn));
  }
}
