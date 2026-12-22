import * as Phaser from "phaser";
import { CAMERA_LERP } from "../data/constants";

export function motionReduced(
  explicit: string | undefined,
  systemPreference: boolean,
): boolean {
  if (explicit === "true") return true;
  if (explicit === "false") return false;
  return systemPreference;
}

/**
 * The shell already owns the preference and its manual override.
 * Observe the same attribute so both renderers follow it immediately.
 */
export function bindWorldMotion(
  scene: Phaser.Scene,
  onChange: (reduced: boolean) => void,
): void {
  const canvas = scene.game.canvas;
  const host = canvas.closest<HTMLElement>("[data-reduced-motion]");

  const media = typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  let current: boolean | undefined;
  let disposed = false;

  const sync = () => {
    if (disposed) return;

    const reduced = motionReduced(
      host?.dataset.reducedMotion,
      media?.matches ?? false,
    );

    if (reduced === current) return;
    current = reduced;

    const camera = scene.cameras.main;
    const lerp = reduced ? 1 : CAMERA_LERP;

    camera.setLerp(lerp, lerp);

    if (reduced) {
      camera.shakeEffect?.reset();
      camera.panEffect?.reset();
      camera.zoomEffect?.reset();
    }

    onChange(reduced);
  };

  const observer = host && typeof MutationObserver !== "undefined"
    ? new MutationObserver(sync)
    : null;

  if (host && observer) {
    observer.observe(host, {
      attributes: true,
      attributeFilter: ["data-reduced-motion"],
    });
  }

  media?.addEventListener?.("change", sync);

  const cleanup = () => {
    if (disposed) return;
    disposed = true;

    observer?.disconnect();
    media?.removeEventListener?.("change", sync);

    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    scene.events.off(Phaser.Scenes.Events.DESTROY, cleanup);
  };

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
  scene.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

  sync();
}
