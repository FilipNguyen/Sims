import type {
  Twin, BigFive, BehavioralTraits, Gender, Motivation, Problem, EmotionalState,
  Tone, Plan, LifeContext, ActiveWindow, ChatTurn, UsageState,
} from "./types";
import { seededRng, noise, pick, weightedPick, clamp01, clamp } from "./rng";

const NATIONALITIES = ["US", "UK", "Germany", "Brazil", "India", "Japan", "Nigeria", "Mexico", "France", "Australia"] as const;
const LOCALE: Record<string, string> = {
  US: "en-US", UK: "en-GB", Germany: "de-DE", Brazil: "pt-BR", India: "en-IN",
  Japan: "ja-JP", Nigeria: "en-NG", Mexico: "es-MX", France: "fr-FR", Australia: "en-AU",
};
const TZ: Record<string, number> = {
  US: -5, UK: 0, Germany: 1, Brazil: -3, India: 5, Japan: 9, Nigeria: 1, Mexico: -6, France: 1, Australia: 10,
};
const GENDERS: Gender[] = ["female", "male", "nonbinary"];
const MOTIVATIONS: Motivation[] = ["weight_loss", "stress_relief", "better_sleep", "fitness", "mindfulness", "habit_building", "nutrition", "energy"];
const PROBLEMS: Problem[] = ["low_motivation", "time_poor", "anxiety", "insomnia", "plateau", "loneliness", "chronic_pain", "burnout"];
const EMOTIONS: EmotionalState[] = ["discouraged", "overwhelmed", "frustrated", "anxious", "neutral", "hopeful", "motivated", "content"];
const TONES: Tone[] = ["warm", "coach", "clinical", "playful", "stoic", "cheerleader"];
const LIFE_CONTEXTS: LifeContext[] = ["student", "busy_professional", "new_parent", "retiree", "shift_worker", "caregiver", "remote_worker", "athlete"];

const OCCUPATION: Record<LifeContext, string[]> = {
  student: ["undergrad student", "grad student", "nursing student"],
  busy_professional: ["management consultant", "software engineer", "lawyer", "account exec"],
  new_parent: ["on parental leave", "part-time designer", "stay-at-home parent"],
  retiree: ["retired teacher", "retired engineer", "retired nurse"],
  shift_worker: ["ER nurse", "warehouse lead", "long-haul driver"],
  caregiver: ["family caregiver", "home health aide"],
  remote_worker: ["remote PM", "freelance writer", "remote data analyst"],
  athlete: ["semi-pro runner", "CrossFit coach", "amateur triathlete"],
};

// life-context → active window archetype (local hours)
const WINDOW: Record<LifeContext, ActiveWindow> = {
  student: { startHour: 20, endHour: 24 },
  busy_professional: { startHour: 18, endHour: 22 },
  new_parent: { startHour: 6, endHour: 9 },
  retiree: { startHour: 9, endHour: 13 },
  shift_worker: { startHour: 22, endHour: 24 },
  caregiver: { startHour: 13, endHour: 16 },
  remote_worker: { startHour: 11, endHour: 15 },
  athlete: { startHour: 6, endHour: 9 },
};

// life-context nudges toward certain problems
const CONTEXT_PROBLEM: Partial<Record<LifeContext, Problem>> = {
  busy_professional: "time_poor",
  new_parent: "burnout",
  shift_worker: "insomnia",
  caregiver: "loneliness",
  student: "anxiety",
  athlete: "plateau",
};

const sampleBigFive = (rng: () => number): BigFive => ({
  openness: clamp01(0.5 + noise(rng, 0.3)),
  conscientiousness: clamp01(0.5 + noise(rng, 0.3)),
  extraversion: clamp01(0.5 + noise(rng, 0.3)),
  agreeableness: clamp01(0.55 + noise(rng, 0.28)),
  neuroticism: clamp01(0.5 + noise(rng, 0.3)),
});

function deriveTraits(rng: () => number, b: BigFive): BehavioralTraits {
  return {
    engagementPropensity: clamp01(0.35 + 0.3 * b.conscientiousness + 0.2 * b.extraversion + noise(rng, 0.12)),
    notificationSensitivity: clamp01(0.45 + 0.3 * b.neuroticism + noise(rng, 0.12)),
    churnRisk: clamp01(0.5 - 0.3 * b.conscientiousness + 0.3 * b.neuroticism + noise(rng, 0.12)),
    positivityBaseline: clamp01(0.6 - 0.3 * b.neuroticism + 0.2 * b.agreeableness + noise(rng, 0.1)),
    noveltySeeking: clamp01(0.35 + 0.45 * b.openness + noise(rng, 0.12)),
    intrinsicMotivation: clamp01(0.35 + 0.45 * b.conscientiousness + noise(rng, 0.12)),
    notificationFatigueRate: clamp01(0.4 + 0.3 * b.neuroticism - 0.2 * b.extraversion + noise(rng, 0.12)),
    socialMotivation: clamp01(0.35 + 0.45 * b.extraversion + noise(rng, 0.12)),
    priceSensitivity: clamp01(0.5 + noise(rng, 0.18)),
    selfEfficacy: clamp01(0.4 + 0.4 * b.conscientiousness - 0.2 * b.neuroticism + noise(rng, 0.1)),
  };
}

function deriveEmotion(rng: () => number, b: BigFive): EmotionalState {
  const stability = b.conscientiousness * 0.5 + (1 - b.neuroticism) * 0.5;
  const pos = clamp01(0.5 + (stability - 0.5) * 1.2);
  return weightedPick(rng, EMOTIONS, [
    (1 - pos) + 0.15,      // discouraged
    b.neuroticism,         // overwhelmed
    (1 - pos) * 0.8,       // frustrated
    b.neuroticism * 0.9,   // anxious
    0.55,                  // neutral
    pos * 0.9,             // hopeful
    pos + b.conscientiousness * 0.4, // motivated
    pos * 0.8 + b.agreeableness * 0.3, // content
  ]);
}

function derivePreferredTone(rng: () => number, b: BigFive): Tone {
  return weightedPick(rng, TONES, [
    0.4 + b.agreeableness * 0.6 + b.neuroticism * 0.3, // warm
    0.3 + b.conscientiousness * 0.7,                    // coach
    0.3 + b.openness * 0.2 + (1 - b.extraversion) * 0.3, // clinical
    0.2 + b.openness * 0.5 + b.extraversion * 0.4,      // playful
    0.2 + (1 - b.neuroticism) * 0.4 + (1 - b.extraversion) * 0.3, // stoic
    0.2 + b.extraversion * 0.6 + b.agreeableness * 0.3, // cheerleader
  ]);
}

function ageFor(rng: () => number, ctx: LifeContext): number {
  switch (ctx) {
    case "student": return 18 + Math.floor(rng() * 9);
    case "retiree": return 60 + Math.floor(rng() * 20);
    case "new_parent": return 26 + Math.floor(rng() * 14);
    case "athlete": return 20 + Math.floor(rng() * 20);
    default: return 24 + Math.floor(rng() * 36);
  }
}

const MOTIVATION_GOAL: Record<Motivation, string> = {
  weight_loss: "lose some weight",
  stress_relief: "feel less wound-up",
  better_sleep: "actually sleep through the night",
  fitness: "get properly strong again",
  mindfulness: "be more present",
  habit_building: "make this a daily habit that sticks",
  nutrition: "eat better without obsessing",
  energy: "stop feeling drained by 3pm",
};
const PROBLEM_OPENER: Record<Problem, string> = {
  low_motivation: "I start strong then lose steam after a few days.",
  time_poor: "I barely have ten minutes to myself.",
  anxiety: "My head's been really noisy lately.",
  insomnia: "I've been lying awake until 2am most nights.",
  plateau: "I've been consistent but nothing's moving.",
  loneliness: "Doing this alone is harder than I expected.",
  chronic_pain: "Some days the pain just decides for me.",
  burnout: "I'm running on empty, honestly.",
};

function buildConversation(rng: () => number, m: Motivation, p: Problem, ctx: LifeContext, emo: EmotionalState): ChatTurn[] {
  const turns: ChatTurn[] = [
    { role: "user", text: PROBLEM_OPENER[p] },
    { role: "assistant", text: "That's really common — and you showed up, which counts. What would a win look like this week?" },
    { role: "user", text: `Honestly I just want to ${MOTIVATION_GOAL[m]}.` },
    { role: "assistant", text: "Let's make it small enough to survive a bad day. Want me to check in with you?" },
    { role: "user", text: `Maybe. As a ${ctx.replace("_", " ")} I'm feeling pretty ${emo} about all of it.` },
  ];
  return turns.slice(0, 4 + Math.floor(rng() * 2)); // 4..5 turns
}

function deriveUsage(rng: () => number, t: BehavioralTraits): UsageState {
  return {
    tenureDays: Math.floor(rng() * 400),
    sessionsPerWeek: clamp(0, 14, Math.round(2 + 8 * t.engagementPropensity + noise(rng, 3))),
    currentStreak: Math.floor(rng() * (1 + t.engagementPropensity * 14)),
    lastActiveDaysAgo: Math.floor(rng() * (1 + 10 * t.churnRisk)),
    plan: weightedPick<Plan>(rng, ["free", "trial", "premium"], [0.6, 0.2, 0.2 + t.selfEfficacy * 0.2]),
  };
}

export function generateTwin(seed: string, i: number): Twin {
  const rng = seededRng(seed, i);
  const bigFive = sampleBigFive(rng);
  const traits = deriveTraits(rng, bigFive);
  const lifeContext = pick(rng, LIFE_CONTEXTS);
  const nationality = pick(rng, NATIONALITIES);
  const primaryMotivation = pick(rng, MOTIVATIONS);
  let secondaryMotivation = pick(rng, MOTIVATIONS);
  if (secondaryMotivation === primaryMotivation) secondaryMotivation = MOTIVATIONS[(MOTIVATIONS.indexOf(primaryMotivation) + 1) % MOTIVATIONS.length];
  const primaryProblem = rng() < 0.5 && CONTEXT_PROBLEM[lifeContext] ? CONTEXT_PROBLEM[lifeContext]! : pick(rng, PROBLEMS);
  const emotionalState = deriveEmotion(rng, bigFive);

  const baseWindow = WINDOW[lifeContext];
  const shift = Math.round(noise(rng, 1));
  const activeWindow: ActiveWindow = {
    startHour: clamp(0, 22, baseWindow.startHour + shift),
    endHour: clamp(2, 24, baseWindow.endHour + shift),
  };

  return {
    id: `twin_${seed}_${i}`,
    age: ageFor(rng, lifeContext),
    gender: pick(rng, GENDERS),
    nationality,
    locale: LOCALE[nationality],
    timezoneOffset: TZ[nationality],
    occupation: pick(rng, OCCUPATION[lifeContext]),
    lifeContext,
    bigFive,
    primaryMotivation,
    secondaryMotivation,
    primaryProblem,
    emotionalState,
    stressLevel: clamp01(0.3 + 0.5 * bigFive.neuroticism + noise(rng, 0.12)),
    sleepQuality: clamp01(0.7 - 0.4 * bigFive.neuroticism - (primaryProblem === "insomnia" ? 0.3 : 0) + noise(rng, 0.12)),
    fitnessLevel: clamp01(0.4 + 0.4 * bigFive.conscientiousness + (lifeContext === "athlete" ? 0.4 : 0) + noise(rng, 0.12)),
    traits,
    usage: deriveUsage(rng, traits),
    preferredTone: derivePreferredTone(rng, bigFive),
    activeWindow,
    preferredCadenceDays: clamp(1, 4, Math.round(1 + 3 * traits.notificationFatigueRate + noise(rng, 0.5))),
    conversation: buildConversation(rng, primaryMotivation, primaryProblem, lifeContext, emotionalState),
  };
}

export function generateCohort(n: number, seed: string): Twin[] {
  const out: Twin[] = [];
  for (let i = 0; i < n; i++) out.push(generateTwin(seed, i));
  return out;
}

/** Natural-language personality brief — used to prime LLM agents and for the UI. */
export function describeTwin(t: Twin): string {
  const pct = (x: number) => Math.round(x * 100);
  return [
    `${t.age}y ${t.gender}, ${t.nationality}, ${t.occupation} (${t.lifeContext.replace("_", " ")}).`,
    `Personality (OCEAN): openness ${pct(t.bigFive.openness)}, conscientiousness ${pct(t.bigFive.conscientiousness)}, extraversion ${pct(t.bigFive.extraversion)}, agreeableness ${pct(t.bigFive.agreeableness)}, neuroticism ${pct(t.bigFive.neuroticism)}.`,
    `Wants to ${MOTIVATION_GOAL[t.primaryMotivation]}; main blocker is "${t.primaryProblem.replace("_", " ")}". Currently feels ${t.emotionalState}.`,
    `Engagement propensity ${pct(t.traits.engagementPropensity)}, churn risk ${pct(t.traits.churnRisk)}, intrinsic motivation ${pct(t.traits.intrinsicMotivation)}, notification fatigue ${pct(t.traits.notificationFatigueRate)}.`,
    `Most active ${t.activeWindow.startHour}:00–${t.activeWindow.endHour}:00 local; prefers a ${t.preferredTone} tone, ideally a nudge every ${t.preferredCadenceDays} day(s).`,
  ].join(" ");
}
