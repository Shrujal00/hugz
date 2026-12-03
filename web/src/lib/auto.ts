export type Tier = "light" | "balanced" | "smart";

export const TIERS: Tier[] = ["light", "balanced", "smart"];

export const TIER_LABEL: Record<Tier, string> = { light: "Light", balanced: "Balanced", smart: "Smart" };

const LIGHT_NAME = /(^|[-_/ .:])(mini|nano|flash|lite|haiku|small|tiny|air|luna|lightning|highspeed|ultrafast|instant|([1-9]|1[0-9]|2[0-9])b)(?=$|[-_/ .:])/i;
const SMART_NAME = /(opus|fable|-pro\b|-pro-|pro-preview|\bpro\b|max|ultra|large|405b|sol|astra|o3|grok-4\.7|grok-4\.6|reasoning|thinking|deep-research|k3\.1-pro)/i;

export function modelTier(id: string, name = ""): Tier {
  const s = `${id} ${name}`;
  if (LIGHT_NAME.test(s)) return "light";
  if (SMART_NAME.test(s)) return "smart";
  return "balanced";
}

const HARD = [
  /\banaly[sz]/i,
  /\bcompare\b/i,
  /\bstrateg/i,
  /\bresearch\b/i,
  /\bdebug\b/i,
  /\bstep[- ]by[- ]step\b/i,
  /\bnegotiat/i,
  /\bcontract\b/i,
  /\blegal\b/i,
  /\btax(es)?\b/i,
  /\bfinanc/i,
  /\bbudget\b/i,
  /\breport\b/i,
  /\bessay\b/i,
  /\bevaluat/i,
  /\btrade-?offs?\b/i,
  /\bpros and cons\b/i,
  /\bplan (a|an|my|the|out)\b/i,
  /\bwhy (does|do|is|are|did)\b/i,
  /\bcode\b|\balgorithm/i,
  /\bspreadsheet\b|\bexcel\b|\bpowerpoint\b|\bslides?\b|\bdeck\b/i,
];

const TOOLISH = [
  /https?:\/\//i,
  /[\w.+-]+@[\w-]+\.[\w.]+/,
  /\b(send|email|mail|reply|remind|schedule|book|order|buy|pay|apply|call)\b/i,
  /\b(find|search|look up|check|watch|track|browse|open|visit|read)\b/i,
  /\b(create|make|write|draft|edit|update|fill)\b.*\b(file|document|doc|sheet|pdf|form|list|email|page)\b/i,
  /\bevery (day|week|month|morning|evening|monday|tuesday|wednesday|thursday|friday|saturday|sunday|hour)\b/i,
  /\[Attached:/,
];

const CAREFUL = /\b(summari[sz]e|explain|rewrite|proofread|translate .{40,}|outline|draft)\b/i;

const CHITCHAT = /^(hi|hey|hello|yo|thanks|thank you|thx|ok|okay|cool|great|nice|yes|no|yep|nope|sure|good (morning|night|evening))\b[\s!.?]*$/i;

export type TierReason = { tier: Tier; why: string };

export function classify(text: string, opts: { attachments?: boolean; failures?: number } = {}): TierReason {
  const t = text.trim();
  if ((opts.failures ?? 0) > 0) return { tier: "smart", why: "the last try failed" };
  if (opts.attachments || /\[Attached:/.test(t)) return { tier: "smart", why: "it has a file" };
  if (t.length > 1200) return { tier: "smart", why: "it's long" };
  const hard = HARD.filter((r) => r.test(t)).length;
  if (hard >= 2 || (hard === 1 && t.length > 240)) return { tier: "smart", why: "it needs careful thinking" };
  const toolish = TOOLISH.some((r) => r.test(t));
  if (hard === 1 || toolish) return { tier: "balanced", why: toolish ? "it uses tools" : "it needs some thought" };
  if (CAREFUL.test(t)) return { tier: "balanced", why: "it needs care with words" };
  if (CHITCHAT.test(t) || t.length < 60) return { tier: "light", why: "it's a quick one" };
  return { tier: "balanced", why: "everyday task" };
}

export function nextTier(t: Tier): Tier {
  return t === "light" ? "balanced" : "smart";
}
