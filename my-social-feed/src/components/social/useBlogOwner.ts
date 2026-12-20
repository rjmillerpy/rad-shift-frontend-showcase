"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";

type Identity = {
  token: string;
  username: string | null;
};

export default function useBlogOwner(token: string | null) {
  const [identity, setIdentity] = useState<Identity | null>(null);

  useEffect(() => {
    if (!token) {
      setIdentity(null);
      return;
    }

    let current = true;

    api.get("/profile/me").then(
      (response) => {
        if (!current) return;
        const username = response.data.username;
        setIdentity({
          token,
          username: typeof username === "string" && username.length > 0
            ? username
            : null,
        });
      },
      () => {
        if (current) setIdentity({ token, username: null });
      },
    );

    return () => { current = false; };
  }, [token]);

  return {
    loading: Boolean(token) && identity?.token !== token,
    username: token && identity?.token === token ? identity.username : null,
  };
}
