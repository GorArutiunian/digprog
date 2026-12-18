import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Cloudflare R2 speaks the S3 protocol. The bucket stays private; links are signed and expire.
export function r2Config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET must be set.");
  }
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

function client(config) {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

/** Signed GET link that stops working after `expiresIn` seconds. */
export async function presignGet(key, expiresIn = 7200) {
  const config = r2Config();
  return getSignedUrl(client(config), new GetObjectCommand({ Bucket: config.bucket, Key: key }), {
    expiresIn,
  });
}

/** Reads a small text object (captions). Returns null when it does not exist. */
export async function readText(key) {
  const config = r2Config();
  try {
    const out = await client(config).send(new GetObjectCommand({ Bucket: config.bucket, Key: key }));
    return await out.Body.transformToString("utf-8");
  } catch (err) {
    if (err && (err.name === "NoSuchKey" || err.$metadata?.httpStatusCode === 404)) return null;
    throw err;
  }
}
