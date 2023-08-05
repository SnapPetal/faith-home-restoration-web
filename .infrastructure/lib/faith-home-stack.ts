import { Stack, StackProps, RemovalPolicy } from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import * as route53 from "aws-cdk-lib/aws-route53";
import { Construct } from "constructs";
import { CreateCloudfrontSite } from "cdk-simplewebsite-deploy";
import { HttpsRedirect } from "aws-cdk-lib/aws-route53-patterns";

export class FaithHomeStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const mediaBucket = new s3.Bucket(this, "FaithHomeMediaBucket", {
      publicReadAccess: false,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    new s3deploy.BucketDeployment(this, "DeployFaithHomeMedia", {
      sources: [s3deploy.Source.asset("../media")],
      destinationBucket: mediaBucket,
      prune: true,
      retainOnDelete: false,
      storageClass: s3deploy.StorageClass.INTELLIGENT_TIERING,
    });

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
  }
}
