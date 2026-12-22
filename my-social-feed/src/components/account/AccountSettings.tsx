"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import {
  getAccount,
  listSignIns,
  type Account,
  type SignIn,
} from "@/lib/account";
import SocialButton from "@/components/social/SocialButton";
import { FeedSettings } from "@/components/feedMode/ReadingControls";
import AccountFrame from "./AccountFrame";
import AccountCredentials from "./AccountCredentials";
import AccountTwoStep from "./AccountTwoStep";
import AccountDevices from "./AccountDevices";
import AccountData from "./AccountData";
import Feedback from "./Feedback";
import { accountError } from "./helpers";

const LOGIN_PATH = "/login?redirect=/settings/account";

type Loaded = {
  account: Account;
  devices: SignIn[];
};

export default function AccountSettings() {
  const router = useRouter();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace(LOGIN_PATH);
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const [account, devices] = await Promise.all([
          getAccount(),
          listSignIns(),
        ]);

        if (!cancelled) setData({ account, devices });
      } catch (reason: unknown) {
        if (cancelled) return;

        if (axios.isAxiosError(reason) && reason.response?.status === 401) {
          router.replace(LOGIN_PATH);
          return;
        }

        setError(accountError(reason, "We couldn’t load your account."));
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [attempt, router]);

  function removeDevice(id: number) {
    setData((current) => current && ({
      ...current,
      devices: current.devices.filter((device) => device.id !== id),
    }));
  }

  function removeOtherDevices() {
    setData((current) => current && ({
      ...current,
      devices: current.devices.filter((device) => device.current),
    }));
  }

  return (
    <AccountFrame title="Account" wide>
      {error ? (
        <div className="rs-stack">
          <Feedback error={error} />

          <SocialButton
            icon="refresh"
            onClick={() => {
              setError("");
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </SocialButton>
        </div>
      ) : data ? (
        <>
          <p className="rs-access-identity">
            Signed in as{" "}
            <strong className="keep-case">
              @{data.account.username}
            </strong>
          </p>

          <FeedSettings />

          <AccountCredentials
            account={data.account}
            onPasswordChanged={removeOtherDevices}
          />

          <AccountTwoStep onEnabled={removeOtherDevices} />

          <AccountDevices
            devices={data.devices}
            onRemove={removeDevice}
          />

          <AccountData username={data.account.username} />
        </>
      ) : (
        <p className="rs-access-loading" role="status">
          Loading your account…
        </p>
      )}
    </AccountFrame>
  );
}
