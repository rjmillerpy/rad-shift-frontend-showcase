import type { Metadata } from "next";
import { Suspense } from "react";
import ForgotPassword from "@/components/account/ForgotPassword";

export const metadata: Metadata = {
  referrer: "no-referrer",
};

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPassword />
    </Suspense>
  );
}
