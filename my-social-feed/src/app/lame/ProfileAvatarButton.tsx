"use client";

import { DEFAULT_AVATAR } from "@/lib/config";
import { proxyIfNeeded } from "@/lib/utils";
import { Key } from "@/components/softtouch/Key";
import { IconCap } from "@/components/softtouch/IconCap";

type ProfileAvatarButtonProps = {
  profilePic: string | null;
  onClick: () => void;
};

export default function ProfileAvatarButton({ profilePic, onClick }: ProfileAvatarButtonProps) {
  return (
    <Key
      className="rs-profile-button"
      onClick={onClick}
      aria-label="Profile"
      title="Profile"
    >
      <IconCap>
        <img
          className="rs-avatar"
          src={proxyIfNeeded(profilePic || DEFAULT_AVATAR)}
          crossOrigin="anonymous"
          alt="Profile"
          width={38}
          height={38}
        />
      </IconCap>
    </Key>
  );
}
