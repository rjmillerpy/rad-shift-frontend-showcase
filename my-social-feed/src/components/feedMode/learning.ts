export const CALL_LIMIT = 280;
export const YEARS_AHEAD = 2;
export const LOCAL_NOON = 12;
export const MS_PER_SECOND = 1000;
export const CALLS = "/learning/calls";
export const LOOKING_BACK = "/learning/looking-back";
export const SETTINGS = "/learning/settings";

export const confidenceLabels = {
  maybe: "maybe",
  probably: "probably",
  pretty_sure: "pretty sure",
} as const;

export const outcomeLabels = {
  happened: "it happened",
  didnt: "it didn’t",
  unclear: "still unclear",
  later: "ask me later",
} as const;

export type Confidence = keyof typeof confidenceLabels;
export type Outcome = keyof typeof outcomeLabels;

export type Call = {
  id: number;
  text: string;
  confidence: Confidence | null;
  post_id: number | null;
  post_excerpt: string | null;
  created_at: number;
  due_at: number;
  settled_at: number | null;
  outcome: Outcome | null;
  note: string | null;
};

export type Calls = {
  due: Call[];
  open: Call[];
  settled: Call[];
};

type Visit = {
  post_id: number;
  excerpt: string;
  at: number;
};

export type LookingBack = {
  came_back: Visit[];
  stuck: (Visit & { question: string | null })[];
  settled: Call[];
  calibration: {
    confidence: Confidence;
    happened: number;
    total: number;
  } | null;
};

export type Settings = { recall_on: boolean; record_activity: boolean };
