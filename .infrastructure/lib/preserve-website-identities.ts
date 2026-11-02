import { CfnResource } from "aws-cdk-lib";
import { Construct } from "constructs";

// cdk-simplewebsite-deploy v3 reparents these resources under WebsiteFaithHome.
// Keep their deployed v2 CloudFormation identities: replacing the distribution
// conflicts with its existing CNAME, and replacing the bucket risks its data.
const legacyResources: Record<string, { id: string; type: string }> = {
  "WebsiteBucket/Resource": {
    id: "WebsiteBucket75C24D94",
    type: "AWS::S3::Bucket",
  },
  "WebsiteBucket/Policy/Resource": {
    id: "WebsiteBucketPolicyE10E3262",
    type: "AWS::S3::BucketPolicy",
  },
  "WebsiteBucket/AutoDeleteObjectsCustomResource/Default": {
    id: "WebsiteBucketAutoDeleteObjectsCustomResource8750E461",
    type: "Custom::S3AutoDeleteObjects",
  },
  "WebsiteDist/Resource": {
    id: "WebsiteDist09C4ADD9",
    type: "AWS::CloudFront::Distribution",
  },
  "WebsiteDist/Origin1/S3OriginAccessControl/Resource": {
    id: "WebsiteDistOrigin1S3OriginAccessControlF8D364E7",
    type: "AWS::CloudFront::OriginAccessControl",
  },
  "WebsiteDeploy/AwsCliLayer/Resource": {
    id: "WebsiteDeployAwsCliLayer5BC16F29",
    type: "AWS::Lambda::LayerVersion",
  },
  "WebsiteDeploy/CustomResource/Default": {
    id: "WebsiteDeployCustomResource76CF21F1",
    type: "Custom::CDKBucketDeployment",
  },
  "WebsiteDomainAlias/Resource": {
    id: "WebsiteDomainAlias4A867D25",
    type: "AWS::Route53::RecordSet",
  },
  "WebsiteDomainAliasIpv6/Resource": {
    id: "WebsiteDomainAliasIpv66976D361",
    type: "AWS::Route53::RecordSet",
  },
};

export function preserveWebsiteIdentities(website: Construct): void {
  const prefix = `${website.node.path}/`;
  const seen = new Set<string>();
  for (const resource of website.node.findAll()) {
    if (!(resource instanceof CfnResource)) continue;
    const relativePath = resource.node.path.slice(prefix.length);
    const legacy = legacyResources[relativePath];
    if (!legacy) {
      if (
        /^(WebsiteBucket|WebsiteDist|WebsiteDeploy|WebsiteDomainAlias)/.test(
          relativePath,
        )
      ) {
        throw new Error(
          `Unreviewed website migration resource: ${relativePath}`,
        );
      }
      continue;
    }
    if (resource.cfnResourceType !== legacy.type) {
      throw new Error(
        `Website migration resource type changed: ${relativePath}`,
      );
    }
    // v3 also derives these operational names/tags from the new construct path.
    // Keep the existing origin wiring and bucket-deployment ownership marker.
    if (relativePath === "WebsiteBucket/Resource") {
      resource.addPropertyOverride("Tags", [
        { Key: "aws-cdk:auto-delete-objects", Value: "true" },
        { Key: "aws-cdk:cr-owned:3ed9d438", Value: "true" },
      ]);
    } else if (relativePath === "WebsiteDist/Resource") {
      const originId = "faithhomeappstackWebsiteDistOrigin1AEBD47DC";
      resource.addPropertyOverride(
        "DistributionConfig.DefaultCacheBehavior.TargetOriginId",
        originId,
      );
      resource.addPropertyOverride("DistributionConfig.Origins.0.Id", originId);
    } else if (
      relativePath === "WebsiteDist/Origin1/S3OriginAccessControl/Resource"
    ) {
      resource.addPropertyOverride(
        "OriginAccessControlConfig.Name",
        "faithhomeappstackWebsiteDistOrigin1S3OriginAccessControlA0ACBD47",
      );
    }
    resource.overrideLogicalId(legacy.id);
    seen.add(relativePath);
  }
  for (const path of Object.keys(legacyResources)) {
    if (!seen.has(path))
      throw new Error(`Missing website migration resource: ${path}`);
  }
}
