import type { Metadata } from "next";
import { Suspense } from "react";
import ResetPassword from "@/components/account/ResetPassword";

export const metadata: Metadata = {
  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  );
}
