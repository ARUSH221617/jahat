"use client";
export default function Problem({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert">
      <h2>ارتباط با سامانه برقرار نشد</h2>
      <p>
        اتصال اینترنت را بررسی کن. {error.digest && "کد پیگیری " + error.digest}
      </p>
      <button onClick={reset}>تلاش دوباره</button>
    </section>
  );
}
