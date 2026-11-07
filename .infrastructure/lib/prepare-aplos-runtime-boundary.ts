import { isDeepStrictEqual } from "node:util";
import { CfnResource, Stack, RemovalPolicy } from "aws-cdk-lib";
import { CfnPolicy, CfnManagedPolicy } from "aws-cdk-lib/aws-iam";

import boundaryDocument from "./aplos-runtime-boundary.json";

// Exact resolved CloudFormation statements from reviewed main.
// Any same-count action/resource/condition change requires a new review.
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

const helperRole =
  "CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRole89A01265";
const helperPolicy =
  "CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRoleDefaultPolicy88902FDF";
const sharedLoggingRole = "NewsletterApiCloudWatchRoleEF20CD42";
const runtimeRoles = new Set([
  "AplosToKlaviyoFunctionServiceRole48E48D0D",
  helperRole,
  "CustomS3AutoDeleteObjectsCustomResourceProviderRole3B1BD092",
  "FormSubmitFunctionServiceRoleC1BA2827",
  "NewsletterSubscribeFunctionServiceRole1AC940A9",
  "RedirectRedirectCertificateCertificateRequestorFunctionServiceRole07F91D2B",
]);

// Preserve only the approved IAM-only transition. These exact object grants
// deliberately do not authorize new assets, change the synthesizer, or migrate
// the website. Review the transition separately before any future asset change.
const helperStatements = [
  {
    Sid: "ReadOnlyTwoMigrationZips",
    Effect: "Allow",
    Action: "s3:GetObject",
    Resource: [
      "arn:aws:s3:::cdk-hnb659fds-assets-664759038511-us-east-1/654230382dbaabe71beb909e1914f31f192c6708068dc8a65be7fea645f6a45f.zip",
      "arn:aws:s3:::faith-home-cdk-assets-664759038511-us-east-1/d0221c5d142a4e34735f4cbebcbee4c13b284e4b13c2edb4847b38332d2ed7da.zip",
    ],
  },
  {
    Sid: "DecryptOldZipOnly",
    Effect: "Allow",
    Action: "kms:Decrypt",
    Resource:
      "arn:aws:kms:us-east-1:664759038511:key/73a462f5-297e-47e5-9271-f5088d81686c",
    Condition: {
      StringEquals: {
        "kms:ViaService": "s3.us-east-1.amazonaws.com",
        "kms:CallerAccount": "664759038511",
        "kms:EncryptionContext:aws:s3:arn":
          "arn:aws:s3:::cdk-hnb659fds-assets-664759038511-us-east-1/654230382dbaabe71beb909e1914f31f192c6708068dc8a65be7fea645f6a45f.zip",
      },
    },
  },
];

// Call after constructing the production application stack. Fail closed if a
// dependency or refactor changes the reviewed role inventory or helper policy.
export function prepareAplosRuntimeBoundary(
  stack: Stack,
  attachBoundary = true,
): void {
  if (stack.account !== "664759038511" || stack.region !== "us-east-1") {
    throw new Error(
      "Runtime isolation is scoped only for the Faith account/region",
    );
  }
  if (stack.node.tryFindChild("AplosRuntimeBoundary20261107")) {
    throw new Error("Aplos boundary preparation must run exactly once");
  }
  const resources = new Map(
    stack.node
      .findAll()
      .filter((node): node is CfnResource => node instanceof CfnResource)
      .map((node) => [stack.resolve(node.logicalId) as string, node]),
  );
  for (const [id, resource] of resources) {
    if (
      resource.cfnResourceType === "AWS::IAM::Role" &&
      !runtimeRoles.has(id) &&
      id !== sharedLoggingRole
    ) {
      throw new Error(`Unreviewed Faith runtime role: ${id}`);
    }
  }
  for (const id of [...runtimeRoles, sharedLoggingRole]) {
    if (resources.get(id)?.cfnResourceType !== "AWS::IAM::Role") {
      throw new Error(`Missing or changed Faith role: ${id}`);
    }
  }
  const policy = resources.get(helperPolicy);
  if (!(policy instanceof CfnPolicy)) {
    throw new Error("Missing or changed Faith bucket deployment policy");
  }
  const statements = stack.resolve(policy.policyDocument).Statement;
  if (!isDeepStrictEqual(statements, reviewedHelperStatements)) {
    throw new Error("Faith bucket deployment policy needs transition review");
  }

  const boundary = new CfnManagedPolicy(stack, "AplosRuntimeBoundary20261107", {
    managedPolicyName: "FaithHomeAplosRuntimeBoundary20261107",
    path: "/",
    policyDocument: boundaryDocument,
  });
  boundary.overrideLogicalId("AplosRuntimeBoundary20261107");
  boundary.applyRemovalPolicy(RemovalPolicy.RETAIN);
  if (attachBoundary) {
    resources
      .get("AplosToKlaviyoFunctionServiceRole48E48D0D")!
      .addPropertyOverride("PermissionsBoundary", boundary.ref);
  }
  // Indexed overrides append without re-rendering or merging the three existing
  // CDK statements. The account-wide API Gateway logging role stays untouched.
  helperStatements.forEach((statement, index) => {
    policy.addPropertyOverride(
      `PolicyDocument.Statement.${statements.length + index}`,
      statement,
    );
  });
}
