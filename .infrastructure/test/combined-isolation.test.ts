import project from "../cdk.json";
import { App, Aspects, DefaultStackSynthesizer } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { FaithHomeStack } from "../lib/faith-home-stack";
import { FaithIsolation } from "../lib/faith-isolation";
import { prepareCombinedIsolation } from "../lib/prepare-combined-isolation";
import owned from "../deployment/aplos-owned-resource.json";
import accepted from "../deployment/accepted-helper-policy.json";
import final from "../deployment/final-helper-policy.json";

const helper =
  "CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRoleDefaultPolicy88902FDF";
const role = "AplosToKlaviyoFunctionServiceRole48E48D0D";
function fixture(mode: string) {
  const app = new App({ context: project.context });
  const stack = new FaithHomeStack(app, "faith-home-app-stack", {
    env: { account: "664759038511", region: "us-east-1" },
    synthesizer: new DefaultStackSynthesizer({
      qualifier: "faithh001",
      fileAssetsBucketName: "faith-home-cdk-assets-664759038511-us-east-1",
      deployRoleArn: "arn:aws:iam::664759038511:role/FaithHomeCdkDeploy",
      cloudFormationExecutionRole:
        "arn:aws:iam::664759038511:role/FaithHomeCfnExecution",
      fileAssetPublishingRoleArn:
        "arn:aws:iam::664759038511:role/FaithHomeCdkFilePublisher",
      useLookupRoleForStackOperations: false,
      generateBootstrapVersionRule: false,
    }),
  });
  prepareCombinedIsolation(stack, mode);
  Aspects.of(stack).add(new FaithIsolation());
  return Template.fromStack(stack).toJSON();
}
test("combined source preserves stack-owned Aplos policy and accepted helper grants", () => {
  const t = fixture("preserve-accepted");
  const policy = t.Resources.AplosRuntimeBoundary20261107;
  expect(policy.Properties).toEqual(owned.Properties);
  expect(policy.DeletionPolicy).toBe("Retain");
  expect(policy.UpdateReplacePolicy).toBe("Retain");
  expect(t.Resources[role].Properties.PermissionsBoundary).toEqual({
    Ref: "AplosRuntimeBoundary20261107",
  });
  expect(t.Resources[helper].Properties.PolicyDocument).toEqual(accepted);
  expect(
    Object.values(t.Resources).filter(
      (r: any) => r.Type === "AWS::IAM::ManagedPolicy",
    ),
  ).toHaveLength(6);
});
test("explicit final mode changes only the reviewed helper policy document", () => {
  const before = fixture("preserve-accepted");
  const after = fixture("final-dedicated");
  expect(after.Resources[helper].Properties.PolicyDocument).toEqual(final);
  after.Resources[helper].Properties.PolicyDocument =
    before.Resources[helper].Properties.PolicyDocument;
  expect(after).toEqual(before);
});
test("unknown helper identity mode is rejected", () => {
  expect(() => fixture("implicit-final")).toThrow(
    "Unknown helper identity migration mode",
  );
});
