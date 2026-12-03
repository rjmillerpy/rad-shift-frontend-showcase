/** Shared posts for the feed-mode page tests (Phase 5). Not a test file. */
export const makePost = (id: number, text: string, overrides: object = {}) => ({
  id, text, username: `user${id}`, likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0,
  unix_timestamp: 1764763200 + id * 60, post_metadata: {}, profile_picture_url: null,
  image_url: null, video_url: null, audio_url: null, image_urls: null,
  liked_by_me: false, laughed_by_me: false, saved_by_me: false, replies_count: 0, ...overrides,
});

export const feedOf = (posts: object[], hasMore = false) => ({ data: { posts, has_more: hasMore } });
