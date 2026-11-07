import { CfnResource, IAspect, Stack } from "aws-cdk-lib";
import { IConstruct } from "constructs";

import approved from "../deployment/activation.json";
import adoptedCode from "../deployment/adopted-code-references.json";
const reviewedBoundaries: Record<string, string | { Ref: string } | null> =
  approved.runtime_boundaries;

const expectedRoles = new Set([
  "AplosToKlaviyoFunctionServiceRole48E48D0D",
  "CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRole89A01265",
  "CustomS3AutoDeleteObjectsCustomResourceProviderRole3B1BD092",
  "FormSubmitFunctionServiceRoleC1BA2827",
  "NewsletterSubscribeFunctionServiceRole1AC940A9",
  "RedirectRedirectCertificateCertificateRequestorFunctionServiceRole07F91D2B",
]);

export class FaithIsolation implements IAspect {
  visit(node: IConstruct): void {
    if (!(node instanceof CfnResource)) return;
    const logicalId = Stack.of(node).getLogicalId(node);
    if (node.cfnResourceType === "AWS::Lambda::Function") {
      const prior = (
        adoptedCode as Record<
          string,
          { S3Bucket: string; S3Key: string; S3ObjectVersion: string }
        >
      )[logicalId];
      if (!prior) throw new Error(`Unreviewed function: ${logicalId}`);
      const rendered = Stack.of(node).resolve(node._toCloudFormation());
      const current = rendered.Resources[logicalId].Properties.Code;
      // Preserve the accepted immutable version for unchanged assets. A new
      // content key is resolved to a verified version only by the publisher.
      if (current.S3Key === prior.S3Key) {
        if (current.S3Bucket !== prior.S3Bucket)
          throw new Error("Adopted source bucket changed");
        node.addPropertyOverride("Code.S3ObjectVersion", prior.S3ObjectVersion);
      }
    }
    if (node.cfnResourceType === "AWS::IAM::Role") {
      // Shared regional API Gateway logging is administrator-owned and unchanged.
      if (logicalId === "NewsletterApiCloudWatchRoleEF20CD42") return;
      if (!expectedRoles.has(logicalId))
        throw new Error(`Unreviewed role: ${logicalId}`);
      if (logicalId === "AplosToKlaviyoFunctionServiceRole48E48D0D") {
        if (
          JSON.stringify(reviewedBoundaries[logicalId]) !==
          JSON.stringify({ Ref: "AplosRuntimeBoundary20261107" })
        )
          throw new Error("Aplos must retain its stack-owned boundary Ref");
        return; // The unchanged reviewed Aplos helper owns this attachment.
      }
      const boundary = reviewedBoundaries[logicalId];
      if (boundary) node.addPropertyOverride("PermissionsBoundary", boundary);
    }
    if (node.node.path.endsWith("/WebsiteDeploy/AwsCliLayer/Resource")) {
      if (node.cfnResourceType !== "AWS::Lambda::LayerVersion")
        throw new Error("Layer resource type changed");
      // Preserve the entire historical deployed Content, not only its key.
      // Matches the projected live CloudFormation Content captured 2026-11-06.
      node.addPropertyOverride("Content", {
        S3Bucket: "cdk-hnb659fds-assets-664759038511-us-east-1",
        S3Key:
          "98f62bef9320f8c0a0a7be21d7c746f069131f196f51ffe3008a6bb730b368ec.zip",
      });
    }
  }
}
