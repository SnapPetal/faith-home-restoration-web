#!/usr/bin/env python3
"""Patch the two Faith change-set statements in an already-downloaded policy.

Does not call AWS. FaithHomeCdkDeploy cannot change its own inline policy, and
the dedicated deployment workflow is not granted iam:PutRolePolicy.
"""
import argparse, copy, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / '.infrastructure/deployment/faith-cdk-deploy-change-set-statements.json'
DESCRIBE = 'cloudformation:DescribeChangeSet'
NAME_KEY = 'cloudformation:ChangeSetName'
OLD_ACTIONS = [
    'cloudformation:DeleteChangeSet',
    'cloudformation:DescribeChangeSet',
    'cloudformation:ExecuteChangeSet',
]


def load_source():
    return json.loads(SOURCE.read_text())


def _actions(statement):
    action = statement.get('Action', [])
    return [action] if isinstance(action, str) else list(action)


def _condition_keys(statement):
    keys = []
    for tests in statement.get('Condition', {}).values():
        keys.extend(tests)
    return keys


def _by_sid(statements):
    found = {}
    for statement in statements:
        sid = statement.get('Sid')
        if not sid or sid in found:
            raise ValueError('Faith change-set statements require unique Sids')
        found[sid] = statement
    return found


def _same(left, right):
    return json.dumps(left, sort_keys=True) == json.dumps(right, sort_keys=True)


def assert_describe_not_name_conditioned(policy):
    for statement in policy['Statement']:
        if DESCRIBE in _actions(statement) and NAME_KEY in _condition_keys(statement):
            raise ValueError(statement.get('Sid', DESCRIBE) + ' still conditions DescribeChangeSet on ' + NAME_KEY)


def _without_describe(statement):
    """Drop DescribeChangeSet and leave resource, condition, and order untouched."""
    updated = copy.deepcopy(statement)
    actions = [action for action in _actions(updated) if action != DESCRIBE]
    if actions == _actions(updated):
        raise ValueError(updated.get('Sid', '') + ' does not name DescribeChangeSet')
    if sorted(actions) != sorted(load_source()['name_conditioned_actions']):
        raise ValueError(updated.get('Sid', '') + ' names unexpected change-set actions')
    updated['Action'] = actions
    return updated


def patch_policy(policy):
    """Remove DescribeChangeSet from the two name gates and preserve every other field."""
    source = load_source()
    reviewed = {statement['Sid']: statement for statement in source['Statement']}
    deny_sid, allow_sid = source['replaces_sids']
    describe_deny = reviewed['DenyDescribeChangeSetOutsideFaithHomeAppStack']
    describe_allow = reviewed['DescribeExactFaithHomeAppStackChangeSet']
    updated = copy.deepcopy(policy)
    statements = updated['Statement']
    found = _by_sid(statements)
    for sid in (deny_sid, allow_sid):
        if sid not in found:
            raise ValueError('Live policy is missing statement ' + sid)
    deny_actions = tuple(sorted(_actions(found[deny_sid])))
    allow_actions = tuple(sorted(_actions(found[allow_sid])))
    if deny_actions != allow_actions:
        raise ValueError('Change-set allow and deny name different actions')
    already = tuple(sorted(source['name_conditioned_actions']))
    if deny_actions == already:
        if describe_deny['Sid'] not in found or describe_allow['Sid'] not in found:
            raise ValueError('Name gates no longer describe, but the stack-only describe statements are missing')
        if not _same(found[describe_deny['Sid']], describe_deny) or not _same(found[describe_allow['Sid']], describe_allow):
            raise ValueError('Stack-only describe statements do not match the reviewed document')
        assert_describe_not_name_conditioned(updated)
        return updated
    if deny_actions != tuple(sorted(OLD_ACTIONS)):
        raise ValueError('Refusing to patch a partially edited change-set policy')
    statements[:] = [
        statement for statement in statements
        if statement.get('Sid') not in {describe_deny['Sid'], describe_allow['Sid']}
    ]
    found = _by_sid(statements)
    deny_at = statements.index(found[deny_sid])
    statements[deny_at:deny_at + 1] = [_without_describe(found[deny_sid]), copy.deepcopy(describe_deny)]
    found = _by_sid(statements)
    allow_at = statements.index(found[allow_sid])
    statements[allow_at:allow_at + 1] = [_without_describe(found[allow_sid]), copy.deepcopy(describe_allow)]
    assert_describe_not_name_conditioned(updated)
    return updated


def main(argv):
    parser = argparse.ArgumentParser(description='Print a patched FaithHomeCdkDeployPolicy document')
    parser.add_argument('policy_json', type=Path, help='Document from iam get-role-policy, or its PolicyDocument object')
    args = parser.parse_args(argv)
    raw = json.loads(args.policy_json.read_text())
    document = raw.get('PolicyDocument', raw)
    if isinstance(document, str):
        document = json.loads(document)
    json.dump(patch_policy(document), sys.stdout, indent=2)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main(sys.argv[1:])
