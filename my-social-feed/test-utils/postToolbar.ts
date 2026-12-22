import { fireEvent, screen, within } from "@testing-library/react";

type Scope = Pick<typeof screen, "getAllByRole">;

/**
 * The post toolbar is "react / reply / save / more": like, laugh, repost,
 * quote, share, tag, slop and report live under "more". Opens the nth post's
 * "more" menu in the given scope (the whole screen by default).
 */
export function openMore(scope: Scope = screen, index = 0) {
  fireEvent.click(scope.getAllByRole("button", { name: "more" })[index]);
}

/** The open "more" menu, to query inside it. */
export function moreMenu() {
  return within(screen.getAllByRole("group", { name: "more actions" }).at(-1)!);
}

/**
 * Opens the nth post's save picker and picks plain "save" (or "unsave" when
 * it is already saved). Call it outside act(): the picker must render
 * between the two clicks.
 */
export function plainSave(scope: Scope = screen, index = 0) {
  fireEvent.click(scope.getAllByRole("button", { name: /^(save|saved)$/ })[index]);
  const picker = within(screen.getByRole("region", { name: "save this post" }));
  fireEvent.click(picker.getByRole("button", { name: /^(save just your private list|unsave remove from your private list)$/ }));
}

/** Waits for a post's toolbar to render, then opens its "more" menu. */
export async function openMoreWhenReady(index = 0) {
  const triggers = await screen.findAllByRole("button", { name: "more" });
  fireEvent.click(triggers[index]);
}

/**
 * A key in the "more" menu, opening the menu first when it is closed (the
 * menu closes after each pick). Pass a scope to find it within one post.
 */
export function moreAction(name: string | RegExp, scope: Scope = screen) {
  if (!screen.queryByRole("group", { name: "more actions" })) {
    openMore(scope);
  }
  return moreMenu().getByRole("button", { name });
}

/** The toolbar's save key, whichever state it is in. */
export function saveKey(scope: Pick<typeof screen, "getByRole"> = screen) {
  return scope.getByRole("button", { name: /^saved?$/ });
}

/** Picks the plain save (or unsave) choice in the open save picker, if it opened. */
export function pickPlainSave() {
  const picker = screen.queryByRole("region", { name: "save this post" });
  if (!picker) return;
  fireEvent.click(within(picker).getByRole("button", {
    name: /^(save just your private list|unsave remove from your private list)$/,
  }));
}
