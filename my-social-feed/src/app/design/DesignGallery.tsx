"use client";

import { useLayoutEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Frame,
  IconCap,
  Key,
  MaterialSwitcher,
  Panel,
  Surface,
  ThemeSwitcher,
  Well,
} from "@/components/softtouch";
import { Icon, type IconName } from "@/components/softtouch/Icon";
import { ShellKey } from "@/components/softtouch/ShellKey";
import { useSoftTouch } from "@/lib/softtouch/useSoftTouch";
import { getMaterial, getTheme } from "@/lib/softtouch/materials";

interface SampleItem {
  label: string;
  icon: IconName;
  caption?: string;
  accent?: boolean;
  unread?: boolean;
}

const railItems: readonly SampleItem[] = [
  { label: "Home", icon: "logo" },
  { label: "Modes", icon: "grid" },
  { label: "Messages", icon: "mail" },
  { label: "Group chats", icon: "people" },
  { label: "Notifications, 3 unread", caption: "Notifications", icon: "bell", unread: true },
  { label: "Search", icon: "search" },
  { label: "New post", caption: "Post", icon: "plus", accent: true },
  { label: "Your profile", caption: "Profile", icon: "person" },
  { label: "Settings", icon: "settings" },
];

const tabs: readonly SampleItem[] = [
  { label: "Home", icon: "home" },
  { label: "Modes", icon: "grid" },
  { label: "New post", caption: "Post", icon: "plus", accent: true },
  { label: "Messages", icon: "mail" },
  { label: "Your profile", caption: "Me", icon: "person" },
];

const headerItems: readonly SampleItem[] = [
  { label: "Group chats", icon: "people" },
  { label: "Notifications, 3 unread", icon: "bell", unread: true },
  { label: "Search", icon: "search" },
  { label: "Settings", icon: "settings" },
];

function SampleNavigation({
  items,
  initial,
}: {
  items: readonly SampleItem[];
  initial: string;
}) {
  const [selected, setSelected] = useState(initial);

  return (
    <>
      {items.map((item) => (
        <ShellKey
          {...item}
          key={item.label}
          selected={selected === item.label}
          aria-current={selected === item.label ? "page" : undefined}
          onClick={() => setSelected(item.label)}
        />
      ))}
    </>
  );
}

export default function DesignGallery() {
  const params = useSearchParams();
  const search = params?.toString() ?? "";
  const { material, theme, preview } = useSoftTouch();
  const [saved, setSaved] = useState(false);
  const [row, setRow] = useState("Following");
  const [posts, setPosts] = useState(0);

  useLayoutEffect(() => {
    preview(search);
  }, [preview, search]);

  return (
    <main className="st-gallery" data-testid="design-gallery">
      <Panel className="st-gallery-header">
        <div>
          <h1>Soft Touch</h1>
          <p>
            {getMaterial(material).name} · {getTheme(theme).name}
          </p>
        </div>
        <div className="st-appearance">
          <MaterialSwitcher />
          <ThemeSwitcher />
        </div>
      </Panel>

      <section className="st-gallery-section" aria-labelledby="frames-title">
        <h2 id="frames-title">Frames and panels</h2>
        <div className="st-gallery-grid">
          <Frame className="st-gallery-frame" fasteners>
            <Panel className="st-gallery-panel">
              <h3>Frame</h3>
              <p>A raised panel inside the material housing.</p>
            </Panel>
          </Frame>

          <Panel className="st-gallery-panel widget" fasteners>
            <h3>Panel with fasteners</h3>
            <p>Corner hardware follows the shape and available space.</p>
            <Surface surfaceRole="row" className="st-gallery-row">
              A resting row
            </Surface>
          </Panel>
        </div>
      </section>

      <section className="st-gallery-section" aria-labelledby="keys-title">
        <h2 id="keys-title">Keys</h2>
        <Panel className="st-gallery-panel">
          <div className="st-gallery-keys">
            <Key>Rest</Key>
            <Key className="st-gallery-hover">Hover</Key>
            <Key pressed>Pressed</Key>
            <Key disabled>Disabled</Key>
          </div>

          <div className="st-gallery-keys">
            <Key pressed={saved} onClick={() => setSaved((value) => !value)}>
              <IconCap><Icon name="save" /></IconCap>
              {saved ? "Saved" : "Save"}
            </Key>
            <Key pressed>
              <IconCap><Icon name="check" /></IconCap>
              Selected
            </Key>
            <Key disabled>
              <IconCap><Icon name="settings" /></IconCap>
              Disabled
            </Key>
            <Key aria-label="Search">
              <IconCap><Icon name="search" /></IconCap>
            </Key>
          </div>

          <div className="st-gallery-keys">
            <Surface
              as="button"
              type="button"
              surfaceRole="pill"
              onClick={() => setPosts((value) => value + 1)}
            >
              Post
            </Surface>

            <Surface
              as="button"
              type="button"
              surfaceRole="pill"
              onClick={() => setPosts((value) => value + 1)}
            >
              <IconCap accent><Icon name="plus" /></IconCap>
              New post
            </Surface>

            <Surface as="button" type="button" surfaceRole="flat">
              <IconCap><Icon name="mail" /></IconCap>
              Flat key
            </Surface>

            <Surface
              as="button"
              type="button"
              surfaceRole="flat"
              pressed
              aria-pressed="true"
            >
              <IconCap><Icon name="mail" /></IconCap>
              Pressed flat key
            </Surface>
          </div>

          <p role="status">{posts} sample posts</p>
        </Panel>
      </section>

      <section className="st-gallery-section" aria-labelledby="wells-title">
        <h2 id="wells-title">Wells and rows</h2>
        <div className="st-gallery-grid">
          <Panel className="st-gallery-panel">
            <Well
              label="Search posts and people"
              type="search"
              placeholder="Find a post"
            />
            <Well
              as="textarea"
              label="Write a post"
              rows={3}
              defaultValue="Sunset from the pier tonight."
            />
            <Well as="select" label="Audience" defaultValue="following">
              <option value="everyone">Everyone</option>
              <option value="following">Following</option>
              <option value="friends">Friends</option>
            </Well>
            <Well label="Disabled field" disabled defaultValue="Unavailable" />
          </Panel>

          <Panel className="st-gallery-panel">
            <h3>Feed choices</h3>
            {["Discover", "Following", "Friends"].map((name) => (
              <Surface
                key={name}
                as="button"
                type="button"
                surfaceRole="row"
                className="st-gallery-row"
                pressed={row === name}
                aria-pressed={row === name}
                onClick={() => setRow(name)}
              >
                <IconCap>
                  <Icon name={row === name ? "check" : "right"} />
                </IconCap>
                {name}
              </Surface>
            ))}
            <Surface
              as="button"
              type="button"
              surfaceRole="row"
              className="st-gallery-row"
              disabled
            >
              <IconCap><Icon name="people" /></IconCap>
              Unavailable
            </Surface>
          </Panel>
        </div>
      </section>

      <section className="st-gallery-section" aria-labelledby="shell-title">
        <h2 id="shell-title">Navigation</h2>
        <div className="st-gallery-shell">
          <Frame as="nav" className="rail st-gallery-rail" aria-label="Desktop rail">
            <SampleNavigation items={railItems} initial="Home" />
          </Frame>

          <div className="st-gallery-phone">
            <Panel as="nav" className="bar st-gallery-bar" aria-label="Phone header">
              <SampleNavigation items={headerItems} initial="Search" />
            </Panel>

            <Panel className="st-gallery-panel">
              <h3>Phone controls</h3>
              <p>Choose an item to inspect its pressed state.</p>
              <Well label="Message Pier crew" defaultValue="See you at seven?" />
            </Panel>

            <Panel
              as="nav"
              className="tabbar st-gallery-tabbar"
              aria-label="Phone tab bar"
            >
              <SampleNavigation items={tabs} initial="Your profile" />
            </Panel>

            <Panel className="st-gallery-panel">
              <h3>Settings</h3>
              <div className="st-appearance">
                <MaterialSwitcher />
                <ThemeSwitcher />
              </div>
              <Key className="st-menu-action">
                <IconCap><Icon name="trend" /></IconCap>
                Algorithm Settings
              </Key>
              <Key className="st-menu-action">
                <IconCap><Icon name="sliders" /></IconCap>
                Feed Settings
              </Key>
            </Panel>
          </div>
        </div>
      </section>
    </main>
  );
}
