import { format, isValid, parse } from "date-fns-jalali";

const TEHRAN_TIME_ZONE = "Asia/Tehran";

// Map Persian and Arabic digits to ASCII digits for O(1) direct lookup
const DIGIT_MAP: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

const jalaliInputFormatter = new Intl.DateTimeFormat(
  "en-US-u-ca-persian-nu-latn",
  {
    timeZone: TEHRAN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }
);

const timeInputFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TEHRAN_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const tehranOffsetFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TEHRAN_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/**
 * Fast helper to extract part value from DateTimeFormatPart array without closure allocation or Array.prototype.find overhead
 */
function getPart(parts: Intl.DateTimeFormatPart[], type: string): number {
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].type === type) {
      return Number(parts[i].value);
    }
  }
  return NaN;
}

function getTehranOffset(date: Date): number {
  const parts = tehranOffsetFormatter.formatToParts(date);
  const representedAsUtc = Date.UTC(
    getPart(parts, "year"),
    getPart(parts, "month") - 1,
    getPart(parts, "day"),
    getPart(parts, "hour"),
    getPart(parts, "minute"),
    getPart(parts, "second")
  );

  return representedAsUtc - date.getTime();
}

function fromTehranTime(
  date: Date,
  hours: number,
  minutes: number
): Date {
  const utcGuess = Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    minutes
  );
  const firstGuess = new Date(utcGuess - getTehranOffset(new Date(utcGuess)));

  return new Date(utcGuess - getTehranOffset(firstGuess));
}

/**
 * Normalizes Persian and Arabic digit characters to ASCII standard digits (0-9).
 * Uses a static dictionary mapping for fast O(1) lookup.
 */
export function normalizeDateDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => DIGIT_MAP[digit] || digit);
}

export function toJalaliDateInput(value: string | Date): string {
  const parts = jalaliInputFormatter.formatToParts(new Date(value));
  return `${getPart(parts, "year")}/${String(getPart(parts, "month")).padStart(
    2,
    "0"
  )}/${String(getPart(parts, "day")).padStart(2, "0")}`;
}

export function toTimeInput(value: string | Date): string {
  return timeInputFormatter.format(new Date(value));
}

export function parseJalaliDateTime(
  dateValue: string,
  timeValue: string
): Date | null {
  const normalizedDate = normalizeDateDigits(dateValue.trim());
  const normalizedTime = normalizeDateDigits(timeValue.trim());
  const dateMatch = normalizedDate.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  const timeMatch = normalizedTime.match(/^(\d{1,2}):(\d{2})$/);

  if (!dateMatch || !timeMatch) return null;

  const canonicalDate = `${dateMatch[1]}/${dateMatch[2].padStart(
    2,
    "0"
  )}/${dateMatch[3].padStart(2, "0")}`;
  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);

  try {
    const parsedDate = parse(canonicalDate, "yyyy/MM/dd", new Date());

    if (
      !isValid(parsedDate) ||
      format(parsedDate, "yyyy/MM/dd") !== canonicalDate ||
      hours > 23 ||
      minutes > 59
    ) {
      return null;
    }

    return fromTehranTime(parsedDate, hours, minutes);
  } catch {
    return null;
  }
}

export function formatPersianRelativeDate(dateInput?: Date | string | null): string {
  if (!dateInput) return "";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) return date.toLocaleDateString("fa-IR");

  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) return "همین الان";
  if (diffMinutes < 60) return `${diffMinutes.toLocaleString("fa-IR")} دقیقه پیش`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours.toLocaleString("fa-IR")} ساعت پیش`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "دیروز";
  if (diffDays < 30) return `${diffDays.toLocaleString("fa-IR")} روز پیش`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths.toLocaleString("fa-IR")} ماه پیش`;

  return date.toLocaleDateString("fa-IR");
}
