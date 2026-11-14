"""Offline regression tests. No credentials, network, or third-party packages needed."""
import copy
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import Mock, patch

spec = importlib.util.spec_from_file_location('faith_deploy_under_test', Path(__file__).with_name('faith_deploy.py'))
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)
REAL_AWS = d.aws


class AutomaticDeploymentTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name)
        config_path = self.path / 'activation.json'
        config_path.write_text('{}')
        self.name = 'faith-isolated-update-123-1-' + 'a' * 40
        self.change_id = 'arn:aws:cloudformation:us-east-1:' + d.ACCOUNT + ':changeSet/' + self.name + '/abc-123'
        self.key = 'b' * 64 + '.zip'
        self.receipts = {self.key: {'version_id': 'version-one', 'sha256_base64': 'checksum', 'bytes': 12}}
        self.template = {'Resources': {
            'Function': {'Type': 'AWS::Lambda::Function', 'Properties': {'Code': {'S3Bucket': d.BUCKET, 'S3Key': self.key, 'S3ObjectVersion': 'version-one'}, 'Handler': 'index.handler'}, 'Metadata': {'frozen': True}},
            d.SITE: {'Type': 'Custom::CDKBucketDeployment', 'Properties': {'SourceBucketNames': [d.BUCKET], 'SourceObjectKeys': [self.key], 'Prune': True}},
            'Role': {'Type': 'AWS::IAM::Role', 'Properties': {'Path': '/'}}}, 'Outputs': {'Existing': {'Value': 'fixed'}}}
        self.config = {'steady_state_baseline_sha256': '0' * 64, 'accepted_website_receipts': {'root.zip': {}}, 'asset_bucket_policy_sha256': d.sha(d.canonical({}))}
        self.context = {'schema': 1, 'source': 'a' * 40, 'config': d.sha(config_path.read_bytes()), 'template': d.sha(d.canonical(self.template)), 'executor': d.EXECUTOR, 'assets': d.sha(d.canonical(self.receipts)), 'website': self.receipts, 'baseline': '0' * 64}
        self.result = {'StackId': d.STACK, 'ChangeSetId': self.change_id, 'Status': 'CREATE_COMPLETE', 'ExecutionStatus': 'EXECUTE_COMPLETE', 'RoleARN': d.EXECUTOR, 'Description': d.canonical(self.context).decode(), 'Changes': [], 'Capabilities': ['CAPABILITY_NAMED_IAM'], 'Parameters': [], 'CreationTime': '2026-11-10T00:00:00Z'}
        self.review = {'change_set': d.stable_changeset(self.result), 'template': copy.deepcopy(self.template), 'context': copy.deepcopy(self.context), 'asset_receipts': copy.deepcopy(self.receipts)}
        self.stack = {'StackId': d.STACK, 'StackStatus': 'UPDATE_COMPLETE', 'RoleARN': d.EXECUTOR, 'ChangeSetId': self.change_id}
        self.seal()
        self.aws = self.start(patch.object(d, 'aws', side_effect=self.aws_read))
        self.download = self.start(patch.object(d, 'download', side_effect=self.read_object))
        self.start(patch.object(d, 'CONFIG', config_path))
        self.start(patch.object(d, 'config', return_value=self.config))
        self.validate = self.start(patch.object(d, 'validate_template'))
        self.recheck = self.start(patch.object(d, 'website_recheck'))
        self.git = self.start(patch.object(d.subprocess, 'run', return_value=Mock(returncode=0)))
        self.start(patch.dict(os.environ, {'GITHUB_SHA': 'c' * 40}))

    def start(self, patcher):
        result = patcher.start()
        self.addCleanup(patcher.stop)
        return result

    def seal(self):
        digest = d.sha(d.canonical(self.review))
        self.index = {'name': self.name, 'review_sha256': digest}
        self.saved = {'name': self.name, 'review_sha256': digest, 'review': self.review}

    def read_object(self, key, version=None):
        if key == 'reviews/' + self.name + '/index.json':
            return d.canonical(self.index), {}
        if key == d.review_key(self.name, self.saved['review_sha256']):
            return d.canonical(self.saved), {}
        raise AssertionError('Unexpected object read: ' + key)

    def aws_read(self, service, operation, **kwargs):
        if (service, operation) == ('cloudformation', 'describe-change-set'):
            return copy.deepcopy(self.result)
        if (service, operation) == ('cloudformation', 'describe-stacks'):
            return {'Stacks': [copy.deepcopy(self.stack)]}
        if (service, operation) == ('cloudformation', 'get-template'):
            return {'TemplateBody': copy.deepcopy(self.template)}
        if (service, operation) == ('s3api', 'get-bucket-policy'):
            return {'Policy': '{}'}
        if (service, operation) == ('s3api', 'get-bucket-lifecycle-configuration'):
            return {}
        raise AssertionError('Unexpected AWS operation (writes forbidden): ' + service + ' ' + operation)

    def accepted(self):
        return d.reviewed_baseline(self.stack, self.template)

    def test_pinned_root_needs_no_review_reads(self):
        self.config['steady_state_baseline_sha256'] = d.sha(d.canonical(self.template))
        self.assertEqual(self.accepted()['website'], self.config['accepted_website_receipts'])
        self.aws.assert_not_called()
        self.download.assert_not_called()

    def test_executed_history_is_accepted_with_advanced_receipts(self):
        self.assertEqual(self.accepted(), {'sha256': self.context['template'], 'website': self.receipts})
        self.git.assert_called_once_with(['git', 'merge-base', '--is-ancestor', 'a' * 40, 'c' * 40], cwd=d.ROOT)
        self.recheck.assert_called_once()

    def test_baseline_is_read_only(self):
        result = d.baseline()
        self.assertEqual(result['_accepted_template'], self.template)
        self.assertEqual(result['_accepted_baseline']['website'], self.receipts)
        self.assertTrue(all(call.args[1] in {'get-bucket-policy', 'get-bucket-lifecycle-configuration', 'describe-stacks', 'get-template', 'describe-change-set'} for call in self.aws.call_args_list))

    def test_incomplete_rollback_and_unexecuted_rejected(self):
        for field, values in [('StackStatus', ['UPDATE_IN_PROGRESS', 'UPDATE_ROLLBACK_COMPLETE'])]:
            for value in values:
                with self.subTest(value=value):
                    self.stack[field] = value
                    with self.assertRaises(ValueError): self.accepted()
        self.stack['StackStatus'] = 'UPDATE_COMPLETE'
        for value in ['AVAILABLE', 'EXECUTE_IN_PROGRESS', 'UNAVAILABLE']:
            with self.subTest(value=value):
                self.result['ExecutionStatus'] = value
                with self.assertRaises(ValueError): self.accepted()

    def test_wrong_stack_or_changeset_identity_rejected(self):
        for field in ['StackId', 'ChangeSetId']:
            with self.subTest(field=field):
                old = self.result[field]
                self.result[field] = 'wrong'
                with self.assertRaises(ValueError): self.accepted()
                self.result[field] = old

    def test_unrecognized_live_changeset_rejected(self):
        for value in ['', self.change_id.replace('faith-isolated-update-', 'other-'), self.change_id.replace(d.ACCOUNT, '123456789012')]:
            with self.subTest(value=value):
                self.stack['ChangeSetId'] = value
                with self.assertRaises(ValueError): self.accepted()

    def test_wrong_executor_rejected(self):
        for target in [self.stack, self.result]:
            old = target['RoleARN']
            target['RoleARN'] = 'wrong'
            with self.assertRaises(ValueError): self.accepted()
            target['RoleARN'] = old

    def test_template_drift_rejected(self):
        self.template['Outputs']['Existing']['Value'] = 'drift'
        with self.assertRaises(ValueError): self.accepted()

    def test_config_drift_rejected(self):
        d.CONFIG.write_text('{"changed": true}')
        with self.assertRaises(ValueError): self.accepted()

    def test_nonancestor_source_rejected(self):
        self.git.return_value.returncode = 1
        with self.assertRaises(ValueError): self.accepted()

    def test_invalid_source_rejected_even_when_review_digest_valid(self):
        self.review['context']['source'] = 'not-a-commit'
        self.result['Description'] = d.canonical(self.review['context']).decode()
        self.review['change_set']['Description'] = self.result['Description']
        self.seal()
        with self.assertRaises(ValueError): self.accepted()
        self.git.assert_not_called()

    def test_review_tampering_rejected(self):
        self.review['asset_receipts'][self.key]['bytes'] += 1
        with self.assertRaises(ValueError): self.accepted()

    def test_invalid_index_rejected(self):
        for index in [{'name': 'wrong', 'review_sha256': self.saved['review_sha256']}, {**self.index, 'extra': True}, {**self.index, 'review_sha256': '../bad'}]:
            with self.subTest(index=index):
                self.index = index
                with self.assertRaises(ValueError): self.accepted()

    def test_missing_index_fails_closed(self):
        self.download.side_effect = subprocess.CalledProcessError(1, ['aws'], stderr='NoSuchKey')
        with self.assertRaises(subprocess.CalledProcessError): self.accepted()
        self.aws.assert_not_called()

    def test_changed_stable_fields_and_pagination_rejected(self):
        for field, value in [('Parameters', [{'ParameterKey': 'x', 'ParameterValue': 'bad'}]), ('Capabilities', []), ('NextToken', 'more'), ('Description', '{}')]:
            with self.subTest(field=field):
                old = copy.deepcopy(self.result)
                self.result[field] = value
                with self.assertRaises(ValueError): self.accepted()
                self.result = old

    def test_stable_fields_exclude_only_transient_status(self):
        result = {**self.result, 'StatusReason': 'done', 'NextToken': ''}
        stable = d.stable_changeset(result)
        self.assertEqual(set(result) - set(stable), {'Status', 'ExecutionStatus', 'StatusReason', 'NextToken'})
        for key in ['Description', 'Parameters', 'Capabilities', 'CreationTime', 'RoleARN', 'ChangeSetId']:
            self.assertEqual(stable[key], result[key])

    def test_code_and_site_source_only_changes_allowed_without_mutating_inputs(self):
        new = copy.deepcopy(self.template)
        new['Resources']['Function']['Properties']['Code']['S3Key'] = 'd' * 64 + '.zip'
        new['Resources'][d.SITE]['Properties']['SourceObjectKeys'] = ['d' * 64 + '.zip']
        original = copy.deepcopy(new)
        d.code_site_template_only(new, self.template)
        self.assertEqual(new, original)
        self.assertIn('Code', self.template['Resources']['Function']['Properties'])

    def test_infrastructure_top_level_and_metadata_mutations_rejected(self):
        mutations = [
            lambda t: t['Resources']['Role']['Properties'].update(Path='/other/'),
            lambda t: t['Resources']['Function']['Properties'].update(Handler='other.handler'),
            lambda t: t['Resources']['Function']['Metadata'].update(frozen=False),
            lambda t: t['Resources'][d.SITE]['Properties'].update(Prune=False),
            lambda t: t['Resources'][d.SITE]['Properties'].update(SourceBucketNames=['other']),
            lambda t: t['Outputs']['Existing'].update(Value='changed'),
            lambda t: t.update(Parameters={'New': {'Type': 'String'}}),
            lambda t: t['Resources'].pop('Role'),
            lambda t: t['Resources'].update(New={'Type': 'AWS::S3::Bucket'}),
        ]
        for index, mutate in enumerate(mutations):
            with self.subTest(mutation=index):
                new = copy.deepcopy(self.template)
                mutate(new)
                with self.assertRaises(ValueError): d.code_site_template_only(new, self.template)

    def test_prepare_exact_template_noop_without_creating_changeset(self):
        publication = self.path / 'publication.json'
        publication.write_bytes(d.canonical({'activation_sha256': d.sha(d.CONFIG.read_bytes()), 'source_commit': 'c' * 40, 'template_sha256': d.sha(d.canonical(self.template)), 'asset_receipts': self.receipts}))
        (self.path / 'published-template.json').write_bytes(d.canonical(self.template))
        with patch.object(d, 'source_gate', return_value='c' * 40), patch.object(d, 'workflow_output') as output:
            d.prepare(publication, self.name)
        output.assert_called_once_with(changes='false')
        self.assertFalse((self.path / 'review.json').exists())
        self.assertFalse(any(call.args[1] == 'create-change-set' for call in self.aws.call_args_list))

    def test_bucket_policy_and_lifecycle_changes_rejected(self):
        self.config['asset_bucket_policy_sha256'] = 'f' * 64
        with self.assertRaises(ValueError): d.baseline()
        self.config['asset_bucket_policy_sha256'] = d.sha(d.canonical({}))
        original = self.aws_read
        self.aws.side_effect = lambda service, operation, **kw: {'Rules': [{'Status': 'Enabled'}]} if operation == 'get-bucket-lifecycle-configuration' else original(service, operation, **kw)
        with self.assertRaises(ValueError): d.baseline()

    def absent_lifecycle(self, service, operation, **kwargs):
        if operation == 'get-bucket-lifecycle-configuration':
            raise subprocess.CalledProcessError(254, ['aws'], stderr='An error occurred (NoSuchLifecycleConfiguration) when calling the GetBucketLifecycleConfiguration operation: The lifecycle configuration does not exist\n')
        return self.aws_read(service, operation, **kwargs)

    def test_absent_lifecycle_configuration_is_accepted(self):
        self.aws.side_effect = self.absent_lifecycle
        result = d.baseline()
        self.assertEqual(result['_accepted_template'], self.template)
        self.assertEqual(result['_accepted_baseline']['sha256'], self.context['template'])

    def test_other_lifecycle_errors_still_fail(self):
        def aws(service, operation, **kwargs):
            if operation == 'get-bucket-lifecycle-configuration':
                raise subprocess.CalledProcessError(254, ['aws'], stderr='An error occurred (AccessDenied) when calling the GetBucketLifecycleConfiguration operation: denied\n')
            return self.aws_read(service, operation, **kwargs)
        self.aws.side_effect = aws
        with self.assertRaises(ValueError) as raised:
            d.baseline()
        self.assertIn('Lifecycle absence is not verified', str(raised.exception))

    def test_expected_missing_lifecycle_does_not_print(self):
        stderr = 'An error occurred (NoSuchLifecycleConfiguration) when calling the GetBucketLifecycleConfiguration operation: The lifecycle configuration does not exist\n'
        def run(args, check, capture_output, text):
            return subprocess.CompletedProcess(args, 254, stdout='', stderr=stderr)
        captured = io.StringIO()
        with patch.object(d.subprocess, 'run', side_effect=run), patch.object(d.sys, 'stderr', captured):
            with self.assertRaises(subprocess.CalledProcessError):
                REAL_AWS('s3api', 'get-bucket-lifecycle-configuration', bucket=d.BUCKET, expected_bucket_owner=d.ACCOUNT, _quiet=d.lifecycle_absent)
        self.assertEqual(captured.getvalue(), '')

    def deleted_change_set(self, service, operation, **kwargs):
        if operation == 'describe-change-set':
            raise subprocess.CalledProcessError(254, ['aws'], stderr='An error occurred (ChangeSetNotFound) when calling the DescribeChangeSet operation: ChangeSet [faith-isolated-update-previous] does not exist\n')
        return self.aws_read(service, operation, **kwargs)

    def test_deleted_executed_change_set_is_an_accepted_baseline(self):
        self.stack['LastUpdatedTime'] = '2026-11-14T23:23:47.000000+00:00'
        self.review['classic_change_set'] = d.stable_changeset(self.result)
        self.seal()
        calls = []
        def aws(service, operation, **kwargs):
            if operation == 'describe-change-set':
                calls.append(kwargs.get('include_property_values', False))
            return self.deleted_change_set(service, operation, **kwargs)
        self.aws.side_effect = aws
        self.assertEqual(self.accepted(), {'sha256': self.context['template'], 'website': self.receipts})
        self.assertEqual(calls, [True])
        self.recheck.assert_called_once()

    def test_deleted_change_set_rejects_template_identity_and_time_mismatch(self):
        self.stack['LastUpdatedTime'] = '2026-11-14T23:23:47Z'
        self.aws.side_effect = self.deleted_change_set
        self.template['Outputs']['Existing']['Value'] = 'drift'
        with self.assertRaises(ValueError):
            self.accepted()
        self.template['Outputs']['Existing']['Value'] = 'fixed'
        self.review['change_set']['ChangeSetId'] = 'wrong'
        self.seal()
        with self.assertRaises(ValueError):
            self.accepted()
        self.review['change_set']['ChangeSetId'] = self.change_id
        self.review['classic_change_set'] = d.stable_changeset({**self.result, 'ChangeSetId': 'wrong'})
        self.seal()
        with self.assertRaises(ValueError):
            self.accepted()
        self.review.pop('classic_change_set')
        self.seal()
        self.stack['LastUpdatedTime'] = '2026-11-09T00:00:00Z'
        with self.assertRaises(ValueError) as raised:
            self.accepted()
        self.assertIn('predates', str(raised.exception))
        self.stack.pop('LastUpdatedTime')
        with self.assertRaises(ValueError):
            self.accepted()

    def test_deleted_change_set_still_rejects_other_describe_errors(self):
        def aws(service, operation, **kwargs):
            if operation == 'describe-change-set':
                raise subprocess.CalledProcessError(254, ['aws'], stderr='An error occurred (AccessDenied) when calling the DescribeChangeSet operation: denied\n')
            return self.aws_read(service, operation, **kwargs)
        self.aws.side_effect = aws
        with self.assertRaises(subprocess.CalledProcessError) as raised:
            self.accepted()
        self.assertIn('AccessDenied', raised.exception.stderr)

    def test_live_classic_change_set_must_still_match(self):
        self.review['classic_change_set'] = d.stable_changeset(self.result)
        self.review['classic_change_set']['Parameters'] = [{'ParameterKey': 'x', 'ParameterValue': 'bad'}]
        self.seal()
        calls = []
        original = self.aws_read
        def aws(service, operation, **kwargs):
            if operation == 'describe-change-set':
                calls.append(bool(kwargs.get('include_property_values')))
            return original(service, operation, **kwargs)
        self.aws.side_effect = aws
        with self.assertRaises(ValueError):
            self.accepted()
        self.assertEqual(calls, [True, False])

    def test_root_then_two_releases_then_noop_without_activation_edit(self):
        root_hash = d.sha(d.canonical(self.template))
        self.config['steady_state_baseline_sha256'] = root_hash
        original_config = copy.deepcopy(self.config)
        original_config_bytes = d.CONFIG.read_bytes()
        original_aws = self.aws_read
        prepared = {}

        def aws(service, operation, **kwargs):
            if operation == 'create-change-set':
                prepared['name'] = kwargs['change_set_name']
                prepared['context'] = json.loads(kwargs['description'])
                prepared['id'] = self.change_id.replace(self.name, prepared['name'])
                return {'StackId': d.STACK, 'Id': prepared['id']}
            if operation == 'describe-change-set' and kwargs['change_set_name'] == prepared.get('name'):
                return {'Status': 'CREATE_COMPLETE'}
            return original_aws(service, operation, **kwargs)

        def reviewed_change(name):
            result = copy.deepcopy(self.result)
            result.update(ChangeSetId=prepared['id'], Description=d.canonical(prepared['context']).decode())
            result['ExecutionStatus'] = 'AVAILABLE'
            return {'change_set': d.stable_changeset(result), 'context': prepared['context'], 'template': prepared['template']}, 'unused'

        self.aws.side_effect = aws
        publication = self.path / 'publication.json'
        previous_hash = root_hash
        with patch.object(d, 'source_gate', return_value='c' * 40), patch.object(d, 'changeset', side_effect=reviewed_change), patch.object(d, 'workflow_output') as output:
            for number in [1, 2]:
                next_template = copy.deepcopy(self.template)
                next_template['Resources']['Function']['Properties']['Code']['S3ObjectVersion'] = 'version-' + str(number + 1)
                next_receipts = copy.deepcopy(self.receipts)
                next_receipts[self.key]['version_id'] = 'version-' + str(number + 1)
                prepared['template'] = next_template
                publication.write_bytes(d.canonical({'activation_sha256': d.sha(d.CONFIG.read_bytes()), 'source_commit': 'c' * 40, 'template_sha256': d.sha(d.canonical(next_template)), 'asset_receipts': next_receipts, 'template_url': 'https://example.invalid/immutable', 'parameter_keys': []}))
                (self.path / 'published-template.json').write_bytes(d.canonical(next_template))
                name = 'faith-isolated-update-release-' + str(number)
                d.prepare(publication, name)
                self.assertEqual(prepared['context']['baseline'], previous_hash)
                receipt = json.loads((self.path / 'review.json').read_text())
                self.name = name
                self.change_id = prepared['id']
                self.stack['ChangeSetId'] = self.change_id
                self.review = receipt['review']
                self.template = next_template
                self.receipts = next_receipts
                self.result = {**copy.deepcopy(self.review['change_set']), 'Status': 'CREATE_COMPLETE', 'ExecutionStatus': 'EXECUTE_COMPLETE'}
                self.seal()
                previous_hash = d.sha(d.canonical(next_template))
                prepared.pop('name')
                self.assertEqual(self.accepted()['sha256'], previous_hash)
            writes_before = sum(call.args[1] == 'create-change-set' for call in self.aws.call_args_list)
            d.prepare(publication, 'faith-isolated-update-noop')
            self.assertEqual(sum(call.args[1] == 'create-change-set' for call in self.aws.call_args_list), writes_before)
            self.assertEqual(output.call_args.kwargs, {'changes': 'false'})
        self.assertEqual(self.config, original_config)
        self.assertEqual(d.CONFIG.read_bytes(), original_config_bytes)

    def test_execute_rejects_conflicting_index_before_execution(self):
        self.index['review_sha256'] = 'f' * 64
        with patch.object(d, 'source_gate'), patch.object(d, 'baseline'), patch.object(d, 'changeset') as changeset:
            with self.assertRaises(ValueError): d.execute(self.name, self.saved['review_sha256'])
        changeset.assert_not_called()
        self.aws.assert_not_called()

    def test_store_review_writes_digest_then_exact_immutable_index(self):
        receipt_path = self.path / 'review.json'
        receipt_path.write_bytes(d.canonical(self.saved))
        objects = {}
        order = []

        def put(path, key, digest):
            import base64
            import hashlib
            data = Path(path).read_bytes()
            self.assertEqual(digest, base64.b64encode(hashlib.sha256(data).digest()).decode())
            objects[key] = {'VersionId': 'stored-version', 'ChecksumSHA256': digest, 'ContentLength': len(data), 'ServerSideEncryption': 'AES256'}
            order.append((key, json.loads(data)))
            return {'VersionId': 'stored-version'}

        with patch.object(d, 'source_gate', return_value='a' * 40), patch.object(d, 'aws', return_value={'Contents': []}), patch.object(d, 'put', side_effect=put), patch.object(d, 'head', side_effect=lambda key, version=None: objects[key]):
            d.store_review(receipt_path)
        self.assertEqual([key for key, _ in order], [d.review_key(self.name, self.saved['review_sha256']), 'reviews/' + self.name + '/index.json'])
        self.assertEqual(order[1][1], self.index)

    def test_store_review_rejects_existing_conflicting_index(self):
        receipt_path = self.path / 'review.json'
        receipt_path.write_bytes(d.canonical(self.saved))
        import base64
        import hashlib
        data = d.canonical(self.saved)
        valid_head = {'VersionId': 'stored-version', 'ChecksumSHA256': base64.b64encode(hashlib.sha256(data).digest()).decode(), 'ContentLength': len(data), 'ServerSideEncryption': 'AES256'}
        with patch.object(d, 'source_gate', return_value='a' * 40), patch.object(d, 'aws', side_effect=lambda service, operation, **kw: {'Contents': [{'Key': kw['prefix']}]}), patch.object(d, 'head', return_value=valid_head), patch.object(d, 'put') as put:
            with self.assertRaises(ValueError): d.store_review(receipt_path)
        put.assert_not_called()

    def test_workflow_restores_main_and_preserves_manual_guards(self):
        workflow = (d.ROOT / '.github/workflows/deploy.yml').read_text()
        self.assertIn('  push:\n    branches: [main]', workflow)
        self.assertIn('options: [verify, prepare, execute]', workflow)
        self.assertIn('cancel-in-progress: false', workflow)
        self.assertIn('fetch-depth: 0', workflow)
        self.assertIn("if: inputs.operation == 'verify'", workflow)
        self.assertIn("if: inputs.operation == 'execute'", workflow)
        self.assertIn("if: github.event_name == 'push' && steps.prepare.outputs.changes == 'true'", workflow)
        self.assertIn('CHANGE_SET: ${{ steps.prepare.outputs.change_set }}', workflow)
        self.assertIn('REVIEW_SHA256: ${{ steps.prepare.outputs.review_sha256 }}', workflow)
        self.assertNotIn('cdk deploy', workflow)
        self.assertIn('contents: read', workflow)
        readme = (d.ROOT / '.infrastructure/deployment/README.md').read_text()
        self.assertIn('MaintainSixExistingFunctions', readme)
        self.assertIn('DenyForeignMaintainSixExistingFunctions', readme)
        self.assertIn('function:<name>:$LATEST', readme)
        self.assertIn('CustomCDKBucketDeployment8693-YnwLH9lcfehb', readme)
        self.assertIn('CustomS3AutoDeleteObjectsCust-rXSTCaWIl8bL', readme)

    def test_aws_cli_failure_prints_stderr(self):
        stderr = 'An error occurred (ChangeSetNotFound) when calling the DescribeChangeSet operation: ChangeSet does not exist\n'
        def run(args, check, capture_output, text):
            return subprocess.CompletedProcess(args, 254, stdout='', stderr=stderr)
        captured = io.StringIO()
        with patch.object(d.subprocess, 'run', side_effect=run), patch.object(d.sys, 'stderr', captured):
            with self.assertRaises(subprocess.CalledProcessError) as raised:
                REAL_AWS('cloudformation', 'describe-change-set', stack_name=d.STACK, change_set_name=self.name)
        self.assertIn('ChangeSetNotFound', captured.getvalue())
        self.assertIn('ChangeSetNotFound', raised.exception.stderr)

    def test_execute_accepts_deleted_change_set_after_update_complete(self):
        review = {'change_set': d.stable_changeset(self.result), 'classic_change_set': {'Changes': []}, 'template': copy.deepcopy(self.template), 'context': copy.deepcopy(self.context)}
        full = {**review, 'asset_receipts': copy.deepcopy(self.receipts)}
        digest = d.sha(d.canonical(full))
        self.index = {'name': self.name, 'review_sha256': digest}
        self.saved = {'name': self.name, 'review_sha256': digest, 'review': full}
        operations = []

        def aws(service, operation, **kwargs):
            operations.append(operation)
            if operation == 'execute-change-set':
                return {}
            if operation == 'describe-stacks':
                return {'Stacks': [{'StackStatus': 'UPDATE_COMPLETE', 'StackId': d.STACK}]}
            if operation == 'describe-change-set':
                raise subprocess.CalledProcessError(254, ['aws'], stderr='An error occurred (ChangeSetNotFound) when calling the DescribeChangeSet operation')
            if operation == 'get-template':
                return {'TemplateBody': copy.deepcopy(self.template)}
            if operation == 'head-object':
                receipt = self.receipts[self.key]
                return {'VersionId': receipt['version_id'], 'ChecksumSHA256': receipt['sha256_base64'], 'ContentLength': receipt['bytes'], 'ServerSideEncryption': 'AES256'}
            raise AssertionError(operation)

        with patch.object(d, 'source_gate', return_value='c' * 40), patch.object(d, 'baseline'), patch.object(d, 'changeset', return_value=(copy.deepcopy(review), 'unused')), patch.object(d, 'aws', side_effect=aws):
            d.execute(self.name, digest)
        self.assertEqual(operations, ['head-object', 'execute-change-set', 'describe-stacks', 'describe-change-set', 'get-template'])
        self.recheck.assert_called()

    def test_execute_still_fails_when_change_set_error_is_not_missing(self):
        review = {'change_set': d.stable_changeset(self.result), 'template': copy.deepcopy(self.template), 'context': copy.deepcopy(self.context)}
        full = {**review, 'asset_receipts': copy.deepcopy(self.receipts)}
        digest = d.sha(d.canonical(full))
        self.index = {'name': self.name, 'review_sha256': digest}
        self.saved = {'name': self.name, 'review_sha256': digest, 'review': full}

        def aws(service, operation, **kwargs):
            if operation == 'head-object':
                receipt = self.receipts[self.key]
                return {'VersionId': receipt['version_id'], 'ChecksumSHA256': receipt['sha256_base64'], 'ContentLength': receipt['bytes'], 'ServerSideEncryption': 'AES256'}
            if operation == 'execute-change-set':
                return {}
            if operation == 'describe-stacks':
                return {'Stacks': [{'StackStatus': 'UPDATE_COMPLETE'}]}
            if operation == 'describe-change-set':
                raise subprocess.CalledProcessError(254, ['aws'], stderr='An error occurred (AccessDenied) when calling the DescribeChangeSet operation')
            raise AssertionError(operation)

        with patch.object(d, 'source_gate', return_value='c' * 40), patch.object(d, 'baseline'), patch.object(d, 'changeset', return_value=(copy.deepcopy(review), 'unused')), patch.object(d, 'aws', side_effect=aws):
            with self.assertRaises(subprocess.CalledProcessError) as raised:
                d.execute(self.name, digest)
        self.assertIn('AccessDenied', raised.exception.stderr)

    def cdk_helper_changes(self, bucket_suffix='81C01536', delete_suffix='9D90184F', site_suffix='76CF21F1', auto_suffix='8750E461'):
        bucket_handler = 'CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756C' + bucket_suffix
        delete_handler = 'CustomS3AutoDeleteObjectsCustomResourceProviderHandler' + delete_suffix
        proof = json.loads((d.ROOT / '.infrastructure/deployment/website-conditional-proof.json').read_text())

        def code_detail():
            return {'Target': {'Attribute': 'Properties', 'Name': 'Code', 'RequiresRecreation': 'Never', 'Path': '/Properties/Code/S3Key', 'BeforeValue': 'old', 'AfterValue': 'new', 'AttributeChangeType': 'Modify'}, 'Evaluation': 'Static', 'ChangeSource': 'DirectModification'}

        def token_detail(handler):
            return {'Target': {'Attribute': 'Properties', 'Name': 'ServiceToken', 'RequiresRecreation': 'Conditionally'}, 'Evaluation': 'Dynamic', 'ChangeSource': 'ResourceAttribute', 'CausingEntity': handler + '.Arn'}

        return [
            {'ResourceChange': {'LogicalResourceId': bucket_handler, 'ResourceType': 'AWS::Lambda::Function', 'Action': 'Modify', 'Replacement': 'False', 'Scope': ['Properties'], 'Details': [code_detail()]}},
            {'ResourceChange': {'LogicalResourceId': delete_handler, 'ResourceType': 'AWS::Lambda::Function', 'Action': 'Modify', 'Replacement': 'False', 'Scope': ['Properties'], 'Details': [code_detail()]}},
            {'ResourceChange': {'LogicalResourceId': 'WebsiteDeployCustomResource' + site_suffix, 'ResourceType': 'Custom::CDKBucketDeployment', 'Action': 'Modify', 'Replacement': 'Conditional', 'Scope': ['Properties'], 'PhysicalResourceId': proof['physical_id'], 'Details': [token_detail(bucket_handler)]}},
            {'ResourceChange': {'LogicalResourceId': 'WebsiteBucketAutoDeleteObjectsCustomResource' + auto_suffix, 'ResourceType': 'Custom::S3AutoDeleteObjects', 'Action': 'Modify', 'Replacement': 'Conditional', 'Scope': ['Properties'], 'Details': [token_detail(delete_handler)]}},
        ]

    def live_helper_change_set(self, name_service_token=True):
        """DescribeChangeSet rows from run 43646147991. Literal CDK logical IDs, not a shortened prefix."""
        bucket = 'CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756C81C01536'
        delete = 'CustomS3AutoDeleteObjectsCustomResourceProviderHandler9D90184F'
        auto = 'WebsiteBucketAutoDeleteObjectsCustomResource8750E461'
        site = 'WebsiteDeployCustomResource76CF21F1'
        token = {'Attribute': 'Properties', 'RequiresRecreation': 'Conditionally'}
        if name_service_token:
            token['Name'] = 'ServiceToken'

        def code():
            return {'Target': {'Attribute': 'Properties', 'Name': 'Code', 'RequiresRecreation': 'Never'}, 'ChangeSource': 'DirectModification'}

        def service(handler):
            return {'Target': dict(token), 'ChangeSource': 'ResourceAttribute', 'CausingEntity': handler + '.Arn'}

        return [
            {'ResourceChange': {'LogicalResourceId': bucket, 'ResourceType': 'AWS::Lambda::Function', 'Action': 'Modify', 'Replacement': 'False', 'Details': [code()]}},
            {'ResourceChange': {'LogicalResourceId': delete, 'ResourceType': 'AWS::Lambda::Function', 'Action': 'Modify', 'Replacement': 'False', 'Details': [code()]}},
            {'ResourceChange': {'LogicalResourceId': auto, 'ResourceType': 'Custom::S3AutoDeleteObjects', 'Action': 'Modify', 'Replacement': 'Conditional', 'Details': [service(delete)]}},
            {'ResourceChange': {'LogicalResourceId': site, 'ResourceType': 'Custom::CDKBucketDeployment', 'Action': 'Modify', 'Replacement': 'Conditional', 'Details': [service(bucket)]}},
        ]

    def test_live_helper_change_set_passes(self):
        changes = self.live_helper_change_set()
        tokens = d.review_routine_changes({'Changes': changes})
        self.assertEqual([resource['LogicalResourceId'] for resource in tokens], [
            'WebsiteBucketAutoDeleteObjectsCustomResource8750E461',
            'WebsiteDeployCustomResource76CF21F1'])
        # Auto-delete is not SITE. Put it first, and omit Target.Name, which is how this fell through to the allow-list.
        unnamed = self.live_helper_change_set(name_service_token=False)
        auto = unnamed.pop(2)
        tokens = d.review_routine_changes({'Changes': [auto, *unnamed]})
        self.assertEqual([resource['LogicalResourceId'] for resource in tokens], [
            'WebsiteBucketAutoDeleteObjectsCustomResource8750E461',
            'WebsiteDeployCustomResource76CF21F1'])

    def property_value_views(self):
        """Classic view is the 4 helper changes. Property values keep the 2 Lambdas, repeat Code, and add 27 placeholders. The custom resources are absent there."""
        classic_changes = self.live_helper_change_set()
        lambdas = []
        for change in classic_changes:
            if change['ResourceChange']['ResourceType'] != 'AWS::Lambda::Function':
                continue
            detailed = copy.deepcopy(change)
            detailed['ResourceChange']['Details'] = change['ResourceChange']['Details'] * 2
            lambdas.append(detailed)
        spurious = [
            ('AplosToKlaviyoScheduleAllowEventRulefaithhomeappstackAplosToKlaviyoFunctionCB97A457B5E6F665', 'AWS::Lambda::Permission'),
            ('NewsletterApiECAEF2CC', 'AWS::ApiGateway::RestApi'),
            ('NewsletterApinewsletter7D8EF847', 'AWS::ApiGateway::Resource'),
            ('NewsletterApinewslettersubscribe5D5E738A', 'AWS::ApiGateway::Resource'),
            ('NewsletterApiformsEA1C221F', 'AWS::ApiGateway::Resource'),
            ('NewsletterApiformsapply61EA614C', 'AWS::ApiGateway::Resource'),
            ('NewsletterApiformscontact305D53F5', 'AWS::ApiGateway::Resource'),
            ('NewsletterApiformsvolunteerFD6539AD', 'AWS::ApiGateway::Resource'),
            ('NewsletterApiOPTIONSE5DFA854', 'AWS::ApiGateway::Method'),
            ('NewsletterApinewsletterOPTIONSD205A98B', 'AWS::ApiGateway::Method'),
            ('NewsletterApinewslettersubscribeOPTIONSAB77DDE3', 'AWS::ApiGateway::Method'),
            ('NewsletterApinewslettersubscribePOST92D36835', 'AWS::ApiGateway::Method'),
            ('NewsletterApiformsOPTIONS337F9DAC', 'AWS::ApiGateway::Method'),
            ('NewsletterApiformsapplyOPTIONSC22B973B', 'AWS::ApiGateway::Method'),
            ('NewsletterApiformsapplyPOSTE1391C40', 'AWS::ApiGateway::Method'),
            ('NewsletterApiformscontactOPTIONSF1B6EC6B', 'AWS::ApiGateway::Method'),
            ('NewsletterApiformscontactPOSTC39E773A', 'AWS::ApiGateway::Method'),
            ('FaithHomeEmailIdentityDkimDnsToken1DD5F88E6', 'AWS::Route53::RecordSet'),
            ('FaithHomeEmailIdentityDkimDnsToken21D319015', 'AWS::Route53::RecordSet'),
            ('FaithHomeEmailIdentityDkimDnsToken394DD0EA9', 'AWS::Route53::RecordSet'),
            ('WebsiteDomainAlias4A867D25', 'AWS::Route53::RecordSet'),
            ('WebsiteDomainAliasIpv66976D361', 'AWS::Route53::RecordSet'),
            ('RedirectRedirectAliasRecord38a574E46888C9', 'AWS::Route53::RecordSet'),
            ('RedirectRedirectAliasRecordSix38a57496FB1BC7', 'AWS::Route53::RecordSet'),
            ('FormSubmitFunctionServiceRoleDefaultPolicyC8A9D1BC', 'AWS::IAM::Policy'),
            ('WebsiteDist09C4ADD9', 'AWS::CloudFront::Distribution'),
            ('RedirectRedirectDistributionCFDistribution9866C854', 'AWS::CloudFront::Distribution'),
        ]
        self.assertEqual(len(lambdas), 2)
        self.assertEqual(len(spurious), 27)
        self.assertNotIn('WebsiteBucketAutoDeleteObjectsCustomResource8750E461', [change['ResourceChange']['LogicalResourceId'] for change in lambdas])
        resources = {logical_id: {'Type': resource_type, 'Properties': {'Marker': logical_id}} for logical_id, resource_type in spurious}
        detailed = lambdas + [{
            'ResourceChange': {
                'LogicalResourceId': logical_id, 'ResourceType': resource_type, 'Action': 'Modify', 'Replacement': 'True', 'Scope': ['Properties'],
                'Details': [{'Target': {'Attribute': 'Properties', 'Name': 'DistributionConfig' if resource_type == 'AWS::CloudFront::Distribution' else 'FunctionName', 'RequiresRecreation': 'Always', 'AfterValue': '{{changeSet:KNOWN_AFTER_APPLY}}', 'AttributeChangeType': 'Modify'}, 'Evaluation': 'Static', 'ChangeSource': 'DirectModification'}],
            },
        } for logical_id, resource_type in spurious]
        self.assertEqual(len(detailed), 29)
        return classic_changes, detailed, {'Resources': resources}

    def test_classic_change_set_ignores_known_after_apply_placeholders(self):
        classic_changes, detailed, template = self.property_value_views()
        authoritative = d.authoritative_changes({'Changes': classic_changes}, {'Changes': detailed}, template, template)
        self.assertEqual([change['ResourceChange']['LogicalResourceId'] for change in authoritative], [
            'CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756C81C01536',
            'CustomS3AutoDeleteObjectsCustomResourceProviderHandler9D90184F',
            'WebsiteBucketAutoDeleteObjectsCustomResource8750E461',
            'WebsiteDeployCustomResource76CF21F1'])
        self.assertEqual(len(authoritative[0]['ResourceChange']['Details']), 2)
        tokens = d.review_routine_changes({'Changes': authoritative})
        self.assertEqual([resource['LogicalResourceId'] for resource in tokens], [
            'WebsiteBucketAutoDeleteObjectsCustomResource8750E461', 'WebsiteDeployCustomResource76CF21F1'])
        review = {'change_set': d.stable_changeset({'Changes': detailed, 'ChangeSetId': 'values'}), 'classic_change_set': d.stable_changeset({'Changes': classic_changes, 'ChangeSetId': 'classic'})}
        digest = d.sha(d.canonical(review))
        for key in ('change_set', 'classic_change_set'):
            tampered = copy.deepcopy(review)
            tampered[key]['Changes'][0]['ResourceChange']['Action'] = 'Remove'
            self.assertNotEqual(digest, d.sha(d.canonical(tampered)))
        real_value = copy.deepcopy(detailed)
        real_value[-1]['ResourceChange']['Details'][0]['Target']['AfterValue'] = 'actual-distribution-config'
        with self.assertRaises(ValueError):
            d.authoritative_changes({'Changes': classic_changes}, {'Changes': real_value}, template, template)
        drifted = copy.deepcopy(template)
        drifted['Resources'][detailed[-1]['ResourceChange']['LogicalResourceId']]['Properties']['Marker'] = 'edited'
        with self.assertRaises(ValueError):
            d.authoritative_changes({'Changes': classic_changes}, {'Changes': detailed}, drifted, template)
        classic_only_bucket = classic_changes + [{'ResourceChange': {'LogicalResourceId': 'WebsiteBucket75C24D94', 'ResourceType': 'AWS::S3::Bucket', 'Action': 'Modify', 'Replacement': 'False', 'Details': [{'Target': {'Attribute': 'Properties', 'Name': 'BucketName', 'RequiresRecreation': 'Always'}, 'ChangeSource': 'DirectModification'}]}}]
        with self.assertRaises(ValueError):
            d.authoritative_changes({'Changes': classic_only_bucket}, {'Changes': detailed}, template, template)

    def test_live_views_pass_code_and_template_guards(self):
        identities = json.loads((d.ROOT / '.infrastructure/deployment/deployed-function-identities.json').read_text())
        bucket_handler = 'CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756C81C01536'
        delete_handler = 'CustomS3AutoDeleteObjectsCustomResourceProviderHandler9D90184F'
        auto_custom = 'WebsiteBucketAutoDeleteObjectsCustomResource8750E461'
        old_key, new_key, shared_key, version = 'a' * 64 + '.zip', 'b' * 64 + '.zip', 'c' * 64 + '.zip', 'version-one'
        classic_changes, detailed, placeholder_template = self.property_value_views()
        for change in detailed:
            resource = change['ResourceChange']
            if resource['ResourceType'] != 'AWS::Lambda::Function':
                continue
            detail = {'Target': {'Attribute': 'Properties', 'Name': 'Code', 'RequiresRecreation': 'Never', 'Path': '/Properties/Code/S3Key', 'BeforeValue': old_key, 'AfterValue': new_key, 'AttributeChangeType': 'Modify'}, 'Evaluation': 'Static', 'ChangeSource': 'DirectModification'}
            resource['Details'] = [detail, copy.deepcopy(detail)]
            resource['PhysicalResourceId'] = identities[resource['LogicalResourceId']]
            resource['Scope'] = ['Properties']

        def function(key):
            return {'Type': 'AWS::Lambda::Function', 'Properties': {'Code': {'S3Bucket': d.BUCKET, 'S3Key': key, 'S3ObjectVersion': version}, 'Handler': 'index.handler'}}

        def stack(helper_key):
            resources = {logical_id: function(helper_key if logical_id in (bucket_handler, delete_handler) else shared_key) for logical_id in identities}
            resources[d.SITE] = {'Type': 'Custom::CDKBucketDeployment', 'Properties': {'ServiceToken': {'Fn::GetAtt': [bucket_handler, 'Arn']}, 'SourceBucketNames': [d.BUCKET], 'SourceObjectKeys': [shared_key], 'Prune': True}}
            resources[auto_custom] = {'Type': 'Custom::S3AutoDeleteObjects', 'Properties': {'ServiceToken': {'Fn::GetAtt': [delete_handler, 'Arn']}, 'BucketName': 'site'}}
            resources.update(placeholder_template['Resources'])
            return {'Resources': resources}

        current, proposed = stack(old_key), stack(new_key)
        authoritative = d.authoritative_changes({'Changes': classic_changes}, {'Changes': detailed}, proposed, current)
        d.review_routine_changes({'Changes': authoritative})
        d.lambda_code_only_changes({'Changes': authoritative}, proposed, current)
        d.code_site_template_only(proposed, current)

    def test_cdk_helper_code_and_service_token_update_passes(self):
        changes = self.cdk_helper_changes()
        tokens = d.review_routine_changes({'Changes': changes})
        self.assertEqual([resource['LogicalResourceId'] for resource in tokens], [
            'WebsiteDeployCustomResource76CF21F1',
            'WebsiteBucketAutoDeleteObjectsCustomResource8750E461'])
        rotated = d.review_routine_changes({'Changes': self.cdk_helper_changes('AABBCCDD', 'BBCCDDEE', '11223344', 'CCDDEEFF')})
        self.assertEqual(len(rotated), 2)

    def test_cdk_helper_non_code_property_rejected(self):
        changes = self.cdk_helper_changes()
        changes[0]['ResourceChange']['Details'][0]['Target'].update(Name='Runtime', RequiresRecreation='Conditionally', Path='/Properties/Runtime')
        with self.assertRaises(ValueError):
            d.review_routine_changes({'Changes': changes})

    def test_helper_custom_resource_replacement_or_other_property_rejected(self):
        replaced = self.cdk_helper_changes()
        replaced[2]['ResourceChange']['Replacement'] = 'True'
        with self.assertRaises(ValueError):
            d.review_routine_changes({'Changes': replaced})
        retargeted = self.cdk_helper_changes()
        retargeted[3]['ResourceChange']['Details'][0]['Target']['Name'] = 'BucketName'
        with self.assertRaises(ValueError):
            d.review_routine_changes({'Changes': retargeted})
        crossed = self.cdk_helper_changes()
        crossed[2]['ResourceChange']['Details'][0]['CausingEntity'] = 'CustomS3AutoDeleteObjectsCustomResourceProviderHandler9D90184F.Arn'
        with self.assertRaises(ValueError):
            d.review_routine_changes({'Changes': crossed})

    def test_unrelated_and_helper_iam_changes_still_rejected(self):
        for logical_id, resource_type in [
            ('WebsiteBucket75C24D94', 'AWS::S3::Bucket'),
            ('CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRole89A01265', 'AWS::IAM::Role'),
            ('CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRoleDefaultPolicy88902FDF', 'AWS::IAM::Policy'),
        ]:
            with self.subTest(logical_id=logical_id):
                changes = self.cdk_helper_changes()
                changes.append({'ResourceChange': {'LogicalResourceId': logical_id, 'ResourceType': resource_type, 'Action': 'Modify', 'Replacement': 'False', 'Scope': ['Properties'], 'Details': [{'Target': {'Attribute': 'Properties', 'Name': 'Code', 'RequiresRecreation': 'Never'}, 'Evaluation': 'Static', 'ChangeSource': 'DirectModification'}]}})
                with self.assertRaises(ValueError):
                    d.review_routine_changes({'Changes': changes})
        added = self.cdk_helper_changes()
        added[0]['ResourceChange']['Action'] = 'Add'
        with self.assertRaises(ValueError):
            d.review_routine_changes({'Changes': added})

    def test_application_code_and_website_source_paths_remain(self):
        application = {'ResourceChange': {'LogicalResourceId': 'FormSubmitFunctionF95FB5A4', 'ResourceType': 'AWS::Lambda::Function', 'Action': 'Modify', 'Replacement': 'False'}}
        self.assertEqual(d.review_routine_changes({'Changes': [application]}), [])
        website = {'ResourceChange': {'LogicalResourceId': d.SITE, 'ResourceType': 'Custom::CDKBucketDeployment', 'Action': 'Modify', 'Replacement': 'Conditional', 'Scope': ['Properties'], 'Details': [{'Target': {'Attribute': 'Properties', 'Name': 'SourceObjectKeys', 'RequiresRecreation': 'Conditionally'}, 'Evaluation': 'Static', 'ChangeSource': 'DirectModification'}]}}
        self.assertEqual(d.review_routine_changes({'Changes': [website]}), [])

    def test_helper_change_set_passes_changeset_and_stays_in_the_review_digest(self):
        identities = json.loads((d.ROOT / '.infrastructure/deployment/deployed-function-identities.json').read_text())
        proof = json.loads((d.ROOT / '.infrastructure/deployment/website-conditional-proof.json').read_text())
        bucket_handler = 'CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756C81C01536'
        delete_handler = 'CustomS3AutoDeleteObjectsCustomResourceProviderHandler9D90184F'
        auto_custom = 'WebsiteBucketAutoDeleteObjectsCustomResource8750E461'
        old_key = 'a' * 64 + '.zip'
        new_key = 'b' * 64 + '.zip'
        shared_key = 'c' * 64 + '.zip'
        version = 'version-one'

        def function(key):
            return {'Type': 'AWS::Lambda::Function', 'Properties': {'Code': {'S3Bucket': d.BUCKET, 'S3Key': key, 'S3ObjectVersion': version}, 'Handler': 'index.handler'}}

        def template(helper_key):
            resources = {logical_id: function(helper_key if logical_id in (bucket_handler, delete_handler) else shared_key) for logical_id in identities}
            resources[d.SITE] = {'Type': 'Custom::CDKBucketDeployment', 'Properties': {'ServiceToken': {'Fn::GetAtt': [bucket_handler, 'Arn']}, 'SourceBucketNames': [d.BUCKET], 'SourceObjectKeys': [shared_key], 'Prune': True}}
            resources[auto_custom] = {'Type': 'Custom::S3AutoDeleteObjects', 'Properties': {'ServiceToken': {'Fn::GetAtt': [delete_handler, 'Arn']}, 'BucketName': 'site'}}
            resources['Role'] = {'Type': 'AWS::IAM::Role', 'Properties': {'Path': '/'}}
            return {'Resources': resources}

        current = template(old_key)
        proposed = template(new_key)

        def code_change(logical_id):
            before = {'S3Bucket': d.BUCKET, 'S3Key': old_key, 'S3ObjectVersion': version}
            after = {'S3Bucket': d.BUCKET, 'S3Key': new_key, 'S3ObjectVersion': version}
            return {'ResourceChange': {
                'LogicalResourceId': logical_id, 'PhysicalResourceId': identities[logical_id], 'ResourceType': 'AWS::Lambda::Function',
                'Action': 'Modify', 'Replacement': 'False', 'Scope': ['Properties'],
                'Details': [{'Target': {'Attribute': 'Properties', 'Name': 'Code', 'RequiresRecreation': 'Never', 'Path': '/Properties/Code/S3Key', 'BeforeValue': old_key, 'AfterValue': new_key, 'AttributeChangeType': 'Modify'}, 'Evaluation': 'Static', 'ChangeSource': 'DirectModification'}],
                'BeforeContext': json.dumps({'Properties': {'Code': before, 'Handler': 'index.handler'}}),
                'AfterContext': json.dumps({'Properties': {'Code': after, 'Handler': 'index.handler'}}),
            }}

        def token_change(logical_id, resource_type, handler, physical_id=None):
            resource = {'LogicalResourceId': logical_id, 'ResourceType': resource_type, 'Action': 'Modify', 'Replacement': 'Conditional', 'Scope': ['Properties'], 'Details': [{'Target': {'Attribute': 'Properties', 'Name': 'ServiceToken', 'RequiresRecreation': 'Conditionally'}, 'Evaluation': 'Dynamic', 'ChangeSource': 'ResourceAttribute', 'CausingEntity': handler + '.Arn'}]}
            if physical_id:
                resource['PhysicalResourceId'] = physical_id
            return {'ResourceChange': resource}

        changes = [
            code_change(bucket_handler), code_change(delete_handler),
            token_change(d.SITE, 'Custom::CDKBucketDeployment', bucket_handler, proof['physical_id']),
            token_change(auto_custom, 'Custom::S3AutoDeleteObjects', delete_handler),
        ]
        self.template = current
        self.config['steady_state_baseline_sha256'] = d.sha(d.canonical(current))
        context = {'schema': 1, 'source': 'c' * 40, 'config': d.sha(d.CONFIG.read_bytes()), 'template': d.sha(d.canonical(proposed)), 'executor': d.EXECUTOR, 'baseline': self.config['steady_state_baseline_sha256']}
        result = copy.deepcopy(self.result)
        result.update(ExecutionStatus='AVAILABLE', Description=d.canonical(context).decode(), Changes=changes)
        self.result = result
        original = self.aws_read

        def aws(service, operation, **kwargs):
            if (service, operation) == ('cloudformation', 'get-template') and kwargs.get('change_set_name'):
                return {'TemplateBody': copy.deepcopy(proposed)}
            return original(service, operation, **kwargs)

        self.aws.side_effect = aws
        with patch.object(d, 'source_gate', return_value='c' * 40):
            review, digest = d.changeset(self.name)
        self.assertEqual(digest, d.sha(d.canonical(review)))
        self.assertEqual(review['classic_change_set']['Changes'], review['change_set']['Changes'])
        self.assertEqual([change['ResourceChange']['LogicalResourceId'] for change in review['change_set']['Changes']], [
            bucket_handler, delete_handler, d.SITE, auto_custom])
        tampered = copy.deepcopy(review)
        tampered['change_set']['Changes'][0]['ResourceChange']['Details'][0]['Target']['AfterValue'] = 'tampered'
        self.assertNotEqual(digest, d.sha(d.canonical(tampered)))


if __name__ == '__main__':
    unittest.main()
