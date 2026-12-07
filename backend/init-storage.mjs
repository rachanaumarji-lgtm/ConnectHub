import {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';

const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION || 'us-east-1',
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY,
    secretAccessKey: process.env.S3_SECRET_KEY,
  },
});

const bucket = process.env.S3_BUCKET;

async function initialize() {
  for (let attempt = 1; attempt <= 30; attempt++) {
    try {
      try {
        await client.send(
          new HeadBucketCommand({
            Bucket: bucket,
          }),
        );

        console.log(`Bucket ${bucket} already exists`);
      } catch (error) {
        if (
          error.$metadata?.httpStatusCode !== 404 &&
          error.name !== 'NotFound' &&
          error.name !== 'NoSuchBucket'
        ) {
          throw error;
        }

        await client.send(
          new CreateBucketCommand({
            Bucket: bucket,
          }),
        );

        console.log(`Bucket ${bucket} created`);
      }

      return;
    } catch (error) {
      console.error(
        `Storage initialization attempt ${attempt}:`,
        error.message,
      );

      await new Promise((resolve) =>
        setTimeout(resolve, 3000),
      );
    }
  }

  throw new Error('Storage initialization failed');
}

initialize().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});