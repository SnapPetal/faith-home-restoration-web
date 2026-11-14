"""Reviewed FaithHomeCdkDeploy change-set statements. No AWS credentials or network."""
import copy
import fnmatch
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('deploy_role_policy', Path(__file__).with_name('deploy_role_policy.py'))
policy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(policy)
deploy_spec = importlib.util.spec_from_file_location('faith_deploy_under_test', Path(__file__).with_name('faith_deploy.py'))
deploy = importlib.util.module_from_spec(deploy_spec)
deploy_spec.loader.exec_module(deploy)

OTHER_STACK = 'arn:aws:cloudformation:us-east-1:664759038511:stack/other-stack/11111111-1111-1111-1111-111111111111'
FAITH_NAME = 'faith-isolated-update-43628478950-2-' + 'a' * 40
OTHER_NAME = 'cdk-deploy-change-set'
FAITH_ARN = 'arn:aws:cloudformation:us-east-1:664759038511:changeSet/' + FAITH_NAME + '/abc-123'


def _actions(statement):
    action = statement['Action']
    return [action] if isinstance(action, str) else list(action)


def _resources(statement, key):
    if key not in statement:
        return []
    value = statement[key]
    return [value] if isinstance(value, str) else list(value)


def _matches(value, patterns):
    return any(fnmatch.fnmatchcase(value, pattern) for pattern in patterns)


def _condition(statement, context):
    for operator, tests in statement.get('Condition', {}).items():
        if operator not in ('StringLike', 'StringNotLike'):
            raise AssertionError('Unexpected condition operator ' + operator)
        for key, patterns in tests.items():
            present = key in context and context[key] is not None
            matched = present and _matches(context[key], patterns)
            # IAM: a missing key makes a positive operator false and a negated operator true.
            ok = matched if operator == 'StringLike' else (not matched if present else True)
            if not ok:
                return False
    return True


def _resource_applies(statement, resource):
    resources = _resources(statement, 'Resource')
    excluded = _resources(statement, 'NotResource')
    included = (not resources) or ('*' in resources) or (resource in resources)
    return included and resource not in excluded


def decide(document, action, resource, context):
    applicable = []
    for statement in document['Statement']:
        if action in _actions(statement) and _resource_applies(statement, resource) and _condition(statement, context):
            applicable.append(statement)
    if any(statement['Effect'] == 'Deny' for statement in applicable):
        return 'explicit-deny'
    if any(statement['Effect'] == 'Allow' for statement in applicable):
        return 'allow'
    return 'implicit-deny'


class DeployRoleChangeSetPolicyTests(unittest.TestCase):
    def setUp(self):
        self.source = policy.load_source()
        self.statements = {statement['Sid']: statement for statement in self.source['Statement']}
        self.live = {
            'Version': '2012-10-17',
            'Statement': [
                {
                    'Sid': 'ReadExactAssetBucketGuards',
                    'Effect': 'Allow',
                    'Action': ['s3:GetBucketPolicy', 's3:GetBucketLifecycleConfiguration'],
                    'Resource': 'arn:aws:s3:::faith-home-cdk-assets-664759038511-us-east-1',
                },
                self._legacy('DenyWrongOrMissingUseFaithChangeSetsChangeSetName', 'Deny', 'StringNotLike'),
                self._legacy('UseFaithChangeSets', 'Allow', 'StringLike'),
                {
                    'Sid': 'CreateOnlyFaithChangeSets',
                    'Effect': 'Allow',
                    'Action': 'cloudformation:CreateChangeSet',
                    'Resource': deploy.STACK,
                    'Condition': {'StringLike': {'cloudformation:ChangeSetName': self.source['name_patterns']}},
                },
            ],
        }

    def _legacy(self, sid, effect, operator):
        return {
            'Sid': sid,
            'Effect': effect,
            'Action': policy.OLD_ACTIONS,
            'Resource': '*',
            'Condition': {operator: {'cloudformation:ChangeSetName': self.source['name_patterns']}},
        }

    def test_reviewed_document_matches_the_service_authorization_split(self):
        self.assertEqual(self.source['role_name'], 'FaithHomeCdkDeploy')
        self.assertEqual(self.source['policy_name'], 'FaithHomeCdkDeployPolicy')
        self.assertEqual(self.source['stack_arn'], deploy.STACK)
        self.assertEqual(
            self.source['name_patterns'],
            [
                'faith-isolated-update-*',
                'arn:aws:cloudformation:' + deploy.REGION + ':' + deploy.ACCOUNT + ':changeSet/faith-isolated-update-*/*',
            ],
        )
        self.assertNotIn('cloudformation:DescribeChangeSet', self.source['name_conditioned_actions'])
        describe = [
            statement for statement in self.source['Statement']
            if 'cloudformation:DescribeChangeSet' in _actions(statement)
        ]
        self.assertEqual([statement['Sid'] for statement in describe], [
            'DenyDescribeChangeSetOutsideFaithHomeAppStack',
            'DescribeExactFaithHomeAppStackChangeSet',
        ])
        self.assertNotIn('Condition', describe[0])
        self.assertNotIn('Condition', describe[1])
        self.assertEqual(describe[0]['NotResource'], deploy.STACK)
        self.assertEqual(describe[1]['Resource'], deploy.STACK)
        for sid in self.source['replaces_sids']:
            statement = self.statements[sid]
            self.assertEqual(_actions(statement), self.source['name_conditioned_actions'])
            self.assertEqual(statement['Resource'], '*')
            operator = 'StringNotLike' if statement['Effect'] == 'Deny' else 'StringLike'
            self.assertEqual(statement['Condition'], {operator: {'cloudformation:ChangeSetName': self.source['name_patterns']}})
        policy.assert_describe_not_name_conditioned({'Statement': self.source['Statement']})

    def test_patch_preserves_unrelated_statements_and_is_idempotent(self):
        patched = policy.patch_policy(self.live)
        preserved = [statement for statement in patched['Statement'] if statement['Sid'] in {'ReadExactAssetBucketGuards', 'CreateOnlyFaithChangeSets'}]
        self.assertEqual(preserved, [self.live['Statement'][0], self.live['Statement'][3]])
        self.assertEqual([statement['Sid'] for statement in patched['Statement']], [
            'ReadExactAssetBucketGuards',
            'DenyWrongOrMissingUseFaithChangeSetsChangeSetName',
            'DenyDescribeChangeSetOutsideFaithHomeAppStack',
            'UseFaithChangeSets',
            'DescribeExactFaithHomeAppStackChangeSet',
            'CreateOnlyFaithChangeSets',
        ])
        by_sid = {statement['Sid']: statement for statement in patched['Statement']}
        self.assertEqual(by_sid['DenyWrongOrMissingUseFaithChangeSetsChangeSetName'], self.statements['DenyWrongOrMissingUseFaithChangeSetsChangeSetName'])
        self.assertEqual(by_sid['UseFaithChangeSets'], self.statements['UseFaithChangeSets'])
        self.assertEqual(policy.patch_policy(patched), patched)
        scoped = copy.deepcopy(self.live)
        for statement in scoped['Statement']:
            if statement['Sid'] in self.source['replaces_sids']:
                statement['Resource'] = deploy.STACK
        scoped_patch = policy.patch_policy(scoped)
        scoped_by_sid = {statement['Sid']: statement for statement in scoped_patch['Statement']}
        self.assertEqual(scoped_by_sid['UseFaithChangeSets']['Resource'], deploy.STACK)
        self.assertEqual(scoped_by_sid['DenyWrongOrMissingUseFaithChangeSetsChangeSetName']['Resource'], deploy.STACK)
        self.assertNotIn('cloudformation:DescribeChangeSet', _actions(scoped_by_sid['UseFaithChangeSets']))
        broken = copy.deepcopy(self.live)
        del broken['Statement'][1]
        with self.assertRaises(ValueError):
            policy.patch_policy(broken)

    def test_describe_is_allowed_only_on_the_exact_stack_without_the_name_key(self):
        document = policy.patch_policy(self.live)
        action = 'cloudformation:DescribeChangeSet'
        self.assertEqual(decide(document, action, deploy.STACK, {}), 'allow')
        self.assertEqual(decide(document, action, deploy.STACK, {'cloudformation:ChangeSetName': FAITH_NAME}), 'allow')
        self.assertEqual(decide(document, action, deploy.STACK, {'cloudformation:ChangeSetName': OTHER_NAME}), 'allow')
        self.assertEqual(decide(document, action, OTHER_STACK, {}), 'explicit-deny')
        self.assertEqual(decide(document, action, OTHER_STACK, {'cloudformation:ChangeSetName': FAITH_NAME}), 'explicit-deny')
        legacy = decide(self.live, action, deploy.STACK, {})
        self.assertEqual(legacy, 'explicit-deny')

    def test_execute_and_delete_stay_name_conditioned(self):
        document = policy.patch_policy(self.live)
        for action in self.source['name_conditioned_actions']:
            self.assertEqual(decide(document, action, deploy.STACK, {'cloudformation:ChangeSetName': FAITH_NAME}), 'allow')
            self.assertEqual(decide(document, action, deploy.STACK, {'cloudformation:ChangeSetName': FAITH_ARN}), 'allow')
            self.assertEqual(decide(document, action, deploy.STACK, {}), 'explicit-deny')
            self.assertEqual(decide(document, action, deploy.STACK, {'cloudformation:ChangeSetName': OTHER_NAME}), 'explicit-deny')
            self.assertEqual(decide(document, action, OTHER_STACK, {'cloudformation:ChangeSetName': 'faith-isolated-update-elsewhere'}), 'allow')

    def test_workflow_does_not_apply_the_role_policy(self):
        workflow = (ROOT / '.github/workflows/deploy.yml').read_text()
        app = (ROOT / '.infrastructure/bin/faith-home.ts').read_text()
        self.assertNotIn('iam:PutRolePolicy', workflow)
        self.assertNotIn('deploy_role_policy', workflow)
        self.assertNotIn('GithubOidcStack', app)
        self.assertIn('deliberately absent', app)


if __name__ == '__main__':
    unittest.main()
