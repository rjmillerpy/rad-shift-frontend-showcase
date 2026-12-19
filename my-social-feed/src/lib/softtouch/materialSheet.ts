import type { MaterialId } from "./materials";

export const MATERIAL_LINK_ID = "softtouch-material";

export function materialHref(material: MaterialId): string {
  return `/softtouch/materials/${material}.css`;
}

interface PendingSheet {
  link: HTMLLinkElement;
  cancel: () => void;
}

let pending: PendingSheet | undefined;

/**
 * All material rules are scoped to data-material. A candidate sheet can
 * load alongside the active sheet without changing the rendered material.
 */
export function swapMaterialSheet(
  material: MaterialId,
  onCommit?: () => void,
  onError?: () => void,
): () => void {
  pending?.cancel();

  const root = document.documentElement;
  const current = document.getElementById(MATERIAL_LINK_ID);
  const href = materialHref(material);

  if (
    current instanceof HTMLLinkElement &&
    current.getAttribute("href") === href
  ) {
    root.dataset.material = material;
    onCommit?.();
    return () => {};
  }

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.softtouchPending = material;

  let settled = false;

  function detach() {
    link.removeEventListener("load", loaded);
    link.removeEventListener("error", failed);

    if (pending?.link === link) pending = undefined;
  }

  function cancel() {
    if (settled) return;
    settled = true;
    detach();
    link.remove();
  }

  function loaded() {
    if (settled || pending?.link !== link) return;
    settled = true;
    detach();

    const old = document.getElementById(MATERIAL_LINK_ID);
    old?.removeAttribute("id");
    link.id = MATERIAL_LINK_ID;
    delete link.dataset.softtouchPending;
    root.dataset.material = material;
    old?.remove();

    onCommit?.();
  }

  function failed() {
    if (settled || pending?.link !== link) return;
    cancel();
    onError?.();
  }

  pending = { link, cancel };
  link.addEventListener("load", loaded);
  link.addEventListener("error", failed);
  document.head.appendChild(link);

  return cancel;
}
