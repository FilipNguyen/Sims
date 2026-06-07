// Single source of truth for the domain. The "granular personality dataset" lives here.

export type Gender = "female" | "male" | "nonbinary";

export type Motivation =
  | "weight_loss" | "stress_relief" | "better_sleep" | "fitness"
  | "mindfulness" | "habit_building" | "nutrition" | "energy";

export type Problem =
  | "low_motivation" | "time_poor" | "anxiety" | "insomnia"
  | "plateau" | "loneliness" | "chronic_pain" | "burnout";

export type EmotionalState =
  | "discouraged" | "hopeful" | "anxious" | "motivated"
  | "neutral" | "frustrated" | "overwhelmed" | "content";

export type Tone = "warm" | "coach" | "clinical" | "playful" | "stoic" | "cheerleader";

export type Plan = "free" | "trial" | "premium";

export type LifeContext =
  | "student" | "busy_professional" | "new_parent" | "retiree"
  | "shift_worker" | "caregiver" | "remote_worker" | "athlete";

/** Big Five (OCEAN), each 0..1 — the psychometric backbone of the personality. */
export interface BigFive {
  openness: number;
  conscientiousness: number;
  extraversion: number;
  agreeableness: number;
  neuroticism: number;
}

/** Engagement-relevant behavioral traits, each 0..1. Derived partly from BigFive. */
export interface BehavioralTraits {
  engagementPropensity: number;     // baseline drive to open the app
  notificationSensitivity: number;  // reactivity to timing/relevance
  churnRisk: number;                // baseline dropout pressure
  positivityBaseline: number;       // sentiment set-point
  noveltySeeking: number;           // reward for fresh tone/content
  intrinsicMotivation: number;      // self-driven vs needs nudging
  notificationFatigueRate: number;  // how fast over-messaging annoys them
  socialMotivation: number;         // responds to streaks/community
  priceSensitivity: number;         // affects premium conversion
  selfEfficacy: number;             // belief they can follow through
}

/** Where the user currently is in their lifecycle. */
export interface UsageState {
  tenureDays: number;        // days already a user
  sessionsPerWeek: number;   // baseline organic sessions, 0..14
  currentStreak: number;     // consecutive active days at sim start
  lastActiveDaysAgo: number; // recency
  plan: Plan;
}

export interface ActiveWindow {
  startHour: number;
  endHour: number;
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

/** A digital twin: a very granular synthetic person derived from chatbot-style data. */
export interface Twin {
  id: string;
  // demographics
  age: number;
  gender: Gender;
  nationality: string;
  locale: string;
  timezoneOffset: number;
  occupation: string;
  lifeContext: LifeContext;
  // psychographics
  bigFive: BigFive;
  primaryMotivation: Motivation;
  secondaryMotivation: Motivation;
  primaryProblem: Problem;
  emotionalState: EmotionalState;
  stressLevel: number;   // 0..1
  sleepQuality: number;  // 0..1
  fitnessLevel: number;  // 0..1
  // behavioral
  traits: BehavioralTraits;
  // lifecycle
  usage: UsageState;
  // communication preferences
  preferredTone: Tone;
  activeWindow: ActiveWindow;
  preferredCadenceDays: number; // their tolerance: ideal days between nudges
  // synthetic chatbot history
  conversation: ChatTurn[];
}

export type TimingPolicy = "fixed_morning" | "fixed_evening" | "active_window" | "predicted_peak";

/** A notification strategy — the unit we A/B test and evolve (the "genome"). */
export interface Strategy {
  id: string;
  label: string;
  tone: Tone;
  timingPolicy: TimingPolicy;
  cadenceDays: number;             // send a nudge every N days
  personalizationDepth: 0 | 1 | 2; // 0 generic · 1 profile · 2 profile+chat
  maxLength: number;
  systemPrompt: string;
  generation: number;
  parentId?: string;
}

export interface Notification {
  twinId: string;
  strategyId: string;
  title: string;
  body: string;
  sendHourLocal: number;
  rationale: string;
}

/** One simulated day for one twin. */
export interface DayReaction {
  day: number;
  notified: boolean;
  opened: boolean;
  engaged: boolean;       // opened a notification OR organic session
  engagementSeconds: number;
  sentimentDelta: number;
  active: boolean;        // still a retained user at end of day
}

/** The full multi-day journey outcome for one twin under one strategy. */
export interface JourneyResult {
  twinId: string;
  strategyId: string;
  days: number;
  dailyActive: boolean[];
  churnedOnDay: number | null;
  retainedDays: number;
  d1: boolean;
  d7: boolean;
  d30: boolean;
  totalSessions: number;
  totalOpens: number;
  totalEngagementSeconds: number;
  avgSentiment: number;
}

/** Aggregated metrics for one variant across the cohort — real-world product KPIs. */
export interface VariantResult {
  strategyId: string;
  label: string;
  n: number;
  d1Retention: number;
  d7Retention: number;
  d30Retention: number;
  churnRate: number;            // 1 - d30Retention
  avgSessionsPerUser: number;
  avgOpensPerUser: number;
  avgEngagementMinutes: number; // total minutes per user across the journey
  avgSentiment: number;
  compositeScore: number;       // optimization objective, ~0..1
}

/** %-active by day, one series per strategy (for the retention curve chart). */
export interface RetentionPoint {
  day: number;
  [strategyId: string]: number;
}

export interface ExperimentResult {
  experimentId: string;
  variants: VariantResult[];
  winner: VariantResult | null;
  controlId: string;
  liftPct: number | null;   // D30 retention lift, winner vs control
  pValueD30: number | null; // two-proportion z-test on retained@30
  significant: boolean;
  retentionCurve: RetentionPoint[];
}

export interface GenerationOutcome {
  generation: number;
  bestStrategyId: string;
  bestLabel: string;
  bestScore: number;
  experiment: ExperimentResult;
}

export interface CampaignState {
  id: string;
  generation: number;
  strategies: Strategy[];
  history: GenerationOutcome[];
  running: boolean;
}
