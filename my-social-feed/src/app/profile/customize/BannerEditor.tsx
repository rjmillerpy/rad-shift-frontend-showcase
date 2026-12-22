"use client";
import React, { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";

type Props = Readonly<{
  bannerUrl: string | null;
  onChange: (url: string | null) => void;
}>;

const ACCEPTED = "image/jpeg,image/png,image/gif,image/webp";

/** Upload a banner (checked and cleaned like a profile picture), or take it down. */
export default function BannerEditor({ bannerUrl, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    setBusy(true);
    setMessage(null);
    try {
      const res = await api.post("/profile/me/upload-banner", form, { headers: { "Content-Type": "multipart/form-data" } });
      onChange(res.data.url);
      setMessage("Banner saved.");
    } catch (error) {
      setMessage(errorDetail(error, "Couldn't upload the banner. Try another image."));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage(null);
    try {
      await api.delete("/profile/me/banner");
      onChange(null);
      setMessage("Banner removed.");
    } catch (error) {
      setMessage(errorDetail(error, "Couldn't remove the banner. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset style={{ border: "1px solid #ccd", borderRadius: 8, padding: 12 }}>
      <legend style={{ fontWeight: 600 }}>Banner</legend>
      <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 8px" }}>
        A wide image across the top of your profile (about 3:1). <span className="keep-case">JPEG</span>, <span className="keep-case">PNG</span>, <span className="keep-case">GIF</span> or <span className="keep-case">WebP</span>. Location and camera details are removed.
      </p>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <label style={{ fontSize: 14 }}>
          {bannerUrl ? "Replace banner: " : "Add a banner: "}
          <input type="file" accept={ACCEPTED} disabled={busy} onChange={(e) => void upload(e.target.files?.[0])} />
        </label>
        {bannerUrl && (
          <button type="button" onClick={() => void remove()} disabled={busy}>Remove banner</button>
        )}
      </div>
      {message && <p role="status" style={{ fontSize: 13, margin: "8px 0 0" }}>{message}</p>}
    </fieldset>
  );
}
