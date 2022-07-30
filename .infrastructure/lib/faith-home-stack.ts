import {Stack, StackProps, RemovalPolicy} from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import {Construct} from 'constructs';
import {CreateCloudfrontSite} from 'cdk-simplewebsite-deploy';

export class FaithHomeStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const mediaBucket = new s3.Bucket(this, 'FaithHomeMediaBucket', {
      publicReadAccess: false,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    new s3deploy.BucketDeployment(this, 'DeployFaithHomeMedia', {
      sources: [s3deploy.Source.asset('../media')],
      destinationBucket: mediaBucket,
      prune: true,
      retainOnDelete: false,
      storageClass: s3deploy.StorageClass.INTELLIGENT_TIERING,
    });

    new CreateCloudfrontSite(this, 'WebsiteFaithHome', {
      websiteFolder: '../build',
      indexDoc: 'index.html',
      hostedZone: 'faithhomerestoration.org',
      subDomain: 'www.faithhomerestoration.org',
    });
  }
}
