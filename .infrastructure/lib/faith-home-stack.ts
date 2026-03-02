import { Stack, StackProps } from "aws-cdk-lib";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import { Construct } from "constructs";
import { CreateCloudfrontSite } from "cdk-simplewebsite-deploy";
import { HttpsRedirect } from "aws-cdk-lib/aws-route53-patterns";

export class FaithHomeStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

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
  }
}
