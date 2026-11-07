import { App, CfnResource, Stack } from "aws-cdk-lib";
import { CfnPolicy } from "aws-cdk-lib/aws-iam";
import { Template } from "aws-cdk-lib/assertions";
import { prepareAplosRuntimeBoundary } from "../lib/prepare-aplos-runtime-boundary";
import policy from "../lib/aplos-runtime-boundary.json";
// Independent frozen baseline fixture, not imported from the implementation.
const reviewedHelperStatements = [
  {
    Action: ["s3:GetBucket*", "s3:GetObject*", "s3:List*"],
    Effect: "Allow",
    Resource: [
      {
        "Fn::Join": [
          "",
          [
            "arn:",
            {
              Ref: "AWS::Partition",
            },
            ":s3:::cdk-hnb659fds-assets-664759038511-us-east-1",
          ],
        ],
      },
      {
        "Fn::Join": [
          "",
          [
            "arn:",
            {
              Ref: "AWS::Partition",
            },
            ":s3:::cdk-hnb659fds-assets-664759038511-us-east-1/*",
          ],
        ],
      },
    ],
  },
  {
    Action: [
      "s3:Abort*",
      "s3:DeleteObject*",
      "s3:GetBucket*",
      "s3:GetObject*",
      "s3:List*",
      "s3:PutObject",
      "s3:PutObjectLegalHold",
      "s3:PutObjectRetention",
      "s3:PutObjectTagging",
      "s3:PutObjectVersionTagging",
    ],
    Effect: "Allow",
    Resource: [
      {
        "Fn::GetAtt": ["WebsiteBucket75C24D94", "Arn"],
      },
      {
        "Fn::Join": [
          "",
          [
            {
              "Fn::GetAtt": ["WebsiteBucket75C24D94", "Arn"],
            },
            "/*",
          ],
        ],
      },
    ],
  },
  {
    Action: ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"],
    Effect: "Allow",
    Resource: "*",
  },
];
const roles = [
  "AplosToKlaviyoFunctionServiceRole48E48D0D",
  "CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRole89A01265",
  "CustomS3AutoDeleteObjectsCustomResourceProviderRole3B1BD092",
  "FormSubmitFunctionServiceRoleC1BA2827",
  "NewsletterSubscribeFunctionServiceRole1AC940A9",
  "RedirectRedirectCertificateCertificateRequestorFunctionServiceRole07F91D2B",
  "NewsletterApiCloudWatchRoleEF20CD42",
];
function fixture(account = "664759038511", region = "us-east-1", omitted = "") {
  const s = new Stack(new App(), "Test", { env: { account, region } });
  for (const id of roles.filter((r) => r !== omitted)) {
    const r = new CfnResource(s, id, {
      type: "AWS::IAM::Role",
      properties: {
        AssumeRolePolicyDocument: { Version: "2012-10-17", Statement: [] },
      },
    });
    r.overrideLogicalId(id);
  }
  const p = new CfnPolicy(s, "HelperPolicy", {
    policyName: "existing",
    roles: ["existing"],
    policyDocument: {
      Version: "2012-10-17",
      Statement: JSON.parse(JSON.stringify(reviewedHelperStatements)),
    },
  });
  p.overrideLogicalId(
    "CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRoleDefaultPolicy88902FDF",
  );
  return s;
}
test("one owned policy and exactly one boundary; retained rollback policy", () => {
  const s = fixture();
  prepareAplosRuntimeBoundary(s);
  const r = Template.fromStack(s).toJSON().Resources;
  expect(r.AplosRuntimeBoundary20261107.Properties.PolicyDocument).toEqual(
    policy,
  );
  expect(r.AplosRuntimeBoundary20261107.Properties.ManagedPolicyName).toBe(
    "FaithHomeAplosRuntimeBoundary20261107",
  );
  expect(r.AplosRuntimeBoundary20261107.DeletionPolicy).toBe("Retain");
  expect(r.AplosRuntimeBoundary20261107.UpdateReplacePolicy).toBe("Retain");
  expect(r.AplosRuntimeBoundary20261107.Properties.Roles).toBeUndefined();
  expect(roles.filter((id) => r[id].Properties.PermissionsBoundary)).toEqual([
    roles[0],
  ]);
  expect(r[roles[0]].Properties.PermissionsBoundary).toEqual({
    Ref: "AplosRuntimeBoundary20261107",
  });
});
test("reject repeat application", () => {
  const s = fixture();
  prepareAplosRuntimeBoundary(s);
  expect(() => prepareAplosRuntimeBoundary(s)).toThrow("exactly once");
});
test.each([
  ["000000000000", "us-east-1"],
  ["664759038511", "us-west-2"],
])("reject account/region %s %s", (a, r) =>
  expect(() => prepareAplosRuntimeBoundary(fixture(a, r))).toThrow(),
);
test.each(roles)("reject missing role %s", (id) =>
  expect(() =>
    prepareAplosRuntimeBoundary(fixture("664759038511", "us-east-1", id)),
  ).toThrow(),
);
test("reject unknown role", () => {
  const s = fixture();
  new CfnResource(s, "Unknown", { type: "AWS::IAM::Role" });
  expect(() => prepareAplosRuntimeBoundary(s)).toThrow("Unreviewed");
});

test("rollback retains owned policy and removes boundary only", () => {
  const s = fixture();
  prepareAplosRuntimeBoundary(s, false);
  const r = Template.fromStack(s).toJSON().Resources;
  expect(r.AplosRuntimeBoundary20261107).toBeDefined();
  expect(roles.some((id) => r[id].Properties.PermissionsBoundary)).toBe(false);
});

test.each(["Action", "Resource", "Condition"])(
  "reject same-count helper %s mutation before any change",
  (field) => {
    const s = fixture();
    const helper = s.node.findChild("HelperPolicy") as CfnPolicy;
    const document = helper.policyDocument;
    document.Statement[0][field] =
      field === "Condition"
        ? { StringEquals: { "aws:RequestedRegion": "us-west-2" } }
        : "*";
    expect(document.Statement).toHaveLength(3);
    expect(() => prepareAplosRuntimeBoundary(s)).toThrow(
      "needs transition review",
    );
    expect(s.node.tryFindChild("AplosRuntimeBoundary20261107")).toBeUndefined();
  },
);
