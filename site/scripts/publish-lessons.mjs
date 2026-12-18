// Uploads lesson videos, posters, and captions to the private R2 bucket, then switches
// the lessons on in the catalog. Safe to re-run: files that are already uploaded are skipped.
//
//   node --env-file=.env.local scripts/publish-lessons.mjs --src /path/to/course/output --dry-run
//   node --env-file=.env.local scripts/publish-lessons.mjs --src /path/to/course/output
//   node --env-file=.env.local scripts/publish-lessons.mjs --src ... --only L001,L002
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? undefined : args[index + 1];
};

const src = option("src");
const dryRun = flag("dry-run");
const only = option("only")?.split(",").map((s) => s.trim().toUpperCase());
if (!src) {
  console.error("Missing --src (the folder that holds L001-final, L002-final, ...).");
  process.exit(1);
}

const catalogPath = resolve(fileURLToPath(import.meta.url), "../../src/data/courseCatalog.json");
const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
const lessons = catalog.levels.flatMap((level) => level.lessons).filter((l) => !only || only.includes(l.id));

function findFiles(id) {
  const dir = join(resolve(src), `${id}-final`);
  if (!existsSync(dir)) return { error: `missing folder ${dir}` };
  const names = readdirSync(dir);
  const video = names.find((n) => n.startsWith(`${id}-`) && n.endsWith(".mp4") && !n.endsWith(".web.mp4") && !/voice-test|-test\.mp4$/i.test(n));
  const poster = names.includes("poster.jpg") ? "poster.jpg" : null;
  const captions = names.includes(`${id}.vtt`) ? `${id}.vtt` : null;
  const missing = [!video && "video .mp4", !poster && "poster.jpg", !captions && `${id}.vtt`].filter(Boolean);
  if (missing.length) return { error: `missing ${missing.join(", ")} in ${dir}` };
  return {
    files: [
      { key: `lessons/${id}/video.mp4`, path: join(dir, video), type: "video/mp4" },
      { key: `lessons/${id}/poster.jpg`, path: join(dir, poster), type: "image/jpeg" },
      { key: `lessons/${id}/captions.vtt`, path: join(dir, captions), type: "text/vtt; charset=utf-8" },
    ],
  };
}

let s3 = null;
let bucket = null;
if (!dryRun) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
    console.error("Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET (or use --dry-run).");
    process.exit(1);
  }
  bucket = R2_BUCKET;
  s3 = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

async function alreadyThere(key, size) {
  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return head.ContentLength === size;
  } catch (err) {
    if (err?.$metadata?.httpStatusCode === 404 || err?.name === "NotFound") return false;
    throw err;
  }
}

const stats = { uploaded: 0, skipped: 0, bytes: 0, failed: [] };
const published = new Set();

async function publish(lesson) {
  const found = findFiles(lesson.id);
  if (found.error) {
    stats.failed.push(`${lesson.id}: ${found.error}`);
    return;
  }
  for (const file of found.files) {
    const size = statSync(file.path).size;
    stats.bytes += size;
    if (dryRun) continue;
    if (await alreadyThere(file.key, size)) {
      stats.skipped += 1;
      continue;
    }
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: file.key,
        Body: readFileSync(file.path),
        ContentType: file.type,
        ContentLength: size,
      }),
    );
    stats.uploaded += 1;
  }
  published.add(lesson.id);
  console.log(`${dryRun ? "found   " : "ready   "}${lesson.id}`);
}

const queue = [...lessons];
async function worker() {
  while (queue.length) {
    const lesson = queue.shift();
    try {
      await publish(lesson);
    } catch (err) {
      stats.failed.push(`${lesson.id}: ${err instanceof Error ? err.message : err}`);
    }
  }
}
await Promise.all(Array.from({ length: dryRun ? 1 : 4 }, worker));

if (!dryRun && !flag("no-catalog")) {
  for (const lesson of catalog.levels.flatMap((level) => level.lessons)) {
    if (!published.has(lesson.id)) continue;
    lesson.hasVideo = true;
    lesson.videoSrc = `lessons/${lesson.id}/video.mp4`;
    lesson.posterSrc = `lessons/${lesson.id}/poster.jpg`;
    lesson.captionsSrc = `lessons/${lesson.id}/captions.vtt`;
  }
  writeFileSync(catalogPath, JSON.stringify(catalog));
  console.log(`catalog updated: ${published.size} lesson(s) switched on`);
}

const mb = (stats.bytes / 1048576).toFixed(0);
console.log(
  dryRun
    ? `\ndry run: ${published.size}/${lessons.length} lessons complete, ${mb} MB would be uploaded`
    : `\nuploaded ${stats.uploaded} files, skipped ${stats.skipped} already there, ${mb} MB checked`,
);
if (stats.failed.length) {
  console.error(`\n${stats.failed.length} problem(s):\n  ${stats.failed.join("\n  ")}`);
  process.exit(1);
}
