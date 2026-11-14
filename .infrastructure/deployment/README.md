# Dedicated Faith deployment

The workflow uses CDK for synthesis only. It never runs CDK deploy or its bootstrap
checks. Exact AWS CLI operations publish to the private Faith asset bucket and
prepare a CloudFormation UPDATE with FaithHomeCfnExecution. No bootstrap SSM
parameter or CDKToolkit stack is required.

Activation is enabled in activation.json after the reviewed migration, corrected
runtime boundaries, final-helper policy, original entry-policy replacement and
executor rebind. The public key is public configuration, not a secret. The source
manifest pins the initial reviewed CloudFormation template and security settings.

Every push to main, including a merged PR, automatically builds, tests, publishes,
prepares, validates and executes the exact guarded change set. An identical published
template is a successful no-op: it creates no change set and does not execute.
The workflow uses the existing production environment and serializes deployments
without cancelling an in-progress update. A run superseded by a newer main commit
stops before execution; the latest run can deploy after it.

Manual workflow_dispatch remains available. Verify is read-only. Prepare retains a
durable review without executing; execute requires its exact name and digest.
Only the six application Lambda Code properties and the existing website source
key may change, plus an in-place CDK helper update. That update may modify
Code on CDK's BucketDeployment handler and S3 AutoDeleteObjects provider handler,
and it may conditionally re-point ServiceToken on the matching
Custom::CDKBucketDeployment and Custom::S3AutoDeleteObjects resources. The guard matches resource type plus CDK's logical ID shape, then the change
details. The BucketDeployment function is `CustomCDKBucketDeployment`, a 32-hex
provider UUID, and an 8-hex path hash. The auto-delete function ends in
`CustomResourceProviderHandler` plus an 8-hex path hash. The custom resources are
`WebsiteDeployCustomResource` and `WebsiteBucketAutoDeleteObjectsCustomResource`
plus an 8-hex path hash. The auto-delete custom resource is not the website
deployment resource. Code must be a direct modification that never recreates the
function. ServiceToken must conditionally require recreation and its
CausingEntity must be that handler's Arn. The same provider UUID prefixes the
helper role and policy; those IDs are not 40 hex digits, so IAM changes still fail.
DescribeChangeSet without property values is the list of resources that actually change. The property-values view may omit the custom resources and repeat each helper Code detail; those repeats are one change, and a classic custom resource missing from that view is accepted only as a ServiceToken re-point at the helper Arn. Placeholder rows whose AfterValue is `{{changeSet:KNOWN_AFTER_APPLY}}` are ignored when the template body is unchanged. Any other classic-only or property-values-only row fails. The review digest stores both views. Runtime, Handler, Layers, IAM, roles, policies,
Add/Remove, Replacement True and any other property still fail. The reviewed
digest is the whole change set, so these helper changes are covered. Resource
identities stay frozen: a new logical ID is still a separate reviewed migration.
All other template content stays frozen, including IAM, DNS, logging, metadata
and outputs.

After a successful release, the next run recognizes the deployed baseline only by
matching the live stack's exact ChangeSetId and completed execution to its immutable
review, full template, asset receipts, source ancestry and unchanged activation
configuration. It never accepts arbitrary live drift or an unexecuted review.
An immutable reviews/<change-set>/index.json locates the review without granting
the deploy role ListBucket access. Missing records or changed security settings
fail closed and need investigation. Git checkout retains history for ancestry checks.

The first asset migration and its current-site rollback are intentionally not this
steady-state workflow. Deployment uses the existing Prune setting and invalidation;
these effects require explicit authorization. The old pre-fix website ZIP is not a
current-site rollback. Never activate this workflow before migration and rollback
acceptance. Keep snapshot/recovery material and original object versions intact.

The old OIDC administration stack source remains in lib/github-oidc-stack.ts but is
not in this routine app. Maintain its owning source separately when replacing its
entry-role policy; never deploy both stacks as a side effect of a website release.

The hardened flow checks the exact repository/main ref and fresh remote main HEAD,
then binds source/config/template/actual parameters/full asset receipts in a durable
private S3 review record. Execute requires that exact record and digest, checks every
pinned asset and the website current version, and validates enforced bucket immutability.
The enforced bucket policy prevents unconditional writes, object/version deletion and
lifecycle-rule changes. The deploy role has the exact-bucket policy/lifecycle reads
needed to verify this guard. Automatic deployment adds no IAM permissions.

`FaithHomeCfnExecutionPolicy` is an inline policy on `FaithHomeCfnExecution`. It is
not in this repository, and this workflow never calls IAM. CloudFormation updates
function code with `lambda:UpdateFunctionCode` on the qualified ARN
`arn:aws:lambda:us-east-1:664759038511:function:<name>:$LATEST`. Sid
`MaintainSixExistingFunctions` must include each of the six existing function ARNs
in `Resource`, and the same ARN with `:$LATEST`. Sid
`DenyForeignMaintainSixExistingFunctions` must include both forms in `NotResource`.
The unqualified ARN alone makes that deny match the helper updates for
`faith-home-app-stack-CustomCDKBucketDeployment8693-YnwLH9lcfehb` and
`faith-home-app-stack-CustomS3AutoDeleteObjectsCust-rXSTCaWIl8bL`. The live policy
already lists those twelve ARNs. Merging this note does not change it.

`FaithHomeCdkDeployPolicy` is an inline policy on `FaithHomeCdkDeploy`. It is not
a CloudFormation resource in `faith-home-app-stack`, and this workflow never calls
IAM. The service authorization actions table lists `cloudformation:ChangeSetName`
for `DescribeChangeSet`, but the key's description and the CloudFormation IAM
guide limit it to execute and delete. A describe of a matching
`faith-isolated-update-*` name was an explicit deny, which is how `StringNotLike`
evaluates when the key is absent. `ExecuteChangeSet` and `DeleteChangeSet`
stay on their existing name condition and resource. The patch only removes
`DescribeChangeSet` from those two statements. Describe is allowed only for the
exact `faith-home-app-stack` ARN. The reviewed statements are
`faith-cdk-deploy-change-set-statements.json`. Apply the patch with
`scripts/deployment/deploy_role_policy.py` to a downloaded policy document, then
`iam:PutRolePolicy` from a principal that already administers this role. Merging
the source does not change the live policy. The entry role and this deploy role
cannot apply it: the entry policy allows only `sts:AssumeRole` and
`cloudformation:DescribeStacks`, and the routine template guard rejects IAM edits.

All seven original archives (six Lambda ZIPs and current d022 website) must be reused
from verified staged receipts with extracted-file and executable-bit equality; they
are not rebuilt over the existing key. Future semantically identical existing ZIPs
may also be reused without overwriting. This preserves original Lambda CodeSha256.

Post-Aplos integration: the application retains AplosRuntimeBoundary20261107 as a
stack-owned managed policy with exact document/name/path and Retain on deletion and
replacement. Aplos retains PermissionsBoundary Ref to that logical resource, never
an unowned literal ARN. The full inventory is 95 resources. The accepted helper's
five statements are preserved in preserve-accepted mode. Explicit final-dedicated
mode changes only its policy document to the reviewed dedicated three statements;
this requires a separate IAM migration and is rejected by the routine code/site
change-set guard. Operational activation requires that final migration already be
accepted. No original Aplos helper implementation or policy bytes were changed.
