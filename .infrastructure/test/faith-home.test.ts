import * as cdk from "aws-cdk-lib";
import { Template, Match } from "aws-cdk-lib/assertions";
import { FaithHomeStack } from "../lib/faith-home-stack";

describe("FaithHomeStack", () => {
  let template: Template;

  beforeAll(() => {
    const app = new cdk.App();
    const stack = new FaithHomeStack(app, "TestStack", {
      env: {
        account: "123456789012",
        region: "us-east-1",
      },
    });
    template = Template.fromStack(stack);
  });

  test("S3 bucket has public access blocked", () => {
    template.hasResourceProperties("AWS::S3::Bucket", {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
  });

  test("CloudFront distributions exist (main site + redirect)", () => {
    // Should have 2 distributions: one for www and one for apex redirect
    template.resourceCountIs("AWS::CloudFront::Distribution", 2);
  });

  test("CloudFront distribution uses price class 100", () => {
    template.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        PriceClass: "PriceClass_100",
      }),
    });
  });

  test("CloudFront distribution has IPv6 enabled", () => {
    template.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        IPV6Enabled: true,
      }),
    });
  });

  test("CloudFront response headers policy includes security headers", () => {
    // The construct should create a response headers policy when enableSecurityHeaders is true
    template.resourceCountIs("AWS::CloudFront::ResponseHeadersPolicy", 1);
  });

  test("Route53 records are created", () => {
    // Should have DNS records for the domains
    const recordSets = template.findResources("AWS::Route53::RecordSet");
    expect(Object.keys(recordSets).length).toBeGreaterThanOrEqual(2);
  });

  test("Certificate is created for the domain", () => {
    // ACM certificate should be created
    const certificates = template.findResources(
      "AWS::CertificateManager::Certificate",
    );
    expect(Object.keys(certificates).length).toBeGreaterThanOrEqual(1);
  });

  test("Aplos to Klaviyo Lambda is created on a schedule", () => {
    template.hasResourceProperties("AWS::Lambda::Function", {
      Handler: "index.handler",
      Runtime: "nodejs24.x",
      Timeout: 120,
    });

    template.hasResourceProperties("AWS::Events::Rule", {
      ScheduleExpression: "rate(30 minutes)",
    });
  });

  test("Aplos to Klaviyo Lambda has failure monitoring", () => {
    template.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmActions: [
        {
          Ref: "AplosSyncAlarmTopicArn",
        },
      ],
      ComparisonOperator: "GreaterThanOrEqualToThreshold",
      EvaluationPeriods: 1,
      Threshold: 1,
      TreatMissingData: "notBreaching",
    });
  });

  test("Aplos to Klaviyo Lambda logs have bounded retention", () => {
    template.hasResourceProperties("AWS::Logs::LogGroup", {
      RetentionInDays: 90,
    });
  });

  test("Aplos sync state parameter is created", () => {
    template.hasResourceProperties("AWS::SSM::Parameter", {
      Name: "/faith-home/aplos-klaviyo/sync-state",
      Type: "String",
    });
  });

  test("CloudFront serves clean URLs and the 404 page", () => {
    template.hasResourceProperties("AWS::CloudFront::Function", {
      FunctionCode: Match.stringLikeRegexp("index\\.html"),
    });

    template.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        DefaultRootObject: "index.html",
        CustomErrorResponses: Match.arrayWith([
          Match.objectLike({
            ErrorCode: 403,
            ResponseCode: 404,
            ResponsePagePath: "/404.html",
          }),
          Match.objectLike({
            ErrorCode: 404,
            ResponseCode: 404,
            ResponsePagePath: "/404.html",
          }),
        ]),
        DefaultCacheBehavior: Match.objectLike({
          FunctionAssociations: Match.arrayWith([
            Match.objectLike({
              EventType: "viewer-request",
            }),
          ]),
        }),
      }),
    });
  });

  test("CloudFront proxies PostHog through /ingest", () => {
    template.hasResourceProperties("AWS::CloudFront::Function", {
      FunctionCode: Match.stringLikeRegexp("/ingest"),
    });

    template.hasResourceProperties("AWS::CloudFront::CachePolicy", {
      CachePolicyConfig: Match.objectLike({
        MinTTL: 0,
        DefaultTTL: 0,
        MaxTTL: 0,
        ParametersInCacheKeyAndForwardedToOrigin: Match.objectLike({
          CookiesConfig: { CookieBehavior: "none" },
          QueryStringsConfig: { QueryStringBehavior: "all" },
          HeadersConfig: Match.objectLike({
            HeaderBehavior: "whitelist",
            Headers: ["Origin", "Authorization"],
          }),
        }),
      }),
    });

    template.hasResourceProperties("AWS::CloudFront::CachePolicy", {
      CachePolicyConfig: Match.objectLike({
        MinTTL: 0,
        DefaultTTL: 86400,
        ParametersInCacheKeyAndForwardedToOrigin: Match.objectLike({
          CookiesConfig: { CookieBehavior: "none" },
          QueryStringsConfig: { QueryStringBehavior: "all" },
        }),
      }),
    });

    template.hasResourceProperties("AWS::CloudFront::OriginRequestPolicy", {
      OriginRequestPolicyConfig: Match.objectLike({
        CookiesConfig: { CookieBehavior: "none" },
        QueryStringsConfig: { QueryStringBehavior: "all" },
        HeadersConfig: Match.objectLike({
          HeaderBehavior: "whitelist",
          Headers: [
            "Origin",
            "Content-Type",
            "Access-Control-Request-Headers",
            "Access-Control-Request-Method",
          ],
        }),
      }),
    });

    template.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        Origins: Match.arrayWith([
          Match.objectLike({ DomainName: "us-assets.i.posthog.com" }),
          Match.objectLike({ DomainName: "us.i.posthog.com" }),
        ]),
        CacheBehaviors: Match.arrayWith([
          Match.objectLike({
            PathPattern: "/ingest/static/*",
            AllowedMethods: Match.arrayWith(["GET", "POST", "DELETE"]),
            CachePolicyId: Match.objectLike({ Ref: Match.anyValue() }),
          }),
          Match.objectLike({
            PathPattern: "/ingest/array/*",
            AllowedMethods: Match.arrayWith(["GET", "POST", "DELETE"]),
          }),
          Match.objectLike({
            PathPattern: "/ingest/*",
            AllowedMethods: Match.arrayWith(["GET", "POST", "DELETE"]),
            CachePolicyId: { Ref: Match.stringLikeRegexp("PostHogApiCachePolicy") },
          }),
        ]),
      }),
    });
  });

  test("newsletter CORS allows htmx request headers", () => {
    template.hasResourceProperties("AWS::ApiGateway::Method", {
      HttpMethod: "OPTIONS",
      Integration: Match.objectLike({
        IntegrationResponses: Match.arrayWith([
          Match.objectLike({
            ResponseParameters: Match.objectLike({
              "method.response.header.Access-Control-Allow-Headers":
                Match.stringLikeRegexp("HX-Request"),
            }),
          }),
        ]),
      }),
    });
  });

  test("Placeholder secrets are created for Aplos sync", () => {
    template.hasResourceProperties("AWS::SecretsManager::Secret", {
      Name: {
        Ref: "KlaviyoApiKeySecretName",
      },
    });

    template.hasResourceProperties("AWS::SecretsManager::Secret", {
      Name: {
        Ref: "AplosPrivateKeySecretName",
      },
    });
  });
});
