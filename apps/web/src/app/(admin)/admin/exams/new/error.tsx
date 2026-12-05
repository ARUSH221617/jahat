"use client";

import { ExamErrorScreen } from "../components/ExamErrorScreen";

export default function NewExamError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ExamErrorScreen
      title="سازندهٔ آزمون بالا نیامد"
      description="مشکلی در نمایش صفحه پیش آمد. می‌توانید دوباره تلاش کنید یا به بانک آزمون‌ها برگردید."
      digest={error.digest}
      onRetry={reset}
    />
  );
}
