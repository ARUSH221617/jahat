import "dotenv/config";
import { S3Client, ListObjectsV2Command, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";

const targetOrigin = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || "https://jahatedu.ir";

async function main() {
  const endpoint = process.env.S3_ENDPOINT;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const bucketName = process.env.S3_BUCKET_NAME;
  const region = process.env.S3_REGION || "us-east-1";
  const forcePathStyle = process.env.S3_FORCE_PATH_STYLE !== "false";

  if (!accessKeyId || !secretAccessKey || !bucketName) {
    console.error("❌ Missing S3 credentials in environment variables (S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET_NAME)");
    process.exit(1);
  }

  const s3 = new S3Client({
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    region,
    forcePathStyle,
  });

  const specificAssetId = process.argv.find((a) => a.startsWith("--assetId="))?.split("=")[1];

  console.log(`🔍 Scanning S3 bucket "${bucketName}" for .m3u8 playlists...`);
  if (specificAssetId) {
    console.log(`   Filtering for asset: ${specificAssetId}`);
  }
  console.log(`   Target Origin: ${targetOrigin}`);

  let continuationToken: string | undefined;
  let totalChecked = 0;
  let totalFixed = 0;

  do {
    const listRes = await s3.send(
      new ListObjectsV2Command({
        Bucket: bucketName,
        ContinuationToken: continuationToken,
      })
    );

    const objects = listRes.Contents || [];
    for (const obj of objects) {
      if (!obj.Key || !obj.Key.endsWith(".m3u8")) continue;
      if (specificAssetId && !obj.Key.includes(specificAssetId)) continue;

      totalChecked++;

      try {
        const getRes = await s3.send(
          new GetObjectCommand({
            Bucket: bucketName,
            Key: obj.Key,
          })
        );

        if (!getRes.Body) continue;
        const bytes = await getRes.Body.transformToByteArray();
        const content = Buffer.from(bytes).toString("utf-8");

        if (
          content.includes("localhost:3000/api/v1/media/key") ||
          content.includes("127.0.0.1:3000/api/v1/media/key")
        ) {
          console.log(`🛠️  Fixing key URI in ${obj.Key}...`);

          const updatedContent = content.replace(
            /(#EXT-X-KEY:[^\n\r]*?URI=["'])(?:https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?|\/[^/"']*|)(\/api\/v1\/media\/key[^"']*)(["'])/gi,
            `$1${targetOrigin}$2$3`
          );

          await s3.send(
            new PutObjectCommand({
              Bucket: bucketName,
              Key: obj.Key,
              Body: Buffer.from(updatedContent, "utf-8"),
              ContentType: "application/vnd.apple.mpegurl",
              CacheControl: "public, max-age=10, s-maxage=60",
            })
          );

          console.log(`✅ Successfully updated ${obj.Key}`);
          totalFixed++;
        }
      } catch (err) {
        console.warn(`⚠️ Error processing ${obj.Key}:`, err);
      }
    }

    continuationToken = listRes.NextContinuationToken;
  } while (continuationToken);

  console.log(`\n🎉 Done! Checked ${totalChecked} .m3u8 files, fixed ${totalFixed} files.`);
}

main().catch((err) => {
  console.error("❌ Fatal error:", err);
  process.exit(1);
});
