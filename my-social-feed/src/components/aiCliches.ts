// The AI-writing checker: one list for the blog editor's publish gate and the
// SEO toolkit, so what the toolkit flags is exactly what blocks publishing.
//
// Where the entries come from: phrases counted in GPT-4o and Llama 3 text
// against human blogs, news and papers (Human-AI Parallel Corpus), Wikipedia's
// "Signs of AI writing", and the excess-vocabulary study of Kobak et al.
// A blocked phrase is one people rarely write. Ordinary words AI overuses
// ("crucial", "vibrant") are only watched: several have to pile up.
//
// Small pattern language, to keep the lists readable:
//   {a|b}   either one        word*   the word with any ending
//   (x)     x is optional     ...     up to eight words within a sentence
// Only the writer's own words are read (ownWords.ts), not quotes or citations.
// Em dashes aren't here: people use them, and newer models mostly don't.

import { ownWords, withoutQuotations } from "./ownWords";

/** Already blocked or flagged before the list grew, with their other forms. */
const ORIGINAL = [
  "delv{e|es|ed|ing}", "groundbreaking", "game{-| }chang{er|ers|ing}",
  "in a world where", "at the end of the day",
  "when all is said and done", "needless to say", "{it goes|goes} without saying",
  "in today's fast-paced", "in this day and age", "testament to", "the landscape of",
  "navigat{e|es|ed|ing} the complexit{y|ies}", "harness{|es|ed|ing} the power",
  "{pave|paves|paved|paving} the way", "foster* a sense of", "a myriad of", "cutting-edge",
  "paradigm shift{|s}", "holistic approach{|es}", "deep dive{|s}", "unlock* the (full) potential",
  "seamless{|ly}", "revolutioniz{e|es|ed|ing}",
];

/** Inflated importance and grand abstractions. */
const PUFFERY = [
  "{rich|vibrant|intricate|complex} tapestry", "tapestry of", "beacon of",
  "the (very) fabric of {our|society|the|human|american|modern}", "woven into the", "the very essence of", "{stark|poignant|powerful|sobering|gentle|constant} reminder {of|that}",
  "serves as a {reminder|testament|beacon|catalyst|powerful|poignant|stark|cornerstone}", "stands as a {reminder|testament|beacon|symbol}",
  "cannot be overstated",
  "underscor{es|ed|ing} the {importance|need|significance|critical|complex|urgency|power}", "highlight{s|ing} the importance of",
  "indelible mark", "enduring legacy", "lasting legacy of", "in the annals of", "in the realm of", "the realm of possibilit{y|ies}",
  "the intricate {web|dance|interplay|balance|relationship}", "{delicate|complex|intricate} {dance|interplay}", "a symphony of",
  "the multifaceted nature of", "nuanced understanding of", "{deeper|comprehensive} understanding of the", "the intricacies of", "the complexities of",
  "{ever-evolving|ever-changing|rapidly evolving|constantly evolving}", "evolving landscape", "continues to evolve", "{digital|modern|competitive|current|cultural|media|political} landscape of",
  "marks a {pivotal|significant|turning} {moment|shift|milestone|step|point}", "marking a {pivotal|significant} {moment|shift|milestone|step}",
  "a new era of", "{usher|ushers|ushered|ushering} in a new era", "{set|sets|setting} the stage for", "on the precipice of", "the specter of", "the allure of",
  "for generations to come", "the power of human", "the human spirit", "in the face of adversity", "{triumph|testament} of the human",
  "nestled {in|between|among|amid}", "in the heart of {the|downtown} bustling", "bustling {city|streets|metropolis|market}", "a hidden gem", "hidden gems",
  "boasts a", "diverse array of", "a treasure trove", "{unwavering|steadfast} {commitment|dedication|support|belief|resolve}",
  "{commitment|dedication} to excellence", "{rich|deep} cultural heritage", "breathtaking {views|beauty|landscapes|scenery}",
];

/** Stock openers, closers, signposts and transitions. */
const SIGNPOSTS = [
  "in conclusion,", "to sum up,", "only time will tell", "one thing is {clear|certain}:", "one thing is {clear|certain}", "as we {move|look} {forward|ahead|to the future}",

  "in today's {digital|modern|ever-changing|competitive|world|society|rapidly|interconnected|hyper-connected} {age|world|era|landscape|society|marketplace|changing|evolving}", "in an era {of|where|when}", "in a world {of|that|full}", "in the {digital age|age of ai}",
  "let's {dive in|dive into|dive deeper|delve|unpack|break it down|explore how|explore the}", "{dive|dives|diving|delve|delving} {deep|deeper} into", "buckle up",
  "in this {article|post|blog post|guide}, we'll", "in this {article|post|blog post|guide}, we will", "whether you're a ... or {a|an|just}",
  "despite these challenges", "challenges and opportunities", "{not|never} been more {important|relevant|crucial|critical}", "the {possibilities|opportunities} are endless", "{valuable|actionable|key|deeper} insights {into|for|from|that}", "key takeaway{|s}",
  "{experts|critics|observers} {argue|agree|suggest|note} that", "take {your|it|this|things} ... to the next level", "a {one-stop shop|must-have for}", "{bridge|bridges|bridging} the gap between", "{strike|striking} {a|the} (right|perfect|delicate) balance between", "through the lens of", "against the backdrop of",
  "unlock* {the secrets|the power|new possibilities|new opportunities|your potential}", "{elevate|supercharge|skyrocket} your", "embark* on {a|an|this|your} {journey|adventure|quest}", "navigat{e|es|ing} the {challenges|world|landscape|ever|intricacies|nuances}", "a {journey|story} of {resilience|self-discovery|growth}",
];

/** Sentence shapes and drama newer chatbots lean on. */
const DRAMA = [
  "not {just|only|merely|simply} about ..., {it's|but} about", "{it's|it is|this is|that's} not {just|merely|simply|only} {a|an|about|the} ... {it's|it is|this is|that's}", "isn't {just|merely|simply} {a|an|about|the} ... {it's|it is|this is|that's}", "{it's|this is} not about ... {it's|this is} about", "is not merely", "not merely a",
  "{here's|here is} the {thing|kicker|twist|catch|truth|deal}:", "{here's|and here's} where it gets interesting", "{here's|here is} why that matters", "{here's|here is} what (most) (people) {nobody tells you|miss|get wrong}", "and that's {okay|the point|exactly the point}", "let that sink in", "but here's the thing",
  "the {kicker|uncomfortable truth|hard truth}?", "and honestly?", "no fluff", "no {fluff|jargon|hype}, (just) no", "spoiler{| alert}:", "plot twist:", "read that again", "{quietly|silently} {becoming|reshaping|transforming|revolutionizing|changing}",
  "couldn't help but {feel|think|wonder|smile|notice}", "can't help but {feel|think|wonder}", "a sense of {wonder|awe|belonging|calm|dread|unease|urgency|purpose|nostalgia|relief|foreboding|camaraderie}", "a mix of {excitement|emotions|awe|fear|anticipation|curiosity} and", "{hung|hangs} heavy in the air", "the weight of {the|his|her|their} (own) {world|words|decision|past|responsibility|expectations|silence}", "sent shivers down", "a palpable {sense|tension|energy|air}", "{amidst|amid} the chaos",
];

/** Chat replies pasted in whole. Nothing else explains these. */
const LEFTOVERS = [
  "as an ai (language) {model|assistant}", "as a large language model", "i hope this helps", "i hope this (email|message) finds you well", "{certainly|absolutely|of course|sure}! here", "{here's|here is} a {revised|polished|rewritten|refined|more concise|concise} version", "let me know if {you'd like|you would like|you need|you have} ... {me|changes|anything|questions|adjustments}", "feel free to {reach out|ask|customize|adjust|modify}",
  "as of my last {knowledge|training|update}", "my {knowledge cutoff|training data}", "i {cannot|can't} {browse|access} the {internet|web}", "[insert ", "[{your|author|author's|company|recipient|recipient's|product|city|brand} {name|title|company|email|address|city|position|contact}", "oaicite", "contentreference", "turn0search",
];

/** Fine alone, telling in a crowd: blocked only when several different ones pile up. */
const WATCHED = [
  "additionally", "align{|s|ed|ing} with", "amidst", "bolster{|s|ed|ing}", "bustling", "camaraderie", "compelling", "comprehensive", "cornerstone", "countless", "crucial{|ly}", "cultivat{e|es|ing}", "dynamic", "elevat{e|es|ing}", "embark*", "embrac{e|es|ing}", "emphasiz{es|ing}", "encompass{|es|ing}", "endeavor{|s}", "enduring", "enhanc{e|es|ed|ing|ement}", "ensuring", "ever-present", "facilitat{e|es|ing}", "fleeting", "foster{|s|ed|ing}", "furthermore", "garner{|s|ed|ing}", "grappl{e|es|ing} with", "highlighting", "holistic", "imperative", "innovative", "insights", "interplay", "intricate", "invaluable", "journey", "landscape", "meticulous{|ly}", "moreover", "multifaceted", "myriad", "narrative{|s}", "navigat{e|es|ing}", "notably", "nuance{|s|d}", "palpable", "paramount", "poignant", "profound{|ly}", "realm{|s}", "relentless{|ly}", "renowned", "resilien{ce|t}", "resonat{e|es|ed|ing}", "showcas{e|es|ed|ing}", "societal", "solace", "stark", "tailored", "tapestry", "testament", "transformative", "underscor{e|es|ed|ing}", "unparalleled", "unravel*", "unwavering", "vibrant", "whispers", "woven",
];

/**
 * Normal in academic writing, so one alone proves nothing: blocking on these
 * held back one in five papers written by people. They join the count above.
 */
const ACADEMIC = [
  "utiliz{e|es|ed|ing}", "robust{|ly|ness}", "leverag{e|es|ed|ing}", "synerg{y|ies|istic}", "pivotal", "state-of-the-art",
  "streamlin{e|es|ed|ing}", "empower{|s|ed|ing|ment}", "{shed|sheds|shedding} light on", "a plethora of", "in summary,",
  "{play|plays|played|playing} a {crucial|pivotal|vital|critical|significant} role", "{it's|it is} (also) worth {noting|mentioning}",
  "{it's|it is} important to {note|remember|recognize|acknowledge|understand} that", "{it's|it is} {crucial|essential|imperative|vital} to",
];

/** A crowd is this many different watched words, and this share of the text. */
export const WATCHED_MIN_DISTINCT = 5;
export const WATCHED_MIN_PER_100_WORDS = 1;

const GAP = "(?:[^\\s.!?]+\\s+){0,8}?";

/** One pattern from the lists above as a regular expression source. */
function toRegexSource(pattern: string): string {
  const source = pattern
    .replace(/[.*+?^$[\]\\]/g, (c) => (c === "*" ? "\uE001" : c === "." ? "\uE002" : `\\${c}`))
    .replace(/\(([^()]*)\) /g, "(?:(?:$1) )?")
    .replace(/\{([^{}]*)\}/g, "(?:$1)")
    .replace(/\uE002{3},? /g, GAP)
    .replace(/\uE002/g, "\\.")
    .replace(/\uE001/g, "[a-z]*");
  const start = /^[a-z{(]/.test(pattern) ? "(?<![a-z0-9])" : "";
  const end = /[a-z}*]$/.test(pattern) ? "(?![a-z0-9])" : "";
  return `${start}${source}${end}`;
}

function compile(patterns: readonly string[]): RegExp[] {
  // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp - built from the constant lists above
  return patterns.map((p) => new RegExp(toRegexSource(p), "g"));
}

const BLOCKED = compile([...ORIGINAL, ...PUFFERY, ...SIGNPOSTS, ...DRAMA, ...LEFTOVERS]);
const WATCHED_WORDS = compile([...WATCHED, ...ACADEMIC]);

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ", "&amp;": "&", "&rsquo;": "'", "&lsquo;": "'", "&apos;": "'", "&#39;": "'", "&#8217;": "'", "&quot;": '"',
};

/** Lower case, straight apostrophes, single spaces: however it was typed or pasted. */
function normalize(text: string): string {
  return text
    .replace(/&(?:nbsp|amp|rsquo|lsquo|apos|quot|#39|#8217);/g, (e) => ENTITIES[e])
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, "")
    .replace(/[\u2010\u2011]/g, "-")
    .toLowerCase()
    .replace(/\s+/g, " ");
}

// Chatbots tag the links they hand out; the tag survives copy and paste.
const CHATBOT_LINK = /utm_source=(?:chatgpt|openai|copilot|perplexity)[a-z.]*/gi;

/** Every AI-sounding phrase in a post: its title and text, leaving out quotes and citations, and its links. */
export function findAiClichesInPost(title: string, html: string): string[] {
  const links = (html.match(CHATBOT_LINK) ?? []).map((tag) => tag.toLowerCase());
  return [...new Set([...findAiCliches(`${withoutQuotations(title)}. ${ownWords(html)}`), ...links])];
}

/** Every AI-sounding phrase in `plainText`, as written there (lower case), once each. */
export function findAiCliches(plainText: string): string[] {
  const text = normalize(plainText);
  const found = new Set<string>();
  for (const pattern of BLOCKED) for (const match of text.matchAll(pattern)) found.add(match[0]);

  const watched = new Set<string>();
  let uses = 0;
  let distinct = 0;
  for (const pattern of WATCHED_WORDS) {
    const matches = [...text.matchAll(pattern)];
    if (matches.length) distinct += 1;
    uses += matches.length;
    matches.forEach((m) => watched.add(m[0]));
  }
  const words = text.split(" ").filter(Boolean).length;
  if (distinct >= WATCHED_MIN_DISTINCT && (uses / words) * 100 >= WATCHED_MIN_PER_100_WORDS) {
    watched.forEach((w) => found.add(w));
  }
  return [...found];
}
