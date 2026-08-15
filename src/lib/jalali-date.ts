import { format, isValid, parse } from "date-fns-jalali";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const TEHRAN_TIME_ZONE = "Asia/Tehran";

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

function getPart(parts: Intl.DateTimeFormatPart[], type: string): number {
  return Number(parts.find((part) => part.type === type)?.value);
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

export function normalizeDateDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const persianIndex = PERSIAN_DIGITS.indexOf(digit);
    if (persianIndex >= 0) return String(persianIndex);

    return String(ARABIC_DIGITS.indexOf(digit));
  });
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
