import { prepareRemainingRuntimeBoundaries } from "./prepare-remaining-runtime-boundaries";
import { isDeepStrictEqual } from "node:util";
import { Stack } from "aws-cdk-lib";
import { CfnPolicy } from "aws-cdk-lib/aws-iam";
import approved from "../deployment/activation.json";
import accepted from "../deployment/accepted-helper-policy.json";
import dedicated from "../deployment/final-helper-policy.json";
import { prepareAplosRuntimeBoundary } from "./prepare-aplos-runtime-boundary";

// Preserve the reviewed Aplos owner/Retain/Ref implementation unchanged. The
// dedicated synthesizer changes generated helper reads; validate that exact
// source, then restore the accepted identity before calling the reviewed helper.
export function prepareCombinedIsolation(
  stack: Stack,
  mode: string = approved.helper_identity_mode,
): void {
  if (!["preserve-accepted", "final-dedicated"].includes(mode))
    throw new Error("Unknown helper identity migration mode");
  const policy = stack.node
    .findAll()
    .find(
      (node): node is CfnPolicy =>
        node instanceof CfnPolicy &&
        stack.resolve(node.logicalId) ===
          "CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRoleDefaultPolicy88902FDF",
    );
  if (
    !policy ||
    !isDeepStrictEqual(stack.resolve(policy.policyDocument), dedicated)
  )
    throw new Error("Unreviewed synthesized helper policy");
  policy.policyDocument = {
    Version: accepted.Version,
    Statement: accepted.Statement.slice(0, 3),
  };
  prepareAplosRuntimeBoundary(stack);
  prepareRemainingRuntimeBoundaries(stack);
  if (mode === "final-dedicated") {
    // Explicit separately approved migration delta, never called preservation.
    // Replace the entire document after indexed accepted-state overrides.
    policy.addPropertyOverride("PolicyDocument", dedicated);
  }
}
