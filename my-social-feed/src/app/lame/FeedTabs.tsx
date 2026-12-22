"use client";

import { Key } from "@/components/softtouch/Key";
import { Icon, type IconName } from "@/components/softtouch/Icon";
import { IconCap } from "@/components/softtouch/IconCap";

const tabsByKey: Record<string, { label: string; icon: IconName }> = {
  algo: { label: "my algo", icon: "sliders" },
  following: { label: "Following", icon: "people" },
  random: { label: "Random", icon: "shuffle" },
  branches: { label: "Branches", icon: "branches" },
};

type Props = {
  tabs: string[];
  activeTab: string;
  onChange: (tab: string) => void;
};

export default function FeedTabs({ tabs, activeTab, onChange }: Props) {
  return (
    <div className="rs-tabs" role="group" aria-label="Feed">
      {tabs.map((tab) => {
        const active = activeTab === tab;
        const info = tabsByKey[tab];
        return (
          <Key
            key={tab}
            className="rs-tab"
            pressed={active}
            onClick={() => onChange(tab)}
          >
            <IconCap accent={active}>
              <Icon name={info?.icon ?? "grid"} />
            </IconCap>
            <span>{info?.label ?? tab}</span>
          </Key>
        );
      })}
    </div>
  );
}
