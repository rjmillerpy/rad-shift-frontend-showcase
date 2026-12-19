"use client";

import { useState } from "react";
import api from "@/lib/api";
import { Panel } from "@/components/softtouch/Panel";
import { Icon } from "@/components/softtouch/Icon";
import SocialButton from "@/components/social/SocialButton";

export default function EmailVerificationBanner() {
  const [resending, setResending] = useState(false);

  async function handleResend() {
    setResending(true);
    try {
      await api.post("/auth/resend-verification");
      alert("Verification email sent! Please check your inbox.");
    } catch (error) {
      console.error("Error resending verification:", error);
      alert("Failed to resend verification email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <Panel className="rs-banner rs-row">
      <Icon name="mail" />
      <span className="rs-grow">Please verify your email to post, like, and interact.</span>
      <SocialButton
        disabled={resending}
        aria-busy={resending}
        onClick={handleResend}
      >
        {resending ? "Sending..." : "Resend verification email"}
      </SocialButton>
    </Panel>
  );
}
