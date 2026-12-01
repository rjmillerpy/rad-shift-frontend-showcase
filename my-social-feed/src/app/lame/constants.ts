// Shared constants for the home feed and its sub-components.

// Hexagonal clip-path used on the top-right profile avatar.
export const HEX_AVATAR_CLIP = "polygon(50% 0%, 90% 20%, 100% 60%, 75% 100%, 25% 100%, 0% 60%, 10% 20%)";

// Duration of the share-button "clicked" flash animation.
export const SHARE_ANIMATION_MS = 500;

// The random feed's shuffle seed: any 31-bit number (backend MAX_SEED, app/posts/views/feeds.py).
export const RANDOM_SEED_LIMIT = 2 ** 31;
