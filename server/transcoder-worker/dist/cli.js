process.env.TRANSCODER_MODE = "cli";
import "dotenv/config";
import { executeTranscodePipeline } from "./index.js";
async function main() {
    const args = process.argv.slice(2);
    let assetId = process.env.ASSET_ID;
    let rawS3Key = process.env.RAW_S3_KEY;
    for (const arg of args) {
        if (arg.startsWith("--assetId=")) {
            assetId = arg.replace("--assetId=", "");
        }
        else if (arg.startsWith("--rawS3Key=")) {
            rawS3Key = arg.replace("--rawS3Key=", "");
        }
    }
    if (!assetId && args[0] && !args[0].startsWith("--")) {
        assetId = args[0];
    }
    if (!rawS3Key && args[1] && !args[1].startsWith("--")) {
        rawS3Key = args[1];
    }
    if (!assetId || !rawS3Key) {
        console.error("❌ Missing required parameters: assetId and rawS3Key.");
        console.error("Usage: pnpm exec tsx src/cli.ts --assetId=<id> --rawS3Key=<s3_key>");
        process.exit(1);
    }
    console.log(`🎬 [GitHub Actions Transcoder] Starting pipeline for:`);
    console.log(`   - Asset ID: ${assetId}`);
    console.log(`   - Raw S3 Key: ${rawS3Key}`);
    await executeTranscodePipeline({ assetId, rawS3Key });
    console.log(`✅ [GitHub Actions Transcoder] Finished transcoding asset ${assetId}`);
    process.exit(0);
}
main().catch((err) => {
    console.error("❌ [GitHub Actions Transcoder] Pipeline failed:", err);
    process.exit(1);
});
