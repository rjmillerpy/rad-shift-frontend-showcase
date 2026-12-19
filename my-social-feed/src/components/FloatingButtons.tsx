"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import ComposerModal from "@/components/ComposerModal";
import TopIcons from "@/components/notifications/TopIcons";
import { Frame } from "@/components/softtouch/Frame";
import { Panel } from "@/components/softtouch/Panel";
import { Key } from "@/components/softtouch/Key";
import { Surface } from "@/components/softtouch/Surface";
import { IconCap } from "@/components/softtouch/IconCap";
import { Icon } from "@/components/softtouch/Icon";
import { ShellKey } from "@/components/softtouch/ShellKey";
import {
  MaterialSwitcher,
  ThemeSwitcher,
} from "@/components/softtouch/Switchers";
import { useOptionalSoftTouch } from "@/lib/softtouch/useSoftTouch";
import { FEED_MODE_LIST } from "@/lib/feedModes";
import api from "@/lib/api";
import { DEFAULT_AVATAR } from "@/lib/config";
import { proxyIfNeeded } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useInsideAmble } from "@/hooks/useInsideAmble";
import { useRegisterPageShell } from "@/components/softtouch/shellPresence";

type FloatingButtonsProps = {
  hideComposer?: boolean;
  hideProfilePic?: boolean;
  feedSettingsPath?: string;
  /** Keep only the original profile and notification controls. */
  topOnly?: boolean;
  /** The page's own composer (the classic feed's handles quotes and adds the new post in place). */
  onCompose?: () => void;
  /** Rendered by the root layout's AppShell, not by a page. */
  appWide?: boolean;
};

type Menu = "settings" | "modes";

const avatarClip =
  "polygon(50% 0%, 90% 20%, 100% 60%, 75% 100%, 25% 100%, 0% 60%, 10% 20%)";

function AppearanceControls() {
  const preferences = useOptionalSoftTouch();

  if (!preferences) return null;

  return (
    <div className="st-appearance">
      <MaterialSwitcher />
      <ThemeSwitcher />
    </div>
  );
}

export default function FloatingButtons({
  hideComposer = false,
  hideProfilePic = false,
  feedSettingsPath,
  topOnly = false,
  onCompose,
  appWide = false,
}: FloatingButtonsProps) {
  const router = useRouter();
  const pathname = usePathname?.() ?? "/";
  const { token } = useAuth();
  const insideAmble = useInsideAmble();
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  const closeComposer = useCallback(() => setComposerOpen(false), []);
  const shell = useRef<HTMLDivElement>(null);
  const flyout = useRef<HTMLDivElement>(null);
  const settingsTrigger = useRef<HTMLButtonElement>(null);
  const modesTrigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useRegisterPageShell(!appWide);

  useEffect(() => {
    if (!token || hideProfilePic || insideAmble) return;
    let active = true;

    void (async () => {
      try {
        const response = await api.get("/profile/me");
        if (active) {
          setProfilePic(response?.data?.profile_picture_url ?? null);
        }
      } catch (error) {
        if (active) console.error("Failed to fetch profile:", error);
      }
    })();

    return () => {
      active = false;
    };
  }, [token, hideProfilePic, insideAmble]);

  useEffect(() => {
    if (!menu) return;

    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !shell.current?.contains(event.target)
      ) {
        setMenu(null);
      }
    }

    document.addEventListener("pointerdown", outside);
    flyout.current?.querySelector<HTMLElement>(
      "button:not([disabled]),a[href]",
    )?.focus({ preventScroll: true });

    return () => document.removeEventListener("pointerdown", outside);
  }, [menu]);

  function closeMenu(restore = false) {
    const trigger = menu === "modes" ? modesTrigger : settingsTrigger;
    setMenu(null);
    if (restore) trigger.current?.focus({ preventScroll: true });
  }

  function navigate(path: string) {
    closeMenu();
    router.push(path);
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && menu && !event.defaultPrevented) {
      event.preventDefault();
      closeMenu(true);
    }
  }

  if (insideAmble || (topOnly && hideProfilePic)) return null;

  const showNetwork = Boolean(token && !hideProfilePic);
  const profileCurrent = pathname === "/profile";
  const settingsCurrent = pathname === "/settings" ||
    pathname.startsWith("/settings/");
  const searchCurrent = pathname === "/search" ||
    pathname.startsWith("/search/");
  const homeCurrent = pathname === "/" || pathname === "/lame";
  const modeCurrent = FEED_MODE_LIST.some(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`),
  );

  return (
    <>
      <div
        ref={shell}
        className="st-shell"
        data-top-only={topOnly ? "true" : undefined}
        data-network={showNetwork ? "true" : undefined}
        data-profile={!hideProfilePic ? "true" : undefined}
        data-compose={token && !hideComposer && !topOnly ? "true" : undefined}
        data-auth={token ? "true" : undefined}
        onKeyDown={keyboard}
      >
        <nav className="st-shell-nav" aria-label="Main navigation">
          <Frame className="rail st-rail-base" aria-hidden="true" />
          <Panel className="bar st-bar-base" aria-hidden="true" />
          {!topOnly && (
            <Panel className="tabbar st-tab-base" aria-hidden="true" />
          )}

          {!topOnly && (
            <>
              <ShellKey
                icon="logo"
                label="Home"
                data-shell-item="home"
                selected={homeCurrent}
                aria-current={homeCurrent ? "page" : undefined}
                onClick={() => navigate("/lame")}
              />

              <ShellKey
                ref={modesTrigger}
                icon="grid"
                label="Modes"
                data-shell-item="modes"
                selected={menu === "modes" || modeCurrent}
                aria-current={modeCurrent ? "page" : undefined}
                aria-expanded={menu === "modes"}
                aria-controls={menu === "modes" ? menuId : undefined}
                onClick={() =>
                  setMenu((current) => current === "modes" ? null : "modes")
                }
              />
            </>
          )}

          {showNetwork && <TopIcons />}

          {!topOnly && (
            <ShellKey
              icon="search"
              label="Search"
              data-shell-item="search"
              selected={searchCurrent}
              aria-current={searchCurrent ? "page" : undefined}
              onClick={() => navigate("/search")}
            />
          )}

          {!topOnly && token && !hideComposer && (
            <ShellKey
              icon="plus"
              label="New post"
              caption="Post"
              accent
              data-shell-item="compose"
              onClick={() => {
                closeMenu();
                if (onCompose) onCompose();
                else setComposerOpen(true);
              }}
            />
          )}

          {!hideProfilePic && (
            token ? (
              <ShellKey
                icon="person"
                label="Your profile"
                data-shell-item="profile"
                selected={profileCurrent}
                aria-current={profileCurrent ? "page" : undefined}
                caption={
                  <>
                    <span className="st-desktop-caption">Profile</span>
                    <span className="st-phone-caption">Profile</span>
                  </>
                }
                artwork={
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={proxyIfNeeded(profilePic || DEFAULT_AVATAR)}
                    crossOrigin="anonymous"
                    alt="Your profile"
                    width={28}
                    height={28}
                    style={{
                      width: "28px",
                      height: "28px",
                      objectFit: "cover",
                      clipPath: avatarClip,
                      WebkitClipPath: avatarClip,
                      pointerEvents: "auto",
                    }}
                  />
                }
                onClick={() => navigate("/profile")}
              />
            ) : (
              <Surface
                as={Link}
                href="/login"
                surfaceRole="key"
                data-shell-item="profile"
                className="st-shell-key navkey"
                aria-label="Log in"
                pressed={pathname === "/login"}
                aria-current={pathname === "/login" ? "page" : undefined}
              >
                <IconCap><Icon name="person" /></IconCap>
                <span className="st-shell-caption">Log in</span>
              </Surface>
            )
          )}

          {!topOnly && token && (
            <ShellKey
              ref={settingsTrigger}
              icon="settings"
              label="Settings"
              data-shell-item="settings"
              data-testid="settings-gear-btn"
              selected={menu === "settings" || settingsCurrent}
              aria-current={settingsCurrent ? "page" : undefined}
              aria-expanded={menu === "settings"}
              aria-controls={menu === "settings" ? menuId : undefined}
              onClick={() =>
                setMenu((current) => current === "settings" ? null : "settings")
              }
            />
          )}
        </nav>

        {menu && !topOnly && (
          <div
            ref={flyout}
            className="st-shell-flyout"
            id={menuId}
            data-menu={menu}
          >
            <Panel
              className="st-menu-panel"
              role="group"
              aria-label={menu === "settings" ? "Settings" : "Feed modes"}
            >
              <div className="st-menu-scroll">
                <div className="st-menu-heading">
                  <h2>{menu === "settings" ? "Settings" : "Feed modes"}</h2>
                  <Key
                    aria-label={menu === "settings" ? "Close settings" : "Close modes"}
                    onClick={() => closeMenu(true)}
                  >
                    <IconCap><Icon name="close" /></IconCap>
                  </Key>
                </div>

                {menu === "settings" && token ? (
                  <>
                    <AppearanceControls />

                    <Key
                      title="Algorithm Settings"
                      aria-label="Algorithm Settings"
                      data-testid="settings-algo-btn"
                      className="st-menu-action"
                      onClick={() => navigate("/settings/algo")}
                    >
                      <IconCap><Icon name="trend" /></IconCap>
                      Algorithm Settings
                    </Key>

                    {feedSettingsPath && (
                      <Key
                        title="Feed Settings"
                        aria-label="Feed Settings"
                        data-testid="settings-feed-btn"
                        className="st-menu-action"
                        onClick={() => navigate(feedSettingsPath)}
                      >
                        <IconCap><Icon name="sliders" /></IconCap>
                        Feed Settings
                      </Key>
                    )}
                  </>
                ) : menu === "modes" ? (
                  <div className="st-mode-options">
                    {[
                      { key: "lame", name: "Classic Feed", path: "/lame" },
                      ...FEED_MODE_LIST,
                    ].map(({ key, name, path }) => (
                      <Surface
                        key={key}
                        as="button"
                        type="button"
                        surfaceRole="row"
                        pressed={pathname === path}
                        aria-current={pathname === path ? "page" : undefined}
                        onClick={() =>
                          navigate(
                            token
                              ? path
                              : `/login?redirect=${encodeURIComponent(path)}`,
                          )
                        }
                      >
                        <IconCap>
                          <Icon name={pathname === path ? "check" : "right"} />
                        </IconCap>
                        {name}
                      </Surface>
                    ))}
                  </div>
                ) : null}
              </div>
            </Panel>
          </div>
        )}
      </div>

      {composerOpen && token && !topOnly && !hideComposer && (
        <ComposerModal
          token={token}
          quotePreview={null}
          quotePostId={null}
          onClearQuote={() => {}}
          onPostCreated={() => {
            setComposerOpen(false);
            window.location.reload();
          }}
          onClose={closeComposer}
        />
      )}
    </>
  );
}
