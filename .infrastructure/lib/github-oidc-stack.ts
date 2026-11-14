import * as cdk from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";
import entryPolicy from "./faith-entry-policy.json";

const GITHUB_OIDC_HOST = "token.actions.githubusercontent.com";

export interface GithubOidcStackProps extends cdk.StackProps {
  /** GitHub repository in "owner/repo" form. */
  readonly repository: string;
  /** Numeric owner and repository IDs, used by GitHub's immutable `sub` claim. */
  readonly repositoryIds: { readonly ownerId: string; readonly repoId: string };
  /**
   * GitHub Actions environment the deploy job runs in. Jobs that declare an
   * environment receive `sub = repo:<repo>:environment:<name>`.
   */
  readonly environment: string;
  readonly roleName: string;
  /** The account's existing GitHub OIDC provider (one per account). */
  readonly providerArn: string;
}

/**
 * Faith-only entry role. The existing owned inline policy is replaced in place;
 * no shared bootstrap roles, TagSession or direct executor assumption remain.
 * This stack does not own inline policy FaithHomeCdkDeployPolicy.
 */
export class GithubOidcStack extends cdk.Stack {
  public readonly deployRole: iam.Role;

  constructor(scope: Construct, id: string, props: GithubOidcStackProps) {
    super(scope, id, props);

    const [owner, repo] = props.repository.split("/");
    const { ownerId, repoId } = props.repositoryIds;

    this.deployRole = new iam.Role(this, "GithubDeployRole", {
      roleName: props.roleName,
      description: `GitHub Actions deploy role for ${props.repository} (${props.environment})`,
      maxSessionDuration: cdk.Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(props.providerArn, {
        StringEquals: {
          [`${GITHUB_OIDC_HOST}:aud`]: "sts.amazonaws.com",
          [`${GITHUB_OIDC_HOST}:sub`]: [
            `repo:${owner}@${ownerId}/${repo}@${repoId}:environment:${props.environment}`,
            `repo:${props.repository}:environment:${props.environment}`,
          ],
        },
      }),
    });
    cdk.Tags.of(this.deployRole).add("Repository", props.repository);
    cdk.Tags.of(this.deployRole).add("Purpose", "github-actions-cdk-deploy");
    cdk.Tags.of(this.deployRole).add("ManagedBy", "CDK");

    if (
      this.account !== "664759038511" ||
      this.region !== "us-east-1" ||
      props.roleName !== "GitHubActionsFaithHomeWebProdDeploy"
    ) {
      throw new Error(
        "Faith entry policy requires the reviewed account, region and role",
      );
    }
    // Retain the DefaultPolicy construct path/logical ID, name and role attachment.
    // Source and live reconciliation both replace this document, never add a second policy.
    for (const statement of entryPolicy.Statement) {
      this.deployRole.addToPolicy(iam.PolicyStatement.fromJson(statement));
    }
    const policy = this.deployRole.node.findChild("DefaultPolicy").node
      .defaultChild as iam.CfnPolicy;
    // Keep the reviewed JSON exactly, independent of CDK statement minimization.
    policy.addPropertyOverride("PolicyDocument", entryPolicy);

    new cdk.CfnOutput(this, "GithubDeployRoleArn", {
      value: this.deployRole.roleArn,
      description:
        'AWS_ROLE_TO_ASSUME secret on the GitHub "production" environment',
    });
  }
}
