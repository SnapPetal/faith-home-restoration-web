import {
  CfnOutput,
  Stack,
  StackProps,
  CfnParameter,
  Duration,
} from "aws-cdk-lib";
import * as route53 from "aws-cdk-lib/aws-route53";
import { Construct } from "constructs";
import { CreateCloudfrontSite } from "cdk-simplewebsite-deploy";
import { HttpsRedirect } from "aws-cdk-lib/aws-route53-patterns";
import * as apigw from "aws-cdk-lib/aws-apigateway";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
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

    // Import the secret reference and grant read to Lambda
    const klaviyoSecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      "KlaviyoSecret",
      klaviyoSecretName.valueAsString,
    );

    // Lambda to forward webhook calls to Klaviyo
    const webhookFn = new NodejsFunction(this, "KlaviyoWebhookFunction", {
      entry: path.join(__dirname, "../lambda/klaviyo-webhook.ts"),
      handler: "handler",
      runtime: Runtime.NODEJS_18_X,
      timeout: Duration.seconds(10),
      environment: {
        KLAVIYO_API_KEY_SECRET_NAME: klaviyoSecretName.valueAsString,
        KLAVIYO_BASE_URL: klaviyoBaseUrl.valueAsString,
      },
      bundling: {
        externalModules: ["aws-sdk"],
        target: "node18",
        platform: "node",
      },
    });

    klaviyoSecret.grantRead(webhookFn);

    // API Gateway REST API with POST /klaviyo-webhook
    const api = new apigw.RestApi(this, "WebhookApi", {
      restApiName: "FaithHomeWebhookApi",
      defaultCorsPreflightOptions: {
        allowOrigins: apigw.Cors.ALL_ORIGINS,
        allowMethods: ["OPTIONS", "POST"],
        allowHeaders: ["Content-Type", "Authorization"],
      },
      deployOptions: {
        stageName: "prod",
      },
    });

    const resource = api.root.addResource("klaviyo-webhook");
    resource.addMethod(
      "POST",
      new apigw.LambdaIntegration(webhookFn, { proxy: true }),
    );

    new CfnOutput(this, "KlaviyoWebhookUrl", {
      value: api.urlForPath("/klaviyo-webhook"),
    });
  }
}
