#!/usr/bin/env python3
"""Explicit Faith-only publisher/CFN client. CDK is synthesis-only, never deployment.
CLI is executed only by publish/prepare/execute with activation manifest enabled.
"""
import argparse,base64,copy,hashlib,json,os,re,subprocess,sys,time,zipfile,tempfile,io,stat
from datetime import datetime
from pathlib import Path
from urllib.parse import quote
ROOT=Path(__file__).resolve().parents[2]
BUCKET='faith-home-cdk-assets-664759038511-us-east-1'
ACCOUNT='664759038511'; REGION='us-east-1'
STACK='arn:aws:cloudformation:us-east-1:664759038511:stack/faith-home-app-stack/eaf99790-c276-11ef-89db-0affd5b25ccf'
EXECUTOR='arn:aws:iam::664759038511:role/FaithHomeCfnExecution'
PUBLISHER='arn:aws:iam::664759038511:role/FaithHomeCdkFilePublisher'
SITE='WebsiteDeployCustomResource76CF21F1'
# BucketDeployment singleton: CustomCDKBucketDeployment + 32-hex provider UUID + 8-hex path hash.
# The same UUID prefixes ServiceRole and ServiceRoleDefaultPolicy, which are not 40 hex digits.
# Auto-delete provider: ...CustomResourceProviderHandler + 8-hex path hash, not the provider Role.
BUCKET_HANDLER_ID=re.compile(r'CustomCDKBucketDeployment[0-9A-F]{32}[0-9A-F]{8}')
DELETE_HANDLER_ID=re.compile(r'CustomS3AutoDeleteObjectsCustomResourceProviderHandler[0-9A-F]{8}')
BUCKET_CUSTOM_ID=re.compile(r'WebsiteDeployCustomResource[0-9A-F]{8}')
DELETE_CUSTOM_ID=re.compile(r'WebsiteBucketAutoDeleteObjectsCustomResource[0-9A-F]{8}')
CONFIG=ROOT/'.infrastructure/deployment/activation.json'
def need(v,msg):
 if not v: raise ValueError(msg)
def canonical(x):return json.dumps(x,sort_keys=True,separators=(',',':')).encode()
def sha(x):return hashlib.sha256(x).hexdigest()
def load(p):return json.loads(Path(p).read_text())
def save(p,x):
 Path(p).write_text(json.dumps(x,indent=2)+'\n');Path(p).chmod(0o600)
def config(active=False):
 c=load(CONFIG)
 if active:
  for k in ['enabled','migration_complete','rollback_verified','entry_role_replaced','executor_rebound','asset_immutability_enforced']:need(c[k] is True,'Unapproved prerequisite: '+k)
  need(re.fullmatch('[a-f0-9]{64}',c['steady_state_baseline_sha256'] or ''),'Missing current baseline checksum')
  need(re.fullmatch('[a-f0-9]{64}',c.get('asset_bucket_policy_sha256') or ''),'Missing immutable bucket policy pin')
  need(c.get('helper_identity_mode')=='final-dedicated','Helper final identity migration not accepted')
  need(isinstance(c.get('preserved_cdk_metadata'),dict) and c['preserved_cdk_metadata'].get('Type')=='AWS::CDK::Metadata','Missing reviewed telemetry preservation')
  need(c['runtime_boundaries']==owned_boundary_refs(),'Corrected owned role boundaries not reconciled')
 return c
def owned_boundary_refs():
 refs={'AplosToKlaviyoFunctionServiceRole48E48D0D':{'Ref':'AplosRuntimeBoundary20261107'}}
 for item in load(ROOT/'.infrastructure/deployment/remaining-boundary-ownership.json'):
  refs[item['roleLogicalId']]={'Ref':item['logicalId']}
 return refs
def source_gate():
 need(os.environ.get('GITHUB_REPOSITORY')=='SnapPetal/faith-home-restoration-web' and os.environ.get('GITHUB_REF')=='refs/heads/main','Only the exact repository main ref is allowed')
 commit=os.environ.get('GITHUB_SHA','');need(re.fullmatch('[a-f0-9]{40}',commit),'Invalid source commit')
 local=subprocess.run(['git','rev-parse','HEAD'],cwd=ROOT,check=True,capture_output=True,text=True).stdout.strip()
 remote=subprocess.run(['git','ls-remote','--exit-code','origin','refs/heads/main'],cwd=ROOT,check=True,capture_output=True,text=True).stdout.strip().split()
 need(local==commit and len(remote)==2 and remote==[commit,'refs/heads/main'],'Source is not the current main head')
 return commit
def aws(service,operation,**kwargs):
 outfile=kwargs.pop('_outfile',None)
 quiet=kwargs.pop('_quiet',None)
 args=['aws',service,operation,'--region',REGION,'--output','json','--no-cli-pager']
 for k,v in kwargs.items():
  args+=['--'+k.replace('_','-')]
  if isinstance(v,bool):
   need(v,'Use omission rather than false CLI flags')
  else:args+=[json.dumps(v,separators=(',',':')) if isinstance(v,(list,dict)) else str(v)]
 if outfile is not None:args.append(str(outfile))
 p=subprocess.run(args,check=False,capture_output=True,text=True)
 if p.returncode:
  text=(p.stderr or '')+(p.stdout or '')
  if not (callable(quiet) and quiet(text)):
   if p.stderr:print(p.stderr,file=sys.stderr,end='' if p.stderr.endswith('\n') else '\n')
  raise subprocess.CalledProcessError(p.returncode,args,output=p.stdout,stderr=p.stderr)
 return json.loads(p.stdout) if p.stdout.strip() else {}
def error_text(err):
 output=err.output if isinstance(getattr(err,'output',None),str) else ''
 return (getattr(err,'stderr',None) or '')+output
def missing_change_set(err):
 return 'ChangeSetNotFound' in error_text(err)
def lifecycle_absent(text):
 return 'NoSuchLifecycleConfiguration' in text
def aws_time(value):
 need(isinstance(value,str) and value,'Missing CloudFormation timestamp')
 stamp=value[:-1]+'+00:00' if value.endswith('Z') else value
 try:parsed=datetime.fromisoformat(stamp)
 except ValueError:need(False,'Missing CloudFormation timestamp')
 need(parsed.tzinfo is not None,'CloudFormation timestamp must include a timezone')
 return parsed
def safe_path(base,value):
 p=(base/value).resolve();need(p.is_relative_to(base.resolve()),'Asset path escapes assembly');return p
def validate_template(t,c):
 need('BootstrapVersion' not in t.get('Parameters',{}) and 'CheckBootstrapVersion' not in t.get('Rules',{}),'Obsolete bootstrap declarations restored')
 adopted=load(ROOT/'.infrastructure/deployment/adopted-code-references.json')
 for lid,code in adopted.items():
  current=t['Resources'][lid]['Properties']['Code']
  if current.get('S3Key')==code['S3Key']:need(current==code,'Adopted immutable code reference changed: '+lid)

 for lid,expected in load(ROOT/'.infrastructure/deployment/remaining-owned-resources.json').items():
  need(t['Resources'].get(lid)==expected,'Owned remaining policy changed or removed: '+lid)
 need(c['runtime_boundaries']==owned_boundary_refs(),'Owned runtime attachment map changed')
 inventory=load(ROOT/'.infrastructure/deployment/resource-identities.json')
 need(t['Resources'].get('AplosRuntimeBoundary20261107')==load(ROOT/'.infrastructure/deployment/aplos-owned-resource.json'),'Owned Aplos policy changed or removed')
 need(c['runtime_boundaries'].get('AplosToKlaviyoFunctionServiceRole48E48D0D')=={'Ref':'AplosRuntimeBoundary20261107'},'Aplos attachment is no longer stack-owned')
 mode=c.get('helper_identity_mode');need(mode in ['preserve-accepted','final-dedicated'],'Unknown helper identity mode')
 helper_file='accepted-helper-policy.json' if mode=='preserve-accepted' else 'final-helper-policy.json'
 need(t['Resources']['CustomCDKBucketDeployment8693BB64968944B69AAFB0CC9EB8756CServiceRoleDefaultPolicy88902FDF']['Properties']['PolicyDocument']==load(ROOT/'.infrastructure/deployment'/helper_file),'Helper identity differs from reviewed mode')
 need({k:v['Type'] for k,v in t['Resources'].items()}==inventory,'Resource identities changed')
 for k,v in t['Resources'].items():
  if v['Type']=='AWS::Lambda::Function':need(v['Properties']['Code'].get('S3Bucket')==BUCKET,'Non-dedicated function source')
  if v['Type']=='AWS::IAM::Role':need(v['Properties'].get('PermissionsBoundary')==c['runtime_boundaries'].get(k),'Boundary differs from reviewed state')
 need(t['Resources'][SITE]['Properties']['SourceBucketNames']==[BUCKET],'Non-dedicated site source')
 need(t['Resources']['WebsiteDeployAwsCliLayer5BC16F29']['Properties']['Content']=={'S3Bucket':'cdk-hnb659fds-assets-664759038511-us-east-1','S3Key':'98f62bef9320f8c0a0a7be21d7c746f069131f196f51ffe3008a6bb730b368ec.zip'},'Historical layer changed')
def file_inventory(directory):
 result={}
 for p in sorted(directory.rglob('*')):
  need(not p.is_symlink(),'Asset symlinks require review')
  if p.is_file():result[p.relative_to(directory).as_posix()]={'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size,'executable':p.stat().st_mode & 0o111}
 return result
def compare_archive(data,files):
 # Inspect in memory without extracting paths. Expected sizes bound decompression.
 with zipfile.ZipFile(io.BytesIO(data)) as z:
  entries=[x for x in z.infolist() if not x.is_dir()]
  need(len(entries)==len(files) and {x.filename for x in entries}==set(files),'Archive file set/duplicates differ')
  for x in entries:
   need(not x.filename.startswith('/') and '\\' not in x.filename and '..' not in Path(x.filename).parts,'Unsafe archive path')
   need(not stat.S_ISLNK(x.external_attr>>16),'Archive symlink requires review')
   need(x.file_size==files[x.filename]['bytes'],'Archive file size differs')
   need(((x.external_attr>>16)&0o111)==files[x.filename].get('executable',0),'Archive executable mode differs')
   need(sha(z.read(x))==files[x.filename]['sha256'],'Archive contents differ')
def normalize_function_asset_paths(template):
 """Preserve only diagnostic asset:path after proving its new Code derivation."""
 for lid,expected in load(ROOT/'.infrastructure/deployment/preserved-function-metadata.json').items():
  resource=template['Resources'][lid];metadata=resource.get('Metadata',{});key=resource['Properties']['Code']['S3Key']
  need(isinstance(key,str) and re.fullmatch(r'[a-f0-9]{64}\.zip',key),'Unreviewed synthesized Code key')
  need(metadata.get('aws:asset:path')=='asset.'+key[:-4],'Synthesized asset metadata does not derive from Code')
  other={k:v for k,v in metadata.items() if k!='aws:asset:path'};prior={k:v for k,v in expected.items() if k!='aws:asset:path'}
  need(other==prior,'Unreviewed non-asset-path function metadata')
  metadata['aws:asset:path']=expected['aws:asset:path']

def pack(out):
 c=config(); assembly=ROOT/'.infrastructure/cdk.out'; manifest=load(assembly/'manifest.json')
 stacks=[k for k,v in manifest['artifacts'].items() if v['type']=='aws:cloudformation:stack'];need(stacks==['faith-home-app-stack'],'Unexpected deployable stack')
 t=load(assembly/'faith-home-app-stack.template.json');validate_template(t,c)
 if c.get('preserved_cdk_metadata') is not None:t['Resources']['CDKMetadata']=c['preserved_cdk_metadata']
 normalize_function_asset_paths(t)
 key=c['required_public_recaptcha_key'];need(isinstance(key,str) and bool(key),'Live public reCAPTCHA key not verified')
 pages=list((ROOT/'dist').rglob('*.html'));need(pages,'Website missing')
 for page in pages:
  keys=re.findall(r'<meta\s+name="recaptcha-site-key"\s+content="([^"]+)"',page.read_text())
  need(keys==[key],'Built page public key differs: '+str(page.relative_to(ROOT)))
 out.mkdir(parents=True,exist_ok=True); assets=load(assembly/'faith-home-app-stack.assets.json')
 need(not assets.get('dockerImages'),'Docker assets not permitted')
 used={v['Properties']['Code']['S3Key'] for v in t['Resources'].values() if v['Type']=='AWS::Lambda::Function'}|set(t['Resources'][SITE]['Properties']['SourceObjectKeys'])
 historical=load(ROOT/'.infrastructure/deployment/existing-asset-receipts.json')
 plan={'template':t,'assets':[],'activation_sha256':sha(CONFIG.read_bytes()),'source_commit':os.environ.get('GITHUB_SHA')}
 for asset in assets['files'].values():
  ds=list(asset['destinations'].values());need(len(ds)==1,'Ambiguous asset destination');d=ds[0]
  need(d['bucketName']==BUCKET and d['region']==REGION and d['assumeRoleArn']==PUBLISHER,'Asset destination/role changed')
  k=d['objectKey']
  if k not in used:continue
  need(re.fullmatch(r'[a-f0-9]{64}\.zip',k),'Unexpected asset key')
  need(asset['source']['packaging']=='zip','Unexpected packaging')
  src=safe_path(assembly,asset['source']['path']);files=file_inventory(src)
  receipt=c['reused_assets'].get(k)
  if k in historical:
   need(receipt,'Existing asset must reuse staged verified bytes: '+k)
   need(files==historical[k]['files'],'Existing asset differs from verified extracted files')
   need(receipt['sha256_base64']==historical[k]['sha256_base64'] and receipt['bytes']==historical[k]['bytes'],'Existing archive digest/size changed')
  if receipt:
   need(isinstance(receipt['version_id'],str) and receipt['version_id'] not in ('','null'),'Invalid reused version')
   plan['assets'].append({'key':k,'reuse':True,'version_id':receipt['version_id'],'sha256_base64':receipt['sha256_base64'],'bytes':receipt['bytes'],'files':files});continue
  dest=out/k
  with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
   for name in files:
    f=src/name;info=zipfile.ZipInfo(name,(1980,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=((0o100000 | (f.stat().st_mode & 0o777))<<16);z.writestr(info,f.read_bytes())
  data=dest.read_bytes();plan['assets'].append({'key':k,'reuse':False,'file':str(dest.resolve()),'bytes':len(data),'sha256_base64':base64.b64encode(hashlib.sha256(data).digest()).decode(),'files':files})
 need(len(plan['assets'])==len(used) and {a['key'] for a in plan['assets']}==used,'Missing/duplicate referenced asset')
 save(out/'plan.json',plan)
def head(key,version=None):
 args={'bucket':BUCKET,'key':key,'expected_bucket_owner':ACCOUNT,'checksum_mode':'ENABLED'}
 if version:args['version_id']=version
 return aws('s3api','head-object',**args)
def verify_object(h,a):
 need(h.get('ChecksumType','FULL_OBJECT')=='FULL_OBJECT' and h.get('ChecksumSHA256')==a['sha256_base64'] and h['ContentLength']==a['bytes'] and h['ServerSideEncryption']=='AES256','Stored asset integrity mismatch')
 need(h.get('VersionId') not in ('','null',None),'Versioned object required')
def put(path,key,digest):
 return aws('s3api','put-object',bucket=BUCKET,key=key,body=str(path),expected_bucket_owner=ACCOUNT,server_side_encryption='AES256',checksum_algorithm='SHA256',checksum_sha256=digest,if_none_match='*')
def download(key,version=None):
 with tempfile.TemporaryDirectory() as td:
  path=Path(td)/'object';args={'bucket':BUCKET,'key':key,'expected_bucket_owner':ACCOUNT,'checksum_mode':'ENABLED','_outfile':path}
  if version:args['version_id']=version
  h=aws('s3api','get-object',**args);data=path.read_bytes()
  verify_object(h,{'bytes':len(data),'sha256_base64':base64.b64encode(hashlib.sha256(data).digest()).decode()})
  if version:need(h['VersionId']==version,'Downloaded wrong version')
  return data,h
def existing_asset(a,version=None):
 data,h=download(a['key'],version)
 compare_archive(data,a['files'])
 if a['reuse']:verify_object(h,a)
 return h
def publish(plan_path):
 config(active=True);commit=source_gate();p=load(plan_path)
 need(p['activation_sha256']==sha(CONFIG.read_bytes()) and p['source_commit']==commit,'Source/config changed')
 validate_template(p['template'],config());versions={};receipts={}
 for a in p['assets']:
  if a['reuse']:h=existing_asset(a,a['version_id'])
  else:
   data=Path(a['file']).read_bytes();need(base64.b64encode(hashlib.sha256(data).digest()).decode()==a['sha256_base64'] and len(data)==a['bytes'],'Local payload changed');compare_archive(data,a['files'])
   listed=aws('s3api','list-objects-v2',bucket=BUCKET,prefix=a['key'],max_keys=1,expected_bucket_owner=ACCOUNT)
   if any(o['Key']==a['key'] for o in listed.get('Contents',[])):
    current=head(a['key']);h=existing_asset(a,current['VersionId']) # semantic equality, preserve existing ZIP bytes
   else:
    receipt=put(a['file'],a['key'],a['sha256_base64']);h=head(a['key'],receipt['VersionId']);verify_object(h,a)
  versions[a['key']]=h['VersionId'];receipts[a['key']]={'version_id':h['VersionId'],'sha256_base64':h['ChecksumSHA256'],'bytes':h['ContentLength']}
 for k in p['template']['Resources'][SITE]['Properties']['SourceObjectKeys']:need(head(k)['VersionId']==versions[k],'Website source version changed')
 for v in p['template']['Resources'].values():
  if v['Type']=='AWS::Lambda::Function':v['Properties']['Code']['S3ObjectVersion']=versions[v['Properties']['Code']['S3Key']]
 validate_template(p['template'],config())
 data=canonical(p['template']);key='templates/'+sha(data)+'.json';tmp=Path(plan_path).parent/'published-template.json';tmp.write_bytes(data)
 listed=aws('s3api','list-objects-v2',bucket=BUCKET,prefix=key,max_keys=1,expected_bucket_owner=ACCOUNT)
 expected={'sha256_base64':base64.b64encode(hashlib.sha256(data).digest()).decode(),'bytes':len(data)}
 if any(o['Key']==key for o in listed.get('Contents',[])):h=head(key);verify_object(h,expected)
 else:receipt=put(tmp,key,expected['sha256_base64']);h=head(key,receipt['VersionId']);verify_object(h,expected)
 save(Path(plan_path).parent/'publication.json',{'template_url':f'https://{BUCKET}.s3.{REGION}.amazonaws.com/{key}?versionId={quote(h["VersionId"],safe="")}','template_sha256':sha(data),'parameter_keys':sorted(p['template'].get('Parameters',{})),'asset_receipts':receipts,'activation_sha256':p['activation_sha256'],'source_commit':commit})
def stable_changeset(result):
 return {k:v for k,v in result.items() if k not in ['ExecutionStatus','Status','StatusReason','NextToken']}

def reviewed_baseline(stack,template):
 """Recognize only the pinned root or an exactly executed immutable review.

 Never adopt the live template merely because it exists. The stack change-set
 id must name the durable S3 review, and the deployed template must equal that
 review. CloudFormation deletes a change set after a successful execution, so
 ChangeSetNotFound is normal: the stack's ChangeSetId and LastUpdatedTime then
 stand in for the missing describe. Any other describe error, or a live change
 set that was not executed, still fails closed.
 """
 c=config(active=True);digest=sha(canonical(template))
 if digest==c['steady_state_baseline_sha256']:
  return {'sha256':digest,'website':c['accepted_website_receipts']}
 need(stack['StackStatus']=='UPDATE_COMPLETE','Unreviewed rollback or incomplete update')
 change_id=stack.get('ChangeSetId','')
 match=re.fullmatch(r'arn:aws:cloudformation:us-east-1:'+ACCOUNT+r':changeSet/(faith-isolated-update-[A-Za-z0-9-]{1,100})/[A-Za-z0-9-]+',change_id)
 need(match,'Live stack has no recognized deployment change set');name=match.group(1)
 data,_=download('reviews/'+name+'/index.json');index=json.loads(data)
 need(set(index)=={'name','review_sha256'} and index['name']==name,'Invalid immutable review index')
 data,_=download(review_key(name,index['review_sha256']));saved=json.loads(data)
 need(saved['name']==name and saved['review_sha256']==index['review_sha256'] and sha(canonical(saved['review']))==index['review_sha256'],'Executed review digest mismatch')
 review=saved['review'];context=review['context'];stored=review['change_set']
 need(stored.get('ChangeSetId')==change_id and stored.get('StackId')==STACK,'Executed change-set identity differs')
 try:result=aws('cloudformation','describe-change-set',stack_name=STACK,change_set_name=name,include_property_values=True)
 except subprocess.CalledProcessError as err:
  if not missing_change_set(err):raise
  result=None
 if result is None:
  # The executed change set is gone. Identity, time, and the deployed template remain.
  need(stack.get('RoleARN')==EXECUTOR and stored.get('RoleARN',EXECUTOR)==EXECUTOR and context['executor']==EXECUTOR,'Executed change-set executor differs')
  need(json.loads(stored['Description'])==context and context.get('schema')==1,'Executed review context differs')
  need(aws_time(stack.get('LastUpdatedTime'))>=aws_time(stored.get('CreationTime')),'Stack update predates the stored change set')
  if 'classic_change_set' in review:
   classic=review['classic_change_set']
   need(classic.get('ChangeSetId')==change_id and classic.get('StackId')==STACK,'Executed classic change-set identity differs')
 else:
  need(not result.get('NextToken') and result['Status']=='CREATE_COMPLETE' and result['ExecutionStatus']=='EXECUTE_COMPLETE','Reviewed change set was not fully executed')
  need(result['ChangeSetId']==change_id and result['StackId']==STACK,'Executed change-set identity differs')
  need(stack.get('RoleARN')==EXECUTOR and result.get('RoleARN',EXECUTOR)==EXECUTOR and context['executor']==EXECUTOR,'Executed change-set executor differs')
  need(stable_changeset(result)==stored,'Executed change-set details differ from immutable review')
  if 'classic_change_set' in review:
   classic=describe_change_set(name)
   need(not classic.get('NextToken') and classic['Status']=='CREATE_COMPLETE' and classic['ExecutionStatus']=='EXECUTE_COMPLETE','Reviewed classic change set was not fully executed')
   need(classic['ChangeSetId']==change_id and classic['StackId']==STACK,'Executed classic change-set identity differs')
   need(stable_changeset(classic)==review['classic_change_set'],'Executed classic change-set details differ from immutable review')
  need(json.loads(result['Description'])==context and context.get('schema')==1,'Executed review context differs')
 need(context['config']==sha(CONFIG.read_bytes()),'Executed review used different activation configuration')
 need(review['template']==template and context['template']==digest,'Live template differs from executed review')
 need(sha(canonical(review['asset_receipts']))==context['assets'],'Executed asset receipts differ')
 validate_template(template,c);validate_asset_references(template,review['asset_receipts'])
 need(re.fullmatch('[a-f0-9]{40}',context.get('source','')),'Invalid historical source')
 ancestor=subprocess.run(['git','merge-base','--is-ancestor',context['source'],os.environ['GITHUB_SHA']],cwd=ROOT)
 need(ancestor.returncode==0,'Executed source is not an ancestor of current main')
 website_recheck(review)
 return {'sha256':digest,'website':context['website']}

def baseline():
 c=config(active=True)
 policy=aws('s3api','get-bucket-policy',bucket=BUCKET,expected_bucket_owner=ACCOUNT)['Policy']
 policy=json.loads(policy) if isinstance(policy,str) else policy
 need(sha(canonical(policy))==c['asset_bucket_policy_sha256'],'Immutable bucket policy changed')
 try:
  lifecycle=aws('s3api','get-bucket-lifecycle-configuration',bucket=BUCKET,expected_bucket_owner=ACCOUNT,_quiet=lifecycle_absent)
  need(not lifecycle.get('Rules'),'Existing lifecycle rules could expire immutable assets')
 except subprocess.CalledProcessError as e:
  need(lifecycle_absent(error_text(e)),'Lifecycle absence is not verified')
 s=aws('cloudformation','describe-stacks',stack_name=STACK)['Stacks'][0]
 need(s['StackStatus'] in ['CREATE_COMPLETE','UPDATE_COMPLETE','UPDATE_ROLLBACK_COMPLETE'],'Stack not stable')
 need(s.get('RoleARN')==EXECUTOR,'Executor has not been rebound')
 t=aws('cloudformation','get-template',stack_name=STACK,template_stage='Original')['TemplateBody'];t=json.loads(t) if isinstance(t,str) else t
 accepted=reviewed_baseline(s,t)
 s['_accepted_baseline']=accepted;s['_accepted_template']=t
 return s

def code_site_template_only(template,current):
 """Freeze all infrastructure and top-level fields, not just CFN changes."""
 old=copy.deepcopy(current);new=copy.deepcopy(template)
 need(set(old['Resources'])==set(new['Resources']),'Resource inventory changed')
 for lid,resource in old['Resources'].items():
  if resource['Type']=='AWS::Lambda::Function':
   resource['Properties'].pop('Code');new['Resources'][lid]['Properties'].pop('Code')
 for item in [old,new]:
  item['Resources'][SITE]['Properties'].pop('SourceObjectKeys')
 need(old==new,'Non-Code/site template content changed')
def lambda_code_only_changes(result,template,current):
 """Reject configuration/identity mutations before CloudFormation execution."""
 functions={k for k,v in current['Resources'].items() if v['Type']=='AWS::Lambda::Function'}
 identities=load(ROOT/'.infrastructure/deployment/deployed-function-identities.json');need(set(identities)==functions,'Lambda identity inventory differs')
 changed={}
 for lid in functions:
  old=copy.deepcopy(current['Resources'][lid]);new=copy.deepcopy(template['Resources'][lid]);before=old['Properties'].pop('Code');after=new['Properties'].pop('Code')
  need(old==new,'Non-Code Lambda resource changed: '+lid)
  for code in [before,after]:need(set(code)=={'S3Bucket','S3Key','S3ObjectVersion'} and code['S3Bucket']==BUCKET and isinstance(code['S3Key'],str) and re.fullmatch(r'[a-f0-9]{64}\.zip',code['S3Key']) and isinstance(code['S3ObjectVersion'],str) and code['S3ObjectVersion'] not in ('','null'),'Unreviewed Lambda Code shape: '+lid)
  if before!=after:changed[lid]=(before,after)
 seen=set()
 for change in result.get('Changes',[]):
  r=change['ResourceChange'];lid=r['LogicalResourceId']
  if lid not in functions:continue
  need(lid in changed and lid not in seen,'Missing/duplicate/unchanged Lambda Code modification');seen.add(lid)
  need(r.get('PhysicalResourceId')==identities[lid],'Lambda physical identity differs')
  need(r.get('ResourceType')=='AWS::Lambda::Function' and r.get('Action')=='Modify' and r.get('Replacement')=='False' and r.get('Scope') in (None,['Properties']),'Unsupported Lambda change shape')
  before,after=changed[lid];fields={k for k in before if before[k]!=after[k]};details=collapse_duplicate_details(r.get('Details') or []);seen_fields=set()
  whole=len(details)==1 and not (details[0].get('Target') or {}).get('Path') and (details[0].get('Target') or {}).get('Name')=='Code'
  if whole:
   d=details[0];target=d.get('Target') or {}
   need(d.get('Evaluation') in (None,'Static') and d.get('ChangeSource')=='DirectModification' and not d.get('CausingEntity'),'Non-static/direct Lambda Code change')
   need(target.get('Attribute')=='Properties' and target.get('RequiresRecreation')=='Never' and target.get('AttributeChangeType') in (None,'Modify'),'Unreviewed Lambda Code detail shape')
   if 'BeforeValue' in target or 'AfterValue' in target:need(target.get('BeforeValue')==before and target.get('AfterValue')==after,'Lambda Code values differ')
  else:
   need(len(details)==len(fields),'Incomplete/extra Lambda Code details')
   for d in details:
    target=d.get('Target',{});path=target.get('Path','');key=path.removeprefix('/Properties/Code/')
    need(key in fields and key not in seen_fields and path=='/Properties/Code/'+key,'Unreviewed Lambda Code field');seen_fields.add(key)
    need(d.get('Evaluation')=='Static' and d.get('ChangeSource')=='DirectModification' and not d.get('CausingEntity'),'Non-static/direct Lambda Code change')
    need(target.get('Attribute')=='Properties' and target.get('Name')=='Code' and target.get('RequiresRecreation')=='Never' and target.get('AttributeChangeType')=='Modify','Unreviewed Lambda Code detail shape')
    need(target.get('BeforeValue')==before[key] and target.get('AfterValue')==after[key],'Lambda Code values differ')
  if 'BeforeContext' in r or 'AfterContext' in r:
   contexts=[]
   for label,code in [('BeforeContext',before),('AfterContext',after)]:
    context=json.loads(r.get(label,'{}'));props=context.get('Properties',{});need(props.pop('Code',None)==code,'Resolved Lambda Code differs');contexts.append(context)
   need(contexts[0]==contexts[1],'Resolved non-Code Lambda configuration changed')
 need(seen==set(changed),'Lambda Code change omitted from actual change set')

def conditional_website_change(resource,template,current,context,result):
 """Accept only the proven helper's static direct immutable source-key update."""
 accepted=baseline()['_accepted_baseline'];proof=load(ROOT/'.infrastructure/deployment/website-conditional-proof.json')
 need(sha(canonical(current))==accepted['sha256'],'Conditional website baseline changed')
 need(resource.get('ResourceType')=='Custom::CDKBucketDeployment' and resource.get('Scope')==['Properties'],'Conditional resource type/scope changed')
 need(resource.get('PhysicalResourceId')==proof['physical_id'],'Website physical ID differs from proven helper')
 lambda_code_only_changes(result,template,current)
 helper=proof['helper_logical_id']
 need(current['Resources'].get(helper)==template['Resources'].get(helper)==proof['helper_resource'],'Website helper resource/code/version changed')
 need(all(x['ResourceChange']['LogicalResourceId']!=helper for x in result['Changes']),'Website helper update in same plan')
 # No hidden trust, boundary, IAM or other resource changes may accompany the
 # exceptional Conditional path. Other five ordinary function changes still use
 # the existing nonreplacement gate; their runtime IAM is frozen here too.
 mutable={k for k,v in current['Resources'].items() if v['Type']=='AWS::Lambda::Function'}|{SITE}
 need(set(current['Resources'])==set(template['Resources']),'Conditional resource inventory changed')
 for lid in set(current['Resources'])-mutable:need(current['Resources'][lid]==template['Resources'][lid],'Conditional dependency changed: '+lid)
 old=copy.deepcopy(current['Resources'][SITE]);new=copy.deepcopy(template['Resources'][SITE]);oldp=old['Properties'];newp=new['Properties']
 changed=set()
 for key in ['SourceBucketNames','SourceObjectKeys']:
  before=oldp.pop(key);after=newp.pop(key)
  need(isinstance(before,list) and len(before)==1 and isinstance(after,list) and len(after)==1,'Website source arrays require separate review')
  if key=='SourceBucketNames':need(before==after==[BUCKET],'Website bucket must remain dedicated')
  else:need(all(isinstance(x,str) and re.fullmatch(r'[a-f0-9]{64}\.zip',x) for x in before+after),'Website source key format changed')
  if before!=after:changed.add(key)
 need(old==new and changed=={'SourceObjectKeys'},'Only the dedicated website source key may change')
 details=resource.get('Details',[]);need(len(details)==len(changed),'Incomplete/extra Conditional details')
 seen=set()
 for detail in details:
  target=detail.get('Target',{});name=target.get('Name')
  need(name in changed and name not in seen,'Duplicate/unreviewed Conditional property');seen.add(name)
  need(detail.get('Evaluation')=='Static' and detail.get('ChangeSource')=='DirectModification' and not detail.get('CausingEntity'),'Non-static/direct website change')
  need(target.get('Attribute')=='Properties' and target.get('Path')=='/Properties/'+name+'/0' and target.get('RequiresRecreation')=='Conditionally' and target.get('AttributeChangeType')=='Modify','Unreviewed Conditional detail shape')
  need(target.get('BeforeValue')==current['Resources'][SITE]['Properties'][name][0] and target.get('AfterValue')==template['Resources'][SITE]['Properties'][name][0],'Conditional property values differ')
 for field,expected in [('BeforeContext',current),('AfterContext',template)]:
  resolved=json.loads(resource.get(field,'{}'));props=resolved.get('Properties',{})
  for name in ['SourceBucketNames','SourceObjectKeys']:need(props.pop(name,None)==expected['Resources'][SITE]['Properties'][name],'Resolved source differs')
  need(resolved==proof['non_source_context'],'Resolved ServiceToken/destination/prune/context changed')
 # Current rollback source and proposed source both need immutable real receipts.
 # The baseline/execute path separately verifies the exact bucket policy and absence
 # of lifecycle rules. No target upload or helper invoke occurs in this review.
 for t,receipts in [(current,accepted['website']),(template,context.get('website',{}))]:
  keys=t['Resources'][SITE]['Properties']['SourceObjectKeys'];need(set(receipts)==set(keys),'Website receipt inventory differs')
  for key in keys:
   expected=receipts[key];data,h=download(key,expected['version_id']);verify_object(h,expected)
   need(head(key)['VersionId']==expected['version_id'],'Website immutable current version changed')

def detail_target(detail):
 return detail.get('Target') if isinstance(detail.get('Target'),dict) else {}
def collapse_duplicate_details(details):
 """IncludePropertyValues repeats the same Code detail. Identical repeats are one change."""
 unique=[]
 for detail in details:
  if detail not in unique:unique.append(detail)
 return unique
def detail_name(detail):
 """Property name from Target.Name or /Properties/<Name>. An unnamed ResourceAttribute
 GetAtt of a handler Arn is the ServiceToken re-point CloudFormation emits without Name."""
 target=detail_target(detail);name=target.get('Name')
 if isinstance(name,str) and name:return name
 path=target.get('Path') if isinstance(target.get('Path'),str) else ''
 parts=[p for p in path.split('/') if p]
 if len(parts)>=2 and parts[0]=='Properties':return parts[1]
 entity=detail.get('CausingEntity')
 if detail.get('ChangeSource')=='ResourceAttribute' and isinstance(entity,str) and entity.endswith('.Arn') and target.get('Attribute')=='Properties' and target.get('RequiresRecreation')=='Conditionally':return 'ServiceToken'
 return ''
def helper_handler_kind(logical_id,resource_type):
 if resource_type!='AWS::Lambda::Function':return
 if BUCKET_HANDLER_ID.fullmatch(logical_id or ''):return 'bucket'
 if DELETE_HANDLER_ID.fullmatch(logical_id or ''):return 'delete'
def helper_custom_kind(logical_id,resource_type):
 if resource_type=='Custom::CDKBucketDeployment' and BUCKET_CUSTOM_ID.fullmatch(logical_id or ''):return 'bucket'
 if resource_type=='Custom::S3AutoDeleteObjects' and DELETE_CUSTOM_ID.fullmatch(logical_id or ''):return 'delete'
def helper_code_change(resource):
 """In-place CDK helper Lambda. Code only: runtime, handler and layers stay rejected."""
 need(resource.get('Action')=='Modify' and resource.get('Replacement')=='False' and resource.get('Scope') in (None,['Properties']),'Unreviewed resource/action/replacement: '+resource.get('LogicalResourceId',''))
 details=resource.get('Details') or []
 need(details,'Unreviewed helper Lambda change')
 for detail in details:
  target=detail_target(detail);path=target.get('Path') or ''
  need(target.get('Attribute')=='Properties' and detail_name(detail)=='Code' and target.get('RequiresRecreation')=='Never','Unreviewed helper Lambda change')
  need(detail.get('ChangeSource')=='DirectModification' and not detail.get('CausingEntity') and detail.get('Evaluation') in (None,'Static'),'Unreviewed helper Lambda change')
  need(target.get('AttributeChangeType') in (None,'Modify'),'Unreviewed helper Lambda change')
  if path:need(path.startswith('/Properties/Code/') and path.removeprefix('/Properties/Code/')!='','Unreviewed helper Lambda change')
def helper_service_token_change(resource,handlers):
 """Conditional ServiceToken only. CausingEntity must be the matching in-place handler Arn."""
 kind=helper_custom_kind(resource.get('LogicalResourceId'),resource.get('ResourceType'))
 need(kind and resource.get('Action')=='Modify' and resource.get('Replacement')=='Conditional' and resource.get('Scope') in (None,['Properties']),'Unreviewed resource/action/replacement: '+resource.get('LogicalResourceId',''))
 details=resource.get('Details') or []
 need(details,'Unreviewed helper ServiceToken change')
 causes=set()
 for detail in details:
  target=detail_target(detail);path=target.get('Path')
  need(target.get('Attribute')=='Properties' and detail_name(detail)=='ServiceToken' and target.get('RequiresRecreation')=='Conditionally','Unreviewed helper ServiceToken change')
  need(detail.get('ChangeSource')=='ResourceAttribute' and detail.get('Evaluation') in (None,'Dynamic'),'Unreviewed helper ServiceToken change')
  need(target.get('AttributeChangeType') in (None,'Modify'),'Unreviewed helper ServiceToken change')
  if path:need(path=='/Properties/ServiceToken' or path.startswith('/Properties/ServiceToken/'),'Unreviewed helper ServiceToken change')
  entity=detail.get('CausingEntity')
  need(isinstance(entity,str) and entity.endswith('.Arn'),'Unreviewed helper ServiceToken change')
  lid=entity[:-4]
  need(helper_handler_kind(lid,'AWS::Lambda::Function')==kind and lid in handlers,'Helper ServiceToken is not caused by its updated handler')
  causes.add(lid)
 need(len(causes)==1,'Helper ServiceToken cause is ambiguous')
KNOWN_AFTER_APPLY='{{changeSet:KNOWN_AFTER_APPLY}}'
def describe_change_set(name,values=False):
 args={'stack_name':STACK,'change_set_name':name}
 if values:args['include_property_values']=True
 return aws('cloudformation','describe-change-set',**args)
def change_by_id(result,label):
 found={}
 for change in result.get('Changes',[]):
  lid=change['ResourceChange']['LogicalResourceId']
  need(lid not in found,'Duplicate '+label+' change: '+lid);found[lid]=change
 return found
def known_after_apply(resource,template,current):
 """Property-values-only rows are placeholders. A real AfterValue or a template edit fails."""
 lid=resource['LogicalResourceId']
 need(lid in (current.get('Resources') or {}) and current['Resources'][lid]==template['Resources'][lid],'Property-values-only resource differs from deployed template: '+lid)
 details=resource.get('Details') or []
 need(details,'Property-values-only change has no details: '+lid)
 for detail in details:need(detail_target(detail).get('AfterValue')==KNOWN_AFTER_APPLY,'Property-values-only change is not KNOWN_AFTER_APPLY: '+lid)
def classic_only_service_token(resource):
 """A classic custom resource omitted from the property-values view is accepted only as a ServiceToken re-point."""
 kind=helper_custom_kind(resource.get('LogicalResourceId'),resource.get('ResourceType'))
 if not kind or resource.get('Action')!='Modify' or resource.get('Replacement')!='Conditional':return False
 details=resource.get('Details') or []
 if not details:return False
 for detail in details:
  target=detail_target(detail);entity=detail.get('CausingEntity')
  if target.get('Attribute')!='Properties' or detail_name(detail)!='ServiceToken' or target.get('RequiresRecreation')!='Conditionally' or detail.get('ChangeSource')!='ResourceAttribute':return False
  if not isinstance(entity,str) or not entity.endswith('.Arn') or helper_handler_kind(entity[:-4],'AWS::Lambda::Function')!=kind:return False
 return True
def authoritative_changes(classic,detailed,template,current):
 """Action and Replacement come from the classic view. Property values only annotate resources that view contains."""
 classic_by=change_by_id(classic,'classic');detailed_by=change_by_id(detailed,'property-values')
 merged=[]
 for change in classic.get('Changes',[]):
  classic_resource=change['ResourceChange'];lid=classic_resource['LogicalResourceId']
  if lid in detailed_by:
   item=copy.deepcopy(detailed_by[lid]);resource=item['ResourceChange']
   for field in ('Action','Replacement','ResourceType'):
    if field in classic_resource:resource[field]=classic_resource[field]
   merged.append(item)
  else:
   need(classic_only_service_token(classic_resource),'Classic change missing from property-values view: '+lid)
   merged.append(copy.deepcopy(change))
 for change in detailed.get('Changes',[]):
  lid=change['ResourceChange']['LogicalResourceId']
  if lid not in classic_by:known_after_apply(change['ResourceChange'],template,current)
 return merged
def review_routine_changes(result):
 """Allow application code/site changes and in-place CDK helper updates.
 Returns custom resources whose conditional replacement is only a ServiceToken
 re-point, so the website source proof is not applied to them. The caller keeps
 every change in the reviewed digest."""
 allowed={k for k,v in load(ROOT/'.infrastructure/deployment/resource-identities.json').items() if v=='AWS::Lambda::Function'}|{SITE}
 handlers=set();tokens=[]
 for change in result.get('Changes',[]):
  resource=change['ResourceChange'];lid=resource['LogicalResourceId']
  if helper_handler_kind(lid,resource.get('ResourceType')):
   helper_code_change(resource);handlers.add(lid);continue
  if helper_custom_kind(lid,resource.get('ResourceType')):
   names=[detail_name(detail) for detail in resource.get('Details') or []]
   if names and set(names)=={'ServiceToken'}:
    tokens.append(resource);continue
   # Source-key updates stay on the proved website path. Any other custom-resource change does not.
   if lid==SITE and resource.get('Action')=='Modify' and resource.get('Replacement')=='Conditional':continue
   need(False,'Unreviewed resource/action/replacement: '+lid)
  need(lid in allowed and resource['Action']=='Modify' and (resource.get('Replacement')=='False' or (lid==SITE and resource.get('Replacement')=='Conditional')),'Unreviewed resource/action/replacement: '+lid)
 for resource in tokens:helper_service_token_change(resource,handlers)
 return tokens
def change_set_ready(result):
 need(not result.get('NextToken'),'Paginated change set requires explicit review')
 need(result['StackId']==STACK and result['Status']=='CREATE_COMPLETE' and result['ExecutionStatus']=='AVAILABLE','Change set unavailable')
 if 'RoleARN' in result:need(result['RoleARN']==EXECUTOR,'Wrong change-set executor')
 need(sorted(result.get('Capabilities',[]))==['CAPABILITY_NAMED_IAM'],'Unexpected capabilities')
def changeset(name):
 need(re.fullmatch(r'faith-isolated-update-[A-Za-z0-9-]{1,100}',name),'Invalid change-set namespace')
 classic=describe_change_set(name);values=describe_change_set(name,values=True)
 change_set_ready(classic);change_set_ready(values)
 need(classic.get('ChangeSetId')==values.get('ChangeSetId') and classic.get('Description')==values.get('Description'),'Change-set views differ')
 template=aws('cloudformation','get-template',stack_name=STACK,change_set_name=name,template_stage='Original')['TemplateBody']
 template=json.loads(template) if isinstance(template,str) else template;validate_template(template,config())
 context=json.loads(values['Description'])
 need(context.get('schema')==1 and context['source']==source_gate() and context['config']==sha(CONFIG.read_bytes()),'Change-set source/config provenance differs')
 need(context['template']==sha(canonical(template)),'Change-set template differs from publication')
 need(context['executor']==EXECUTOR,'Wrong declared executor')
 accepted=baseline();current=accepted['_accepted_template']
 # Classic view decides which resources change. Property values only describe those,
 # plus placeholder rows whose AfterValue is known after apply.
 authoritative={'Changes':authoritative_changes(classic,values,template,current)}
 helper_tokens=review_routine_changes(authoritative)
 helper_ids={id(resource) for resource in helper_tokens}
 conditional=[x['ResourceChange'] for x in authoritative['Changes'] if x['ResourceChange'].get('Replacement')=='Conditional' and id(x['ResourceChange']) not in helper_ids]
 need(context.get('baseline')==accepted['_accepted_baseline']['sha256'],'Code/site review baseline changed')
 code_site_template_only(template,current)
 lambda_code_only_changes(authoritative,template,current)
 if conditional:
  need(len(conditional)==1,'Multiple Conditional resources')
  conditional_website_change(conditional[0],template,current,context,authoritative)
 # Both views enter the digest. Status fields stay excluded from each.
 review={'change_set':stable_changeset(values),'classic_change_set':stable_changeset(classic),'template':template,'context':context}
 return review,sha(canonical(review))
def validate_asset_references(template,receipts):
 keys=set(template['Resources'][SITE]['Properties']['SourceObjectKeys'])
 for resource in template['Resources'].values():
  if resource['Type']=='AWS::Lambda::Function':
   code=resource['Properties']['Code'];key=code['S3Key'];keys.add(key)
   need(key in receipts and code.get('S3ObjectVersion')==receipts[key]['version_id'],'Code source version differs from receipt')
 need(set(receipts)==keys,'Asset receipt inventory differs from template')
def website_recheck(review):
 template=review['template'];receipts=review['context']['website']
 keys=template['Resources'][SITE]['Properties']['SourceObjectKeys']
 need(set(receipts)==set(keys),'Website receipt set differs')
 for key in keys:
  h=head(key);expected=receipts[key];verify_object(h,expected)
  need(h['VersionId']==expected['version_id'],'Current website source version changed')
def workflow_output(**values):
 if os.environ.get('GITHUB_OUTPUT'):
  with open(os.environ['GITHUB_OUTPUT'],'a') as output:
   for key,value in values.items():output.write(key+'='+str(value)+'\n')

def prepare(publication,name):
 commit=source_gate();accepted=baseline();p=load(publication)
 need(p['activation_sha256']==sha(CONFIG.read_bytes()) and p['source_commit']==commit,'Publication source/config changed')
 need(re.fullmatch(r'faith-isolated-update-[A-Za-z0-9-]{1,100}',name),'Invalid change-set namespace')
 template=load(Path(publication).parent/'published-template.json');validate_template(template,config())
 need(sha(canonical(template))==p['template_sha256'],'Published template file changed')
 validate_asset_references(template,p['asset_receipts'])
 code_site_template_only(template,accepted['_accepted_template'])
 if template==accepted['_accepted_template']:
  workflow_output(changes='false')
  print('Published template already matches the accepted deployment. No change set or deployment needed.');return
 website={k:p['asset_receipts'][k] for k in template['Resources'][SITE]['Properties']['SourceObjectKeys']}
 context={'schema':1,'source':commit,'config':p['activation_sha256'],'template':p['template_sha256'],'executor':EXECUTOR,'assets':sha(canonical(p['asset_receipts'])),'website':website,'baseline':accepted['_accepted_baseline']['sha256']}
 description=canonical(context).decode();need(len(description.encode())<=1024,'Review context exceeds CFN description limit')
 s=aws('cloudformation','describe-stacks',stack_name=STACK)['Stacks'][0]
 r=aws('cloudformation','create-change-set',stack_name=STACK,change_set_name=name,change_set_type='UPDATE',template_url=p['template_url'],role_arn=EXECUTOR,capabilities=['CAPABILITY_NAMED_IAM'],parameters=[{'ParameterKey':x['ParameterKey'],'UsePreviousValue':True} for x in s.get('Parameters',[]) if x['ParameterKey'] in p['parameter_keys']],client_token=name,description=description)
 need(r['StackId']==STACK,'Unexpected stack')
 for _ in range(120):
  d=aws('cloudformation','describe-change-set',stack_name=STACK,change_set_name=name)
  if d['Status'] not in ['CREATE_PENDING','CREATE_IN_PROGRESS']:break
  time.sleep(5)
 review,digest=changeset(name)
 need(review['change_set']['ChangeSetId']==r['Id'] and review['context']==context,'Created change set does not match publication')
 website_recheck(review)
 review['asset_receipts']=p['asset_receipts']
 # All receipts enter the approved digest; Description also commits their hash.
 digest=sha(canonical(review))
 save(Path(publication).parent/'review.json',{'review':review,'review_sha256':digest,'name':name})
 workflow_output(changes='true',change_set=name,review_sha256=digest)
 print('Prepared '+name+'; review SHA256 '+digest+'. Store durable review before execution.')
def review_key(name,digest):
 need(re.fullmatch(r'faith-isolated-update-[A-Za-z0-9-]{1,100}',name) and re.fullmatch('[a-f0-9]{64}',digest),'Invalid review identifier')
 return 'reviews/'+name+'/'+digest+'.json'
def store_review(path):
 config(active=True);commit=source_gate();receipt=load(path);review=receipt['review'];digest=sha(canonical(review))
 need(digest==receipt['review_sha256'] and review['context']['source']==commit and review['context']['config']==sha(CONFIG.read_bytes()),'Review provenance changed')
 key=review_key(receipt['name'],digest);data=canonical(receipt);tmp=Path(path).with_name('durable-review.json');tmp.write_bytes(data)
 expected={'sha256_base64':base64.b64encode(hashlib.sha256(data).digest()).decode(),'bytes':len(data)}
 listed=aws('s3api','list-objects-v2',bucket=BUCKET,prefix=key,max_keys=1,expected_bucket_owner=ACCOUNT)
 if any(o['Key']==key for o in listed.get('Contents',[])):h=head(key);verify_object(h,expected)
 else:r=put(tmp,key,expected['sha256_base64']);h=head(key,r['VersionId']);verify_object(h,expected)
 # The deploy role deliberately has no ListBucket permission. This immutable
 # exact-name index lets later runs find the reviewed digest using GetObject.
 index_key='reviews/'+receipt['name']+'/index.json'
 index=canonical({'name':receipt['name'],'review_sha256':digest});tmp=Path(path).with_name('review-index.json');tmp.write_bytes(index)
 expected={'sha256_base64':base64.b64encode(hashlib.sha256(index).digest()).decode(),'bytes':len(index)}
 listed=aws('s3api','list-objects-v2',bucket=BUCKET,prefix=index_key,max_keys=1,expected_bucket_owner=ACCOUNT)
 if any(o['Key']==index_key for o in listed.get('Contents',[])):verify_object(head(index_key),expected)
 else:r=put(tmp,index_key,expected['sha256_base64']);verify_object(head(index_key,r['VersionId']),expected)
 print('Durable private review: s3://'+BUCKET+'/'+key+' ; version '+h['VersionId']+' ; review SHA256 '+digest)
def execute(name,expected_digest):
 source_gate();baseline()
 # Require the durable discovery record too, including on manual execution.
 # Otherwise a partially stored review could strand the next automatic run.
 review_key(name,expected_digest)
 data,_=download('reviews/'+name+'/index.json')
 need(json.loads(data)=={'name':name,'review_sha256':expected_digest},'Execution review index differs')
 data,_=download(review_key(name,expected_digest));saved=json.loads(data)
 need(saved['name']==name and saved['review_sha256']==expected_digest and sha(canonical(saved['review']))==expected_digest,'Durable review digest mismatch')
 current,_=changeset(name);current['asset_receipts']=saved['review']['asset_receipts']
 need(sha(canonical(current['asset_receipts']))==current['context']['assets'],'Asset receipts changed')
 validate_asset_references(current['template'],current['asset_receipts'])
 need(sha(canonical(current))==expected_digest,'Actual change set differs from exact approved review')
 for key,receipt in current['asset_receipts'].items():
  h=head(key,receipt['version_id']);verify_object(h,receipt);need(h['VersionId']==receipt['version_id'],'Wrong asset version')
 # Helper reads latest, not version-specific source. Recheck immediately before
 # execution; enforced bucket no-overwrite/no-delete policy covers the race/window.
 website_recheck(current)
 expected=current['template']
 source_gate()
 aws('cloudformation','execute-change-set',stack_name=STACK,change_set_name=name,client_request_token='execute-'+name)
 for _ in range(180):
  s=aws('cloudformation','describe-stacks',stack_name=STACK)['Stacks'][0]
  if s['StackStatus']=='UPDATE_COMPLETE':
   # A successful execution deletes the stack's change sets, so describe can
   # return ChangeSetNotFound. The template comparison below is the real check.
   try:cs=aws('cloudformation','describe-change-set',stack_name=STACK,change_set_name=name)
   except subprocess.CalledProcessError as err:
    if not missing_change_set(err):raise
    cs=None
   if cs is not None and cs.get('ExecutionStatus')!='EXECUTE_COMPLETE':time.sleep(10);continue
   actual=aws('cloudformation','get-template',stack_name=STACK,template_stage='Original')['TemplateBody'];actual=json.loads(actual) if isinstance(actual,str) else actual
   need(actual==expected,'Deployed template differs from approved change set');website_recheck(current)
   print('CloudFormation UPDATE_COMPLETE and template exact. Application health remains to verify. New baseline SHA256 '+sha(canonical(actual)));return
  need(s['StackStatus'] in ['UPDATE_IN_PROGRESS','UPDATE_COMPLETE_CLEANUP_IN_PROGRESS'],'Deployment not successful: '+s['StackStatus'])
  time.sleep(10)
 raise TimeoutError('Deployment still in progress; inspect same operation, do not retry execution')
def verify_ready():
 """Read-only first run: no publishing, change sets, helper invocation or execution."""
 c=config(active=True);source_gate();baseline()
 known=load(ROOT/'.infrastructure/deployment/existing-asset-receipts.json')
 need(set(c['reused_assets'])==set(known),'Initial verified asset inventory incomplete')
 for key,receipt in c['reused_assets'].items():
  need(receipt['sha256_base64']==known[key]['sha256_base64'] and receipt['bytes']==known[key]['bytes'],'Initial verified asset receipt changed')
  existing_asset({'key':key,'reuse':True,'files':known[key]['files'],**receipt},receipt['version_id'])
 # The initial source website helper reads the current key, not a pinned version.
 for key in load(ROOT/'.infrastructure/deployment/initial-website-keys.json'):
  need(head(key)['VersionId']==c['reused_assets'][key]['version_id'],'Initial website current version changed')
 print('Read-only initial chain and immutable asset checks passed. No deployment performed.')

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('mode',choices=['pack','publish','prepare','store-review','execute','check-activation','verify']);p.add_argument('--out',default='deployment-output');p.add_argument('--name');p.add_argument('--review-sha256');a=p.parse_args();out=Path(a.out).resolve()
 if a.mode in ['publish','prepare','store-review','execute']:
  operation='execute' if a.mode=='execute' else 'prepare'
  need(operation in config(active=True).get('allowed_operations',[]),'Routine operation not approved: '+operation)
 if a.mode=='check-activation':config(active=True);source_gate()
 elif a.mode=='verify':verify_ready()
 elif a.mode=='pack':pack(out)
 elif a.mode=='publish':publish(out/'plan.json')
 elif a.mode=='prepare':prepare(out/'publication.json',a.name)
 elif a.mode=='store-review':store_review(out/'review.json')
 else:execute(a.name,a.review_sha256)
