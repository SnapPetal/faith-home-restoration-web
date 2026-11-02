import {
  Duration,
  RemovalPolicy,
  Stack,
  StackProps,
  CfnParameter,
  SecretValue,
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
import * as iam from "aws-cdk-lib/aws-iam";
import * as sns from "aws-cdk-lib/aws-sns";
import * as subscriptions from "aws-cdk-lib/aws-sns-subscriptions";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as ses from "aws-cdk-lib/aws-ses";
import * as route53targets from "aws-cdk-lib/aws-route53-targets";
import * as path from "path";
import { preserveWebsiteIdentities } from "./preserve-website-identities";

// Static CloudFront responses cannot use a per-request nonce. 'unsafe-inline'
// allows the GA4 gtag snippet. 'unsafe-eval' is required by Alpine.js.
const googleAnalyticsContentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self' https://api.faithhomerestoration.org",
  [
    "script-src",
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "https://www.googletagmanager.com",
    "https://www.google-analytics.com",
    "https://region1.google-analytics.com",
    "https://*.google-analytics.com",
    "https://www.googleadservices.com",
    "https://www.google.com",
    "https://www.gstatic.com",
    "https://googleads.g.doubleclick.net",
    "https://pagead2.googlesyndication.com",
  ].join(" "),
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  [
    "img-src",
    "'self'",
    "data:",
    "https://www.googletagmanager.com",
    "https://www.google-analytics.com",
    "https://region1.google-analytics.com",
    "https://*.google-analytics.com",
    "https://www.google.com",
    "https://www.googleadservices.com",
    "https://googleads.g.doubleclick.net",
    "https://*.g.doubleclick.net",
    "https://pagead2.googlesyndication.com",
    "https://ad.doubleclick.net",
  ].join(" "),
  [
    "connect-src",
    "'self'",
    "https://api.faithhomerestoration.org",
    "https://www.googletagmanager.com",
    "https://*.googletagmanager.com",
    "https://www.google-analytics.com",
    "https://region1.google-analytics.com",
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://www.google.com",
    "https://www.gstatic.com",
    "https://google.com",
    "https://www.googleadservices.com",
    "https://pagead2.googlesyndication.com",
    "https://googleads.g.doubleclick.net",
    "https://*.g.doubleclick.net",
    "https://stats.g.doubleclick.net",
    "https://ad.doubleclick.net",
    "https://td.doubleclick.net",
  ].join(" "),
  "frame-src https://www.googletagmanager.com https://td.doubleclick.net https://www.google.com https://recaptcha.google.com",
].join("; ");

const amyEmail = "amycrawford@faithhomerestoration.org";
const boardEmail = "board@faithhomerestoration.org";
// Volunteer signups go to this address only. Change it when a coordinator
// should receive them directly. Amy already receives board@ mail.
const volunteerCoordinatorEmail = boardEmail;
// Thon creates this secret in Secrets Manager and sets the reCAPTCHA secret key.
// The Lambdas fail open until that value exists.
const recaptchaSecretName = "faith-home/recaptcha";

// HttpsRedirect answers HTTP with a 301 to https:// on the same host, then
// fetches an S3 website origin for the hop to www. That origin is what makes
// http://faithhomerestoration.org slow or time out. allow-all lets this
// viewer-request function return one 301 straight to https://www.
function forceDirectApexRedirect(redirect: Construct): void {
  const distributions = redirect.node
    .findAll()
    .filter(
      (child): child is cloudfront.CfnDistribution =>
        child instanceof cloudfront.CfnDistribution,
    );
  if (distributions.length !== 1) {
    throw new Error(
      `Expected the apex redirect to own one CloudFront distribution, found ${distributions.length}.`,
    );
  }
  const redirectFunction = new cloudfront.Function(
    redirect,
    "ApexToWwwFunction",
    {
      comment:
        "301 http:// and https://faithhomerestoration.org to https://www.faithhomerestoration.org.",
      code: cloudfront.FunctionCode.fromFile({
        filePath: path.join(__dirname, "..", "cloudfront", "apex-to-www.js"),
      }),
    },
  );
  distributions[0].addPropertyOverride(
    "DistributionConfig.DefaultCacheBehavior.ViewerProtocolPolicy",
    "allow-all",
  );
  distributions[0].addPropertyOverride(
    "DistributionConfig.DefaultCacheBehavior.FunctionAssociations",
    [
      {
        EventType: "viewer-request",
        FunctionARN: redirectFunction.functionArn,
      },
    ],
  );
}

function applyGoogleAnalyticsContentSecurityPolicy(website: Construct): void {
  const policy = website.node.findChild(
    "SecurityHeadersPolicy",
  ) as cloudfront.ResponseHeadersPolicy;
  const cfnPolicy = policy.node
    .defaultChild as cloudfront.CfnResponseHeadersPolicy;
  // Preserve the existing production header; v3 removed this library default.
  cfnPolicy.addPropertyOverride(
    "ResponseHeadersPolicyConfig.SecurityHeadersConfig.XSSProtection",
    { Protection: true, ModeBlock: true, Override: true },
  );
  cfnPolicy.addPropertyOverride(
    "ResponseHeadersPolicyConfig.SecurityHeadersConfig.ContentSecurityPolicy",
    {
      ContentSecurityPolicy: googleAnalyticsContentSecurityPolicy,
      Override: true,
    },
  );
}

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

    const cleanUrlsFunction = new cloudfront.Function(
      this,
      "CleanUrlsFunction",
      {
        comment: "Rewrite extensionless paths to index.html for clean URLs.",
        code: cloudfront.FunctionCode.fromFile({
          filePath: path.join(__dirname, "..", "cloudfront", "clean-urls.js"),
        }),
      },
    );

    // Create CloudFront site with cost and security optimizations
    const website = new CreateCloudfrontSite(this, "WebsiteFaithHome", {
      websiteFolder: "../dist",
      indexDoc: "index.html",
      errorDoc: "404.html",
      hostedZone: "faithhomerestoration.org",
      domain: "www.faithhomerestoration.org",
      functionAssociations: [
        {
          eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
          function: cleanUrlsFunction,
        },
      ],
      customErrorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 404,
          responsePagePath: "/404.html",
        },
        {
          httpStatus: 404,
          responseHttpStatus: 404,
          responsePagePath: "/404.html",
        },
      ],
      // Cost optimization: Use PriceClass_100 (North America & Europe only)
      // This reduces CloudFront costs by ~40-50% for US-based nonprofits
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      // Security: Enable IPv6 for better accessibility and security
      enableIpv6: true,
      // Security headers (HSTS, X-Frame-Options, and the Google Analytics CSP).
      enableSecurityHeaders: true,
      // Optional: Enable CloudFront access logging for security monitoring
      // enableLogging: true,  // Uncomment to enable (adds minimal cost)
    });
    preserveWebsiteIdentities(website);
    applyGoogleAnalyticsContentSecurityPolicy(website);

    // HTTPS redirect from apex domain to www subdomain
    const apexRedirect = new HttpsRedirect(this, "Redirect", {
      recordNames: ["faithhomerestoration.org"],
      targetDomain: "www.faithhomerestoration.org",
      zone: route53.HostedZone.fromHostedZoneAttributes(this, "HostedZone", {
        hostedZoneId: "Z0878553POS6ZQYYVRG9",
        zoneName: "faithhomerestoration.org",
      }),
    });
    forceDirectApexRedirect(apexRedirect);

    const klaviyoSecret = new secretsmanager.Secret(
      this,
      "KlaviyoApiKeySecret",
      {
        secretName: klaviyoApiKeySecretName.valueAsString,
        secretStringValue: SecretValue.unsafePlainText(
          "REPLACE_WITH_REAL_KLAVIYO_API_KEY",
        ),
        description:
          "Placeholder Klaviyo private API key for Faith Home Aplos sync. Replace after deploy.",
      },
    );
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
        runtime: lambda.Runtime.NODEJS_24_X,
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
          target: "node24",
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

    const faithHomeAlertsTopic = new sns.Topic(this, "FaithHomeAlerts", {
      topicName: "faith-home-alerts",
      displayName: "Faith Home Alerts",
    });
    faithHomeAlertsTopic.addSubscription(
      new subscriptions.EmailSubscription("thon.becker@gmail.com"),
    );
    faithHomeAlertsTopic.addToResourcePolicy(
      new iam.PolicyStatement({
        actions: ["sns:Publish"],
        principals: [new iam.ServicePrincipal("cloudwatch.amazonaws.com")],
        resources: [faithHomeAlertsTopic.topicArn],
        conditions: {
          StringEquals: {
            "aws:SourceAccount": this.account,
          },
        },
      }),
    );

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
      new cloudwatchActions.SnsAction(faithHomeAlertsTopic),
    );

    const newsletterCertificate = new acm.Certificate(
      this,
      "NewsletterApiCertificate",
      {
        domainName: "api.faithhomerestoration.org",
        validation: acm.CertificateValidation.fromDns(
          route53.HostedZone.fromHostedZoneAttributes(
            this,
            "NewsletterApiHostedZone",
            {
              hostedZoneId: "Z0878553POS6ZQYYVRG9",
              zoneName: "faithhomerestoration.org",
            },
          ),
        ),
      },
    );
    const newsletterLogGroup = new logs.LogGroup(this, "NewsletterLogGroup", {
      retention: logs.RetentionDays.THREE_MONTHS,
    });
    const newsletterFunction = new lambdaNodejs.NodejsFunction(
      this,
      "NewsletterSubscribeFunction",
      {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(__dirname, "..", "lambda", "newsletter-subscribe.ts"),
        handler: "handler",
        timeout: Duration.seconds(15),
        memorySize: 256,
        logGroup: newsletterLogGroup,
        environment: {
          KLAVIYO_API_KEY_SECRET_NAME: klaviyoApiKeySecretName.valueAsString,
          KLAVIYO_BASE_URL: klaviyoBaseUrl.valueAsString,
          KLAVIYO_MARKETING_LIST_ID: "WCLiLQ",
          RECAPTCHA_SECRET_NAME: recaptchaSecretName,
        },
        bundling: { target: "node24" },
      },
    );
    klaviyoSecret.grantRead(newsletterFunction);
    const recaptchaSecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      "RecaptchaSecret",
      recaptchaSecretName,
    );
    recaptchaSecret.grantRead(newsletterFunction);

    const newsletterApi = new apigateway.RestApi(this, "NewsletterApi", {
      restApiName: "Faith Home Newsletter API",
      description: "Email updates signup API for Faith Home Restoration.",
      endpointTypes: [apigateway.EndpointType.REGIONAL],
      defaultCorsPreflightOptions: {
        allowOrigins: [
          "https://www.faithhomerestoration.org",
          "https://faithhomerestoration.org",
        ],
        allowMethods: ["POST", "OPTIONS"],
        allowHeaders: [
          "Content-Type",
          "HX-Request",
          "HX-Target",
          "HX-Trigger",
          "HX-Trigger-Name",
          "HX-Current-URL",
          "HX-Boosted",
          "HX-Prompt",
          "HX-History-Restore-Request",
        ],
      },
      domainName: {
        domainName: "api.faithhomerestoration.org",
        certificate: newsletterCertificate,
        endpointType: apigateway.EndpointType.REGIONAL,
      },
    });
    newsletterApi.root
      .addResource("newsletter")
      .addResource("subscribe")
      .addMethod("POST", new apigateway.LambdaIntegration(newsletterFunction));

    const emailZone = route53.HostedZone.fromHostedZoneAttributes(
      this,
      "SesHostedZone",
      {
        hostedZoneId: "Z0878553POS6ZQYYVRG9",
        zoneName: "faithhomerestoration.org",
      },
    );
    new ses.EmailIdentity(this, "FaithHomeEmailIdentity", {
      identity: ses.Identity.publicHostedZone(emailZone),
      mailFromDomain: "mail.faithhomerestoration.org",
    });

    const formSubmissions = new dynamodb.Table(this, "FormSubmissions", {
      tableName: "faith-home-form-submissions",
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: true,
      },
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const formLogGroup = new logs.LogGroup(this, "FormSubmitLogGroup", {
      retention: logs.RetentionDays.THREE_MONTHS,
    });
    const formFunction = new lambdaNodejs.NodejsFunction(
      this,
      "FormSubmitFunction",
      {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(__dirname, "..", "lambda", "form-submit.ts"),
        handler: "handler",
        timeout: Duration.seconds(20),
        memorySize: 256,
        logGroup: formLogGroup,
        environment: {
          FORM_SUBMISSIONS_TABLE_NAME: formSubmissions.tableName,
          FORM_FROM_EMAIL:
            "Faith Home Restoration <noreply@faithhomerestoration.org>",
          APPLICATION_TO_EMAILS: amyEmail,
          CONTACT_TO_EMAILS: `${amyEmail},${boardEmail}`,
          VOLUNTEER_TO_EMAILS: volunteerCoordinatorEmail,
          STAFF_REPLY_TO_EMAIL: amyEmail,
          RECAPTCHA_SECRET_NAME: recaptchaSecretName,
        },
        bundling: { target: "node24" },
      },
    );
    formSubmissions.grantWriteData(formFunction);
    recaptchaSecret.grantRead(formFunction);
    formFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["ses:SendEmail"],
        resources: [
          `arn:aws:ses:${this.region}:${this.account}:identity/faithhomerestoration.org`,
        ],
      }),
    );
    const formsResource = newsletterApi.root.addResource("forms");
    for (const name of ["apply", "contact", "volunteer"]) {
      formsResource
        .addResource(name)
        .addMethod("POST", new apigateway.LambdaIntegration(formFunction));
    }

    new route53.ARecord(this, "NewsletterApiAlias", {
      zone: route53.HostedZone.fromHostedZoneAttributes(
        this,
        "NewsletterApiAliasHostedZone",
        {
          hostedZoneId: "Z0878553POS6ZQYYVRG9",
          zoneName: "faithhomerestoration.org",
        },
      ),
      recordName: "api",
      target: route53.RecordTarget.fromAlias(
        new route53targets.ApiGatewayDomain(newsletterApi.domainName!),
      ),
    });
  }
}
