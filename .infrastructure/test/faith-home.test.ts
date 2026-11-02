import * as cdk from "aws-cdk-lib";
import { Template, Match } from "aws-cdk-lib/assertions";
import { FaithHomeStack } from "../lib/faith-home-stack";

function faithHomeAlertsTopicRef(template: Template): { Ref: string } {
  const topics = template.findResources("AWS::SNS::Topic", {
    Properties: {
      TopicName: "faith-home-alerts",
      DisplayName: "Faith Home Alerts",
    },
  });
  const logicalIds = Object.keys(topics);
  expect(logicalIds).toHaveLength(1);
  return { Ref: logicalIds[0] };
}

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

  test("v3 preserves every deployed website resource identity", () => {
    const resources = template.toJSON().Resources;
    const expected: Record<string, string> = {
      WebsiteBucket75C24D94: "AWS::S3::Bucket",
      WebsiteBucketPolicyE10E3262: "AWS::S3::BucketPolicy",
      WebsiteBucketAutoDeleteObjectsCustomResource8750E461:
        "Custom::S3AutoDeleteObjects",
      WebsiteDist09C4ADD9: "AWS::CloudFront::Distribution",
      WebsiteDistOrigin1S3OriginAccessControlF8D364E7:
        "AWS::CloudFront::OriginAccessControl",
      WebsiteDeployAwsCliLayer5BC16F29: "AWS::Lambda::LayerVersion",
      WebsiteDeployCustomResource76CF21F1: "Custom::CDKBucketDeployment",
      WebsiteDomainAlias4A867D25: "AWS::Route53::RecordSet",
      WebsiteDomainAliasIpv66976D361: "AWS::Route53::RecordSet",
    };
    for (const [id, type] of Object.entries(expected)) {
      expect(resources[id]?.Type).toBe(type);
    }
    expect(
      Object.keys(resources).filter((id) =>
        /^WebsiteFaithHome(WebsiteBucket|WebsiteDist|WebsiteDeploy|WebsiteDomainAlias)/.test(
          id,
        ),
      ),
    ).toEqual([]);
    expect(
      resources.WebsiteDeployCustomResource76CF21F1.Properties
        .DestinationBucketName,
    ).toEqual({ Ref: "WebsiteBucket75C24D94" });
    expect(
      resources.WebsiteDeployCustomResource76CF21F1.Properties.DistributionId,
    ).toEqual({ Ref: "WebsiteDist09C4ADD9" });
    for (const id of [
      "WebsiteDomainAlias4A867D25",
      "WebsiteDomainAliasIpv66976D361",
    ]) {
      expect(resources[id].Properties.AliasTarget.DNSName).toEqual({
        "Fn::GetAtt": ["WebsiteDist09C4ADD9", "DomainName"],
      });
    }
  });

  test("v3 preserves bucket ownership and origin names", () => {
    const resources = template.toJSON().Resources;
    expect(resources.WebsiteBucket75C24D94.Properties.Tags).toEqual([
      { Key: "aws-cdk:auto-delete-objects", Value: "true" },
      { Key: "aws-cdk:cr-owned:3ed9d438", Value: "true" },
    ]);
    const config = resources.WebsiteDist09C4ADD9.Properties.DistributionConfig;
    expect(config.DefaultCacheBehavior.TargetOriginId).toBe(
      "faithhomeappstackWebsiteDistOrigin1AEBD47DC",
    );
    expect(config.Origins[0].Id).toBe(
      config.DefaultCacheBehavior.TargetOriginId,
    );
    expect(
      resources.WebsiteDistOrigin1S3OriginAccessControlF8D364E7.Properties
        .OriginAccessControlConfig.Name,
    ).toBe("faithhomeappstackWebsiteDistOrigin1S3OriginAccessControlA0ACBD47");
    expect(resources.WebsiteBucket75C24D94.DeletionPolicy).toBe("Delete");
    expect(resources.WebsiteBucket75C24D94.UpdateReplacePolicy).toBe("Delete");
  });

  test("v3 retains the existing XSS response header", () => {
    template.hasResourceProperties("AWS::CloudFront::ResponseHeadersPolicy", {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          XSSProtection: { Protection: true, ModeBlock: true, Override: true },
        }),
      }),
    });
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

  test("CloudFront CSP allows Google Analytics and Ads", () => {
    const policies = template.findResources(
      "AWS::CloudFront::ResponseHeadersPolicy",
    );
    const contentSecurityPolicies = Object.values(policies).map((policy) => {
      const properties = policy.Properties as {
        ResponseHeadersPolicyConfig?: {
          SecurityHeadersConfig?: {
            ContentSecurityPolicy?: { ContentSecurityPolicy?: string };
          };
        };
      };
      return (
        properties.ResponseHeadersPolicyConfig?.SecurityHeadersConfig
          ?.ContentSecurityPolicy?.ContentSecurityPolicy ?? ""
      );
    });
    const csp = contentSecurityPolicies.join("\n");

    for (const domain of [
      "googletagmanager.com",
      "google-analytics.com",
      "region1.google-analytics.com",
      "googleadservices.com",
      "google.com",
      "gstatic.com",
      "recaptcha.google.com",
      "doubleclick.net",
      "api.faithhomerestoration.org",
    ]) {
      expect(csp).toContain(domain);
    }
    expect(csp.toLowerCase()).not.toContain("posthog");

    template.hasResourceProperties("AWS::CloudFront::ResponseHeadersPolicy", {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          ContentSecurityPolicy: Match.objectLike({
            Override: true,
          }),
        }),
      }),
    });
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
      AlarmActions: [faithHomeAlertsTopicRef(template)],
      ComparisonOperator: "GreaterThanOrEqualToThreshold",
      EvaluationPeriods: 1,
      Threshold: 1,
      TreatMissingData: "notBreaching",
      AlarmDescription:
        "Aplos to Klaviyo sync Lambda failed at least once in a 30-minute period.",
    });
  });

  test("Faith Home owns its alert topic and no alarm uses the shared home-web topic", () => {
    const topicRef = faithHomeAlertsTopicRef(template);
    template.resourceCountIs("AWS::SNS::Topic", 1);
    template.hasResourceProperties("AWS::SNS::Topic", {
      TopicName: "faith-home-alerts",
      DisplayName: "Faith Home Alerts",
    });
    template.hasResourceProperties("AWS::SNS::Subscription", {
      Protocol: "email",
      Endpoint: "thon.becker@gmail.com",
      TopicArn: topicRef,
    });
    template.hasResourceProperties("AWS::SNS::TopicPolicy", {
      Topics: [topicRef],
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: "sns:Publish",
            Effect: "Allow",
            Principal: { Service: "cloudwatch.amazonaws.com" },
            Condition: {
              StringEquals: { "aws:SourceAccount": "123456789012" },
            },
          }),
        ]),
      },
    });

    const alarms = template.findResources("AWS::CloudWatch::Alarm");
    expect(Object.keys(alarms).length).toBeGreaterThan(0);

    for (const alarm of Object.values(alarms)) {
      const properties = alarm.Properties as {
        AlarmActions?: unknown[];
        OKActions?: unknown[];
      };
      expect(properties.AlarmActions).toEqual([topicRef]);
      if (properties.OKActions !== undefined) {
        expect(properties.OKActions).toEqual([topicRef]);
      }
    }

    const templateJson = JSON.stringify(template.toJSON());
    expect(templateJson).not.toContain("nextcloud-monitoring-stack");
    expect(templateJson).not.toContain("NextcloudRecoveryTopic");
    expect(templateJson).not.toContain("AplosSyncAlarmTopicArn");
    expect(templateJson).not.toContain("yZKC3bssjsY2");
    expect(templateJson).not.toContain("Operations Alerts");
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

  test("HTTP and HTTPS apex requests 301 directly to https://www", () => {
    const functions = template.findResources("AWS::CloudFront::Function");
    const redirectCode = Object.values(functions)
      .map((resource) => {
        const properties = resource.Properties as { FunctionCode?: string };
        return properties.FunctionCode ?? "";
      })
      .find((code) => code.includes("https://www.faithhomerestoration.org"));
    expect(redirectCode).toBeDefined();
    expect(redirectCode).toContain("statusCode: 301");

    const policies = Object.values(
      template.findResources("AWS::CloudFront::Distribution"),
    ).map((resource) => {
      const properties = resource.Properties as {
        DistributionConfig?: {
          Aliases?: string[];
          DefaultCacheBehavior?: { ViewerProtocolPolicy?: string };
        };
      };
      return {
        aliases: properties.DistributionConfig?.Aliases ?? [],
        policy:
          properties.DistributionConfig?.DefaultCacheBehavior
            ?.ViewerProtocolPolicy,
      };
    });
    expect(policies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          aliases: ["www.faithhomerestoration.org"],
          policy: "redirect-to-https",
        }),
        expect.objectContaining({
          aliases: ["faithhomerestoration.org"],
          policy: "allow-all",
        }),
      ]),
    );
  });

  test("CloudFront does not add a reverse-proxy behavior", () => {
    template.resourceCountIs("AWS::CloudFront::CachePolicy", 0);
    template.resourceCountIs("AWS::CloudFront::OriginRequestPolicy", 0);
    template.resourceCountIs("AWS::CloudFront::Function", 2);

    const templateJson = JSON.stringify(template.toJSON());
    expect(templateJson).not.toContain("posthog");
    expect(templateJson).not.toContain("/ingest");
  });

  test("form submissions are emailed through SES and backed up in DynamoDB", () => {
    template.hasResourceProperties("AWS::DynamoDB::Table", {
      TableName: "faith-home-form-submissions",
      BillingMode: "PAY_PER_REQUEST",
      KeySchema: [
        { AttributeName: "pk", KeyType: "HASH" },
        { AttributeName: "sk", KeyType: "RANGE" },
      ],
      PointInTimeRecoverySpecification: {
        PointInTimeRecoveryEnabled: true,
      },
    });
    template.hasResourceProperties("AWS::SES::EmailIdentity", {
      EmailIdentity: "faithhomerestoration.org",
      MailFromAttributes: Match.objectLike({
        MailFromDomain: "mail.faithhomerestoration.org",
      }),
    });
    template.hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: Match.objectLike({
          APPLICATION_TO_EMAILS: "amycrawford@faithhomerestoration.org",
          CONTACT_TO_EMAILS:
            "amycrawford@faithhomerestoration.org,board@faithhomerestoration.org",
          VOLUNTEER_TO_EMAILS: "board@faithhomerestoration.org",
          STAFF_REPLY_TO_EMAIL: "amycrawford@faithhomerestoration.org",
        }),
      },
    });

    const paths = Object.values(
      template.findResources("AWS::ApiGateway::Resource"),
    ).map((resource) => {
      const properties = resource.Properties as { PathPart?: string };
      return properties.PathPart;
    });
    expect(paths).toEqual(
      expect.arrayContaining(["forms", "apply", "contact", "volunteer"]),
    );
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

  test("form and newsletter Lambdas read the reCAPTCHA secret", () => {
    const functions = Object.values(
      template.findResources("AWS::Lambda::Function"),
    ).filter((resource) => {
      const properties = resource.Properties as {
        Environment?: { Variables?: { RECAPTCHA_SECRET_NAME?: string } };
      };
      return (
        properties.Environment?.Variables?.RECAPTCHA_SECRET_NAME ===
        "faith-home/recaptcha"
      );
    });
    expect(functions).toHaveLength(2);

    const policies = JSON.stringify(template.findResources("AWS::IAM::Policy"));
    expect(policies).toContain("faith-home/recaptcha");
    expect(policies).toContain("secretsmanager:GetSecretValue");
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
