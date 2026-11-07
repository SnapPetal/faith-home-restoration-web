# Dedicated Faith deployment

The workflow uses CDK for synthesis only. It never runs CDK deploy or its bootstrap
checks. Exact AWS CLI operations publish to the private Faith asset bucket and
prepare a CloudFormation UPDATE with FaithHomeCfnExecution. No bootstrap SSM
parameter or CDKToolkit stack is required.

Activation is deliberately separate in activation.json and is currently false.
Fill its evidence fields only after the separately reviewed migration, corrected
runtime boundary rollout, final-helper policy, original entry-policy replacement,
and executor rebind. Existing deployed code ZIPs must be staged and pinned before
populating reused_assets. The public key is public configuration, not a secret.
The baseline digest is SHA256 of canonical JSON (sorted keys and compact separators)
from the exact CloudFormation original template. Refresh it through reviewed source
changes after each successful deployment; never automatically bless external drift.

Prepare and execute are distinct workflow_dispatch runs. Preparation creates no
execution. Inspect the exact actual CloudFormation changes, then supply the printed
review digest and exact change-set name to execute. Only the six existing Lambda
functions and existing website-deployment custom resource can change. Replacement,
new/removal resources, IAM, DNS, logging and other infrastructure changes require a
separate reviewed migration, not relaxation of this routine workflow.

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
The proposed bucket policy prevents unconditional writes, object/version deletion and
lifecycle-rule changes. The deploy role needs two separately approved exact-bucket reads
(GetBucketPolicy/GetLifecycleConfiguration) to verify the guard. Neither change is live.

All seven original archives (six Lambda ZIPs and current d022 website) must be reused
from verified staged receipts with extracted-file and executable-bit equality; they
are not rebuilt over the existing key. Future semantically identical existing ZIPs
may also be reused without overwriting. This preserves original Lambda CodeSha256.

Post-Aplos integration: the application retains AplosRuntimeBoundary20261107 as a
stack-owned managed policy with exact document/name/path and Retain on deletion and
replacement. Aplos retains PermissionsBoundary Ref to that logical resource, never
an unowned literal ARN. The full inventory is90 resources. The accepted helper's
five statements are preserved in preserve-accepted mode. Explicit final-dedicated
mode changes only its policy document to the reviewed dedicated three statements;
this requires a separate IAM migration and is rejected by the routine code/site
change-set guard. Operational activation requires that final migration already be
accepted. No original Aplos helper implementation or policy bytes were changed.
