import { isAxiosError } from "axios";
import api from "./api";

/** Changing and deleting your own posts and blog posts. Every failure is an Error ready to show. */

export type EditedPost = { post_id: number; text: string; edited_at: number | null };
export type EarlierVersion = { text: string; replaced_at: number };

const FALLBACK = "Something went wrong. Please try again.";

async function readable<T>(request: Promise<{ data: T }>): Promise<T> {
  try {
    return (await request).data;
  } catch (error) {
    if (!isAxiosError(error)) throw new Error(FALLBACK);
    if (!error.response) throw new Error("Can't reach the server. Check your connection and try again.");
    const detail: unknown = error.response.data?.detail;
    throw new Error(typeof detail === "string" ? detail : FALLBACK);
  }
}

export function editPost(id: number, text: string): Promise<EditedPost> {
  return readable(api.put<EditedPost>(`/posts/${id}`, { text }));
}

/** Gone everywhere at once; its author can't bring it back. */
export async function deletePost(id: number): Promise<void> {
  await readable(api.delete(`/posts/${id}`));
}

/** What a published post said before each edit, newest first. */
export async function earlierVersions(id: number): Promise<EarlierVersion[]> {
  return (await readable(api.get<{ versions: EarlierVersion[] }>(`/posts/${id}/edits`))).versions;
}

export function updateBlog<T = unknown>(id: number, fields: object): Promise<T> {
  return readable(api.put<T>(`/blog/${id}`, fields));
}

export async function deleteBlog(id: number): Promise<void> {
  await readable(api.delete(`/blog/${id}`));
}
