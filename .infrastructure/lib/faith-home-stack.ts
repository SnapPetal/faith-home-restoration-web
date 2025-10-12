import { Stack, StackProps, CfnParameter, Duration } from "aws-cdk-lib";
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

    // Parameters for Aplos integration (public-key auth)
    const aplosClientId = new CfnParameter(this, "AplosClientId", {
      type: "String",
      description: "Aplos API Client ID for requesting access tokens.",
      default: "",
    });

    const aplosPrivateKeySecretName = new CfnParameter(
      this,
      "AplosPrivateKeySecretName",
      {
        type: "String",
        description:
          "Name of the Secrets Manager secret containing the PEM-encoded private key used to decrypt Aplos access tokens (raw string or JSON with PRIVATE_KEY/APLOS_PRIVATE_KEY).",
        default: "AplosPrivateKey",
      },
    );

    const aplosBaseUrl = new CfnParameter(this, "AplosBaseUrl", {
      type: "String",
      description: "Base URL for Aplos data API.",
      default: "https://api.aplos.com",
    });

    const aplosAuthBaseUrl = new CfnParameter(this, "AplosAuthBaseUrl", {
      type: "String",
      description:
        "Base URL for Aplos auth API (used to retrieve encrypted access tokens).",
      default: "https://app.aplos.com",
    });

    const aplosAccessTokenParamName = new CfnParameter(
      this,
      "AplosAccessTokenParamName",
      {
        type: "String",
        description:
          "Query parameter name to include the decrypted access token on Aplos API requests.",
        default: "access_token",
      },
    );

    // Import secret references and grant read to Lambda
    const klaviyoSecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      "KlaviyoSecret",
      klaviyoSecretName.valueAsString,
    );

    const aplosPrivateKeySecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      "AplosPrivateKeySecret",
      aplosPrivateKeySecretName.valueAsString,
    );

    // Scheduled Lambda to fetch from Aplos and create a Klaviyo event
    const aplosToKlaviyoFn = new NodejsFunction(
      this,
      "AplosToKlaviyoFunction",
      {
        entry: path.join(__dirname, "../lambda/aplos-to-klaviyo.js"),
        handler: "handler",
        runtime: Runtime.NODEJS_22_X,
        timeout: Duration.seconds(30),
        environment: {
          KLAVIYO_API_KEY_SECRET_NAME: klaviyoSecretName.valueAsString,
          KLAVIYO_BASE_URL: klaviyoBaseUrl.valueAsString,

          // Aplos public-key auth
          APLOS_CLIENT_ID: aplosClientId.valueAsString,
          APLOS_PRIVATE_KEY_SECRET_NAME:
            aplosPrivateKeySecretName.valueAsString,
          APLOS_AUTH_BASE_URL: aplosAuthBaseUrl.valueAsString,

          // Data API base and endpoint
          APLOS_BASE_URL: aplosBaseUrl.valueAsString,
          APLOS_ENDPOINT: "/api/v1/contributions",
          APLOS_ACCOUNT_ID: new CfnParameter(this, "AplosAccountId", {
            type: "String",
            description:
              "Optional Aplos account (organization) ID to include in requests.",
            default: "",
          }).valueAsString,

          // How to pass the token to data API
          APLOS_ACCESS_TOKEN_PARAM_NAME:
            aplosAccessTokenParamName.valueAsString,
        },
        bundling: {
          externalModules: ["aws-sdk"],
          target: "node22",
          platform: "node",
        },
      },
    );

    klaviyoSecret.grantRead(aplosToKlaviyoFn);
    aplosPrivateKeySecret.grantRead(aplosToKlaviyoFn);

    // EventBridge rule to run once per day
    const dailyRule = new events.Rule(this, "DailyAplosSyncRule", {
      schedule: events.Schedule.rate(Duration.days(1)),
    });
    dailyRule.addTarget(new targets.LambdaFunction(aplosToKlaviyoFn));
  }
}
