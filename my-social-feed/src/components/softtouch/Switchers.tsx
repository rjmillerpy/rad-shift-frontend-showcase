"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  FAMILIES,
  MATERIALS,
  THEMES,
  getMaterial,
  getTheme,
  type MaterialFamily,
  type MaterialId,
  type Theme,
  type ThemeId,
} from "@/lib/softtouch/materials";
import { useSoftTouch } from "@/lib/softtouch/useSoftTouch";
import { Surface } from "./Surface";
import { IconCap } from "./IconCap";
import { Icon } from "./Icon";
import { useSampleSheet } from "@/lib/softtouch/sampleSheet";

interface Choice<Id extends string> {
  id: Id;
  name: string;
}

interface SwitcherProps<Id extends string> {
  setting: "material" | "theme";
  label: string;
  selected: Choice<Id>;
  onSelect: (value: Id) => void;
  swatch: (id: Id) => ReactNode;
  groups: readonly {
    name?: string;
    options: readonly Choice<Id>[];
  }[];
}

function Mark({ check = false }: { check?: boolean }) {
  return (
    <IconCap>
      <svg className="i" aria-hidden="true" viewBox="0 0 24 24">
        <path d={check ? "m4 12 5 5L20 6" : "m6 9 6 6 6-6"} />
      </svg>
    </IconCap>
  );
}

function MaterialSample({ id }: { id: MaterialId }) {
  return (
    <Surface
      as="span"
      surfaceRole="key"
      className="preview-swatch finish"
      data-sample={id}
      data-material={id}
      aria-hidden="true"
    />
  );
}

function PaletteSample({ theme }: { theme: Theme }) {
  const style = {
    "--swatch-ground": theme.ground,
    "--swatch-accent": theme.accent,
  } as CSSProperties;

  return (
    <span
      className="preview-swatch palette"
      aria-hidden="true"
      style={style}
    />
  );
}

function Switcher<Id extends string>({
  setting,
  label,
  selected,
  onSelect,
  swatch,
  groups,
}: SwitcherProps<Id>) {
  const id = useId();
  const group = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  function close(restore = false) {
    setOpen(false);
    if (restore) trigger.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (!open) return;

    const active = menu.current?.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    );

    active?.focus({ preventScroll: true });
    active?.scrollIntoView?.({ block: "nearest" });
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !group.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close(true);
      return;
    }

    if (event.target === trigger.current) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }

    const buttons = Array.from(
      menu.current?.querySelectorAll<HTMLButtonElement>("button[data-value]") ?? [],
    );

    const index = buttons.findIndex((button) => button === event.target);
    if (index < 0) return;

    let next: number;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        next = (index + 1) % buttons.length;
        break;
      case "ArrowUp":
      case "ArrowLeft":
        next = (index - 1 + buttons.length) % buttons.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = buttons.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    buttons[next].focus({ preventScroll: true });
    buttons[next].scrollIntoView?.({ block: "nearest" });
  }

  return (
    <div
      ref={group}
      className="preview-group"
      data-setting={setting}
      onKeyDown={navigate}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(event.relatedTarget)
        ) close();
      }}
    >
      <Surface
        as="button"
        type="button"
        ref={trigger}
        surfaceRole="key"
        className="preview-trigger"
        pressed={open}
        aria-label={`${label}, ${selected.name}`}
        aria-expanded={open}
        aria-controls={`${id}-options`}
        onClick={() => {
          if (open) close(true);
          else setOpen(true);
        }}
      >
        {swatch(selected.id)}
        <span className="preview-copy">
          <small>{label}</small>
          <strong>{selected.name}</strong>
        </span>
        <Mark />
      </Surface>

      <Surface
        ref={menu}
        id={`${id}-options`}
        surfaceRole="panel"
        className="preview-menu"
        role="group"
        aria-label={label}
        hidden={!open}
      >
        <div className="menu-scroll">
          {groups.map(({ name, options }, index) => (
            <section
              key={name ?? setting}
              role={name ? "group" : undefined}
              aria-labelledby={name ? `${id}-group-${index}` : undefined}
            >
              {name && <h3 id={`${id}-group-${index}`}>{name}</h3>}
              {options.map((option) => {
                const active = option.id === selected.id;

                return (
                  <Surface
                    key={option.id}
                    as="button"
                    type="button"
                    surfaceRole="row"
                    data-value={option.id}
                    aria-pressed={active}
                    pressed={active}
                    onClick={() => {
                      onSelect(option.id);
                      setAnnouncement(`${option.name} selected.`);
                      close(true);
                    }}
                  >
                    {swatch(option.id)}
                    <span>{option.name}</span>
                    <Mark check />
                  </Surface>
                );
              })}
            </section>
          ))}
        </div>
      </Surface>

      <span className="sr" role="status">
        {announcement}
      </span>
    </div>
  );
}

const materialGroups = (
  Object.keys(FAMILIES) as MaterialFamily[]
).map((family) => ({
  name: FAMILIES[family],
  options: MATERIALS.filter((material) => material.family === family),
}));

export function MaterialSwitcher() {
  const { material, setMaterial } = useSoftTouch();
  useSampleSheet();

  return (
    <Switcher<MaterialId>
      setting="material"
      label="Material"
      selected={getMaterial(material)}
      onSelect={setMaterial}
      groups={materialGroups}
      swatch={(id) => <MaterialSample id={id} />}
    />
  );
}

export function ThemeSwitcher() {
  const { theme, setTheme } = useSoftTouch();

  return (
    <>
      <Switcher<ThemeId>
        setting="theme"
        label="Colour theme"
        selected={getTheme(theme)}
        onSelect={setTheme}
        groups={[{ options: THEMES }]}
        swatch={(id) => <PaletteSample theme={getTheme(id)} />}
      />
      <Surface
        as="a"
        href="/settings/account"
        surfaceRole="key"
        className="st-account-link"
      >
        <IconCap><Icon name="person" /></IconCap>
        <span>Account</span>
      </Surface>
    </>
  );
}
