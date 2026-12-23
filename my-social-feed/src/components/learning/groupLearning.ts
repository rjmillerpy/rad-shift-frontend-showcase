import api from "@/lib/api";

export type Bit = {
  id: number;
  prompt: string;
  link_url: string | null;
  link_label: string | null;
  created_at: number;
  week_of: number;
};

export type Suggestion = {
  id: number;
  title: string;
  blurb: string | null;
  by: string;
  votes: number;
  voted: boolean;
  mine: boolean;
};

export type Current = {
  id: number;
  title: string;
  blurb: string | null;
  month: string;
  joined: boolean;
  this_week: Bit | null;
  earlier_bits: Bit[];
};

export type Month = {
  current: Current | null;
  suggestions: Suggestion[];
  earlier: { title: string; month: string }[];
};

export type BoardSummary = {
  id: number;
  question: string;
  pins: number;
  updated_at: number;
};

export type PinText = {
  title: string;
  quote: string | null;
  link_url: string | null;
  link_label: string | null;
  note: string | null;
};

export type Pin = PinText & {
  id: number;
  kind: "claim" | "source";
  by: string;
  at: number;
  edited: boolean;
  x: number | null;
  y: number | null;
};

export type Stance = "backs" | "cuts";

export type BoardString = {
  id: number;
  source_id: number;
  claim_id: number;
  stance: Stance;
  note: string | null;
  by: string;
};

export type Board = {
  id: number;
  question: string;
  created_by: string;
  created_at: number;
  updated_at: number;
  pins: Pin[];
  strings: BoardString[];
};

export type Edit = { by: string; at: number; before: PinText };
export type SuggestionInput = { title: string; blurb?: string };
export type BitInput = { prompt: string; link_url?: string; link_label?: string };
export type PinInput = {
  kind: Pin["kind"];
  title: string;
  quote?: string;
  link_url?: string;
  link_label?: string;
  note?: string;
  x?: number;
  y?: number;
};
export type StringInput = {
  source_id: number;
  claim_id: number;
  stance: Stance;
  note?: string;
};

export const stanceText = {
  backs: "this backs it",
  cuts: "this cuts against it",
} as const;

export function safeLink(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : null;
  } catch {
    return null;
  }
}

export function monthName(value: string) {
  return new Date(`${value}-01T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long", timeZone: "UTC",
  }).toLowerCase();
}

export function groupLearning(chatId: number) {
  const root = `/learning/groups/${chatId}`;
  const month = `${root}/month`;
  const suggestions = `${month}/suggestions`;
  const boards = `${root}/boards`;
  const board = (id: number) => `${boards}/${id}`;
  const pin = (id: number, pinId: number) => `${board(id)}/pins/${pinId}`;

  return {
    getMonth: async () => (await api.get<Month>(month)).data,
    suggest: async (body: SuggestionInput) =>
      (await api.post<Suggestion>(suggestions, body)).data,
    vote: async (id: number, voted: boolean) => {
      const path = `${suggestions}/${id}/vote`;
      return voted
        ? (await api.delete<Suggestion>(path)).data
        : (await api.post<Suggestion>(path)).data;
    },
    removeSuggestion: async (id: number) => {
      await api.delete(`${suggestions}/${id}`);
    },
    start: async (id: number) =>
      (await api.post<Month>(`${month}/start`, { suggestion_id: id })).data,
    addBit: async (body: BitInput) =>
      (await api.post<Bit>(`${month}/bits`, body)).data,
    join: async (joined: boolean) => joined
      ? (await api.delete<Month>(`${month}/join`)).data
      : (await api.post<Month>(`${month}/join`)).data,

    getBoards: async () =>
      (await api.get<{ boards: BoardSummary[] }>(boards)).data.boards,
    createBoard: async (question: string) =>
      (await api.post<Board>(boards, { question })).data,
    getBoard: async (id: number) => (await api.get<Board>(board(id))).data,
    renameBoard: async (id: number, question: string) =>
      (await api.patch<Board>(board(id), { question })).data,
    addPin: async (id: number, body: PinInput) =>
      (await api.post<Pin>(`${board(id)}/pins`, body)).data,
    editPin: async (id: number, pinId: number, body: Partial<PinInput>) =>
      (await api.patch<Pin>(pin(id, pinId), body)).data,
    removePin: async (id: number, pinId: number) => {
      await api.delete(pin(id, pinId));
    },
    history: async (id: number, pinId: number) =>
      (await api.get<{ edits: Edit[] }>(`${pin(id, pinId)}/history`)).data.edits,
    connect: async (id: number, body: StringInput) =>
      (await api.post<BoardString>(`${board(id)}/strings`, body)).data,
    disconnect: async (id: number, stringId: number) => {
      await api.delete(`${board(id)}/strings/${stringId}`);
    },
  };
}
