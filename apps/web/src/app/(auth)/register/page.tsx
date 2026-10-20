import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { LoginClient } from "../login/LoginClient";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <LoginClient initialFlow="register" />
    </Suspense>
  );
}
