import type { Metadata } from "next";
import { Suspense } from "react";
import EmailConfirmation from "@/components/account/EmailConfirmation";

export const metadata: Metadata = {
  referrer: "no-referrer",
};

export default function VerifyPage() {
  return (
    <Suspense>
      <EmailConfirmation mode="verify" />
    </Suspense>
  );
}
