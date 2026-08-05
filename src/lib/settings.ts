import { db } from "@/lib/db";

export const SECRET_SETTINGS = [
  "zarinpalMerchantId",
  "baleGatewayPassword",
  "melipayamakApiKey",
  "melipayamakPassword",
  "OPENROUTER_API_KEY",
  "BLOB_STORE_ID",
  "BLOB_READ_WRITE_TOKEN",
  "S3_ENDPOINT",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_BUCKET_NAME",
  "S3_REGION",
  "S3_FORCE_PATH_STYLE",
  "REDIS_URL",
];

/**
 * Get a single setting from the database, falling back to process.env[key] or default.
 */
export async function getSetting(key: string, fallbackEnvKey?: string): Promise<string | undefined> {
  const envKey = fallbackEnvKey || key;
  try {
    const setting = await db.setting.findUnique({
      where: { key },
    });
    if (setting?.value !== undefined && setting?.value !== null && setting?.value !== "") {
      return setting.value;
    }
  } catch (error) {
    console.error(`Failed to fetch setting ${key} from DB:`, error);
  }

  return process.env[envKey];
}

/**
 * Get multiple settings from the database, returning a Record<string, string | undefined>.
 * Falls back to process.env for each key if missing or empty in DB.
 */
export async function getSettings<K extends string>(
  keys: K[]
): Promise<Record<K, string | undefined>> {
  const result = {} as Record<K, string | undefined>;

  try {
    const settings = await db.setting.findMany({
      where: {
        key: { in: keys },
      },
    });

    const map = new Map(settings.map((s) => [s.key, s.value]));

    for (const key of keys) {
      const val = map.get(key);
      if (val !== undefined && val !== null && val !== "") {
        result[key] = val;
      } else {
        result[key] = process.env[key];
      }
    }
  } catch (error) {
    console.error("Failed to fetch settings from DB:", error);
    for (const key of keys) {
      result[key] = process.env[key];
    }
  }

  return result;
}
