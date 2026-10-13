import {
  Duration,
  Stack,
  StackProps,
  CfnParameter,
  SecretValue,
} from "aws-cdk-lib";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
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
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as route53targets from "aws-cdk-lib/aws-route53-targets";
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
    const aplosSyncAlarmTopicArn = new CfnParameter(
      this,
      "AplosSyncAlarmTopicArn",
      {
        type: "String",
        default:
          "arn:aws:sns:us-east-1:664759038511:nextcloud-monitoring-stack-NextcloudRecoveryTopic032445D7-yZKC3bssjsY2",
        description:
          "Existing SNS topic ARN for Aplos sync Lambda failure alerts.",
      },
    );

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

    // PostHog CloudFront proxy: https://posthog.com/docs/advanced/proxy/cloudfront
    // /ingest/static/* and /ingest/array/* go to the assets origin. Everything
    // else under /ingest/* goes to the ingestion API with caching disabled.
    const posthogApiOrigin = new origins.HttpOrigin("us.i.posthog.com", {
      protocolPolicy: cloudfront.OriginProtocolPolicy.HTTPS_ONLY,
    });
    const posthogAssetsOrigin = new origins.HttpOrigin(
      "us-assets.i.posthog.com",
      {
        protocolPolicy: cloudfront.OriginProtocolPolicy.HTTPS_ONLY,
      },
    );
    const stripIngestPrefix = new cloudfront.Function(
      this,
      "StripIngestPrefix",
      {
        comment: "Remove the /ingest prefix before forwarding to PostHog.",
        code: cloudfront.FunctionCode.fromFile({
          filePath: path.join(
            __dirname,
            "..",
            "cloudfront",
            "strip-ingest-prefix.js",
          ),
        }),
      },
    );
    const posthogStaticCachePolicy = new cloudfront.CachePolicy(
      this,
      "PostHogStaticCachePolicy",
      {
        comment:
          "Cache PostHog static assets and remote config. Vary on Origin, Authorization, and query strings.",
        headerBehavior: cloudfront.CacheHeaderBehavior.allowList(
          "Origin",
          "Authorization",
        ),
        cookieBehavior: cloudfront.CacheCookieBehavior.none(),
        queryStringBehavior: cloudfront.CacheQueryStringBehavior.all(),
        enableAcceptEncodingGzip: true,
        enableAcceptEncodingBrotli: true,
        minTtl: Duration.seconds(0),
        defaultTtl: Duration.days(1),
        maxTtl: Duration.days(365),
      },
    );
    const posthogStaticOriginRequestPolicy = new cloudfront.OriginRequestPolicy(
      this,
      "PostHogStaticOriginRequestPolicy",
      {
        comment:
          "Forward Origin and every query string to the PostHog assets origin.",
        headerBehavior: cloudfront.OriginRequestHeaderBehavior.allowList(
          "Origin",
        ),
        cookieBehavior: cloudfront.OriginRequestCookieBehavior.none(),
        queryStringBehavior:
          cloudfront.OriginRequestQueryStringBehavior.all(),
      },
    );
    // Authorization cannot be listed on an origin request policy. A zero-TTL
    // cache policy forwards it without storing a response.
    const posthogApiCachePolicy = new cloudfront.CachePolicy(
      this,
      "PostHogApiCachePolicy",
      {
        comment:
          "Do not cache PostHog API responses. Still forward Origin, Authorization, and query strings.",
        headerBehavior: cloudfront.CacheHeaderBehavior.allowList(
          "Origin",
          "Authorization",
        ),
        cookieBehavior: cloudfront.CacheCookieBehavior.none(),
        queryStringBehavior: cloudfront.CacheQueryStringBehavior.all(),
        minTtl: Duration.seconds(0),
        defaultTtl: Duration.seconds(0),
        maxTtl: Duration.seconds(0),
      },
    );
    const posthogApiOriginRequestPolicy = new cloudfront.OriginRequestPolicy(
      this,
      "PostHogApiOriginRequestPolicy",
      {
        comment:
          "Forward content type and CORS preflight headers. Authorization is forwarded by the zero-TTL cache policy.",
        headerBehavior: cloudfront.OriginRequestHeaderBehavior.allowList(
          "Origin",
          "Content-Type",
          "Access-Control-Request-Headers",
          "Access-Control-Request-Method",
        ),
        cookieBehavior: cloudfront.OriginRequestCookieBehavior.none(),
        queryStringBehavior:
          cloudfront.OriginRequestQueryStringBehavior.all(),
      },
    );
    const stripIngestAssociation: cloudfront.FunctionAssociation = {
      function: stripIngestPrefix,
      eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
    };
    const posthogAssetsBehavior = (): cloudfront.BehaviorOptions => ({
      origin: posthogAssetsOrigin,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
      cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD_OPTIONS,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      cachePolicy: posthogStaticCachePolicy,
      originRequestPolicy: posthogStaticOriginRequestPolicy,
      responseHeadersPolicy:
        cloudfront.ResponseHeadersPolicy
          .CORS_ALLOW_ALL_ORIGINS_WITH_PREFLIGHT_AND_SECURITY_HEADERS,
      functionAssociations: [stripIngestAssociation],
    });
    const posthogApiBehavior: cloudfront.BehaviorOptions = {
      origin: posthogApiOrigin,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      cachePolicy: posthogApiCachePolicy,
      originRequestPolicy: posthogApiOriginRequestPolicy,
      functionAssociations: [stripIngestAssociation],
    };

    // Create CloudFront site with cost and security optimizations
    new CreateCloudfrontSite(this, "WebsiteFaithHome", {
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
      additionalBehaviors: {
        "/ingest/static/*": posthogAssetsBehavior(),
        "/ingest/array/*": posthogAssetsBehavior(),
        "/ingest/*": posthogApiBehavior,
      },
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

    const aplosSyncAlarmTopic = sns.Topic.fromTopicArn(
      this,
      "AplosToKlaviyoAlarmTopic",
      aplosSyncAlarmTopicArn.valueAsString,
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
      new cloudwatchActions.SnsAction(aplosSyncAlarmTopic),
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
        },
        bundling: { target: "node24" },
      },
    );
    klaviyoSecret.grantRead(newsletterFunction);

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
