import api from "@/lib/api";
import type { Post } from "@/types/post";

export type Pick = {
  id: string;
  kind: "puzzle" | "story";
  title: string;
  teaser: string;
  body: string;
  hint: string | null;
  answer: string | null;
  art: string;
  liked: boolean;
  why: string | null;
};

export type PickSettings = { personal: boolean };
export type PickPair = { puzzle: Pick; story: Pick };
export type DailyPicks = PickPair & PickSettings;
export type PastDay = PickPair & { day: string };
export type PastPicks = { picks: PastDay[] };
export type OtherSide = { post: Post | null };

const PICKS = "/learning/picks";
const OTHER = "/learning/other-side";

export function localDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export async function getPicks(day = localDay(), skip = 0) {
  const { data } = await api.get<DailyPicks>(PICKS, {
    params: { day, skip },
  });
  return data;
}

export async function getPastPicks() {
  const { data } = await api.get<PastPicks>(`${PICKS}/past`);
  return data.picks;
}

export async function setLiked(id: string, liked: boolean) {
  const path = `${PICKS}/${encodeURIComponent(id)}/like`;
  const { data } = liked
    ? await api.post<Pick>(path)
    : await api.delete<Pick>(path);
  return data;
}

export async function getPickSettings() {
  const { data } = await api.get<PickSettings>(`${PICKS}/settings`);
  return data;
}

export async function setPickSettings(personal: boolean) {
  const { data } = await api.put<PickSettings>(`${PICKS}/settings`, {
    personal,
  });
  return data;
}

export async function clearLikes() {
  await api.delete(`${PICKS}/likes`);
}

export async function getOtherSide() {
  const { data } = await api.get<OtherSide>(OTHER);
  return data.post;
}

export async function getOtherSideWhy() {
  const { data } = await api.get<{ text: string }>(`${OTHER}/why`);
  return data.text;
}

export async function fewerOtherSide() {
  await api.post(`${OTHER}/fewer`);
}
