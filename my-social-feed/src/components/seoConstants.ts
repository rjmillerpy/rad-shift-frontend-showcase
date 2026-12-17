// Shared constants for the SEO toolkit — kept out of the JSX file so the
// long word lists don't drown out the component's structure (rule 15/60).

// Domains treated as high-authority for link scoring. Substring match, so
// gov / edu automatically covers all .gov and .edu subdomains.
export const HIGH_AUTHORITY_DOMAINS = [
  "wikipedia.org", "gov", "edu", "nytimes.com", "bbc.com", "reuters.com",
  "nature.com", "science.org", "nih.gov", "cdc.gov", "who.int",
  "harvard.edu", "mit.edu", "stanford.edu", "oxford.ac.uk",
  "github.com", "stackoverflow.com", "mdn.mozilla.org",
];

// Clickbait phrase patterns that dock the headline score.
export const CLICKBAIT_PATTERNS = [
  /you won't believe/i, /shocking/i, /mind-blowing/i, /this one weird/i,
  /doctors hate/i, /number \d+ will/i, /what happens next/i,
  /\d+ reasons why/i, /secret that/i, /you need to see/i,
  /will blow your mind/i, /changed my life/i,
  // A bounded gap, not .*: no backtracking blow-up on long text.
  /everything you know.{0,60}wrong/i,
];

// Latent semantic index synonym groups — used to spot natural language
// variations the author could add for topical coverage.
export const LSI_SYNONYMS: Record<string, string[]> = {
  "blog": ["article", "post", "content", "piece", "write-up"],
  "write": ["author", "compose", "create", "draft", "pen"],
  "seo": ["search engine", "optimization", "ranking", "serp", "organic"],
  "money": ["revenue", "income", "earnings", "profit", "monetize"],
  "good": ["excellent", "quality", "valuable", "useful", "effective"],
  "make": ["create", "build", "develop", "produce", "generate"],
  "big": ["large", "significant", "substantial", "major", "considerable"],
  "important": ["crucial", "essential", "vital", "key", "critical"],
  "start": ["begin", "launch", "initiate", "commence", "kick off"],
  "help": ["assist", "support", "guide", "aid", "facilitate"],
};

// Score thresholds shown on the coloured progress bars.
export const SCORE_GOOD_THRESHOLD = 70;
export const SCORE_OK_THRESHOLD = 40;

// Keyword-density target window (percentage of total words).
export const KEYWORD_DENSITY_MIN = 0.5;
export const KEYWORD_DENSITY_MAX = 3;

// Article length window for readability score.
export const MIN_WORD_COUNT_SEO = 300;
export const MAX_WORD_COUNT_SEO = 5000;
