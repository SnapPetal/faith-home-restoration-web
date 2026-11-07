import { CfnResource, Stack, RemovalPolicy } from "aws-cdk-lib";
import { CfnManagedPolicy } from "aws-cdk-lib/aws-iam";
import owned from "../deployment/remaining-owned-resources.json";
import ownership from "../deployment/remaining-boundary-ownership.json";

// LOCAL REVIEW CANDIDATE: deployment requires separate administrator approval.
// Exact corrected documents are copied unchanged; never use identity attachments.
export function prepareRemainingRuntimeBoundaries(stack: Stack): void {
  if (stack.account !== "664759038511" || stack.region !== "us-east-1")
    throw new Error(
      "Remaining boundaries are scoped only to Faith account/region",
    );
  if (!stack.node.tryFindChild("AplosRuntimeBoundary20261107"))
    throw new Error("Existing Aplos policy ownership must be prepared first");
  const resources = new Map(
    stack.node
      .findAll()
      .filter((node): node is CfnResource => node instanceof CfnResource)
      .map((node) => [stack.resolve(node.logicalId) as string, node]),
  );
  for (const spec of ownership) {
    if (stack.node.tryFindChild(spec.logicalId))
      throw new Error("Duplicate boundary owner");
    const role = resources.get(spec.roleLogicalId);
    if (!role || role.cfnResourceType !== "AWS::IAM::Role")
      throw new Error("Missing reviewed runtime role");
    const original = (owned as Record<string, any>)[spec.logicalId];
    const policy = new CfnManagedPolicy(stack, spec.logicalId, {
      managedPolicyName: spec.policyName,
      path: "/",
      policyDocument: original.Properties.PolicyDocument,
    });
    policy.overrideLogicalId(spec.logicalId);
    policy.applyRemovalPolicy(RemovalPolicy.RETAIN);
    role.addPropertyOverride("PermissionsBoundary", policy.ref);
  }
}
