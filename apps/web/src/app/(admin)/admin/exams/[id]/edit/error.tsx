"use client";

import { ExamErrorScreen } from "../../components/ExamErrorScreen";

export default function EditExamError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ExamErrorScreen
      title="ویرایشگر آزمون بالا نیامد"
      description="مشکلی در نمایش آزمون پیش آمد. می‌توانید دوباره تلاش کنید یا به بانک آزمون‌ها برگردید."
      digest={error.digest}
      onRetry={reset}
    />
  );
}
