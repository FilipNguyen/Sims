// Simple, scenario-driven domain: agents on a wellness / mental-health / astrology
// chatbot, each carrying a SPECIFIC recent situation from their chat.

export type Topic = "mental_health" | "wellness" | "astrology";
export type UsagePattern = "morning" | "midday" | "evening" | "late_night";
export type Arm = "control" | "variant";

/** A specific, non-generic situation a user shared in chat. */
export interface Situation {
  key: string;
  topic: Topic;
  label: string;       // short tag, e.g. "Going through a breakup"
  chatLine: string;    // what they actually said
  nudge: (name: string) => string; // the contextual notification body
}

export interface Agent {
  id: string;
  name: string;
  age: number;
  topic: Topic;
  situationKey: string;
  label: string;       // denormalized from situation (for the client)
  chatLine: string;    // denormalized
  usagePattern: UsagePattern;
  // hidden behavioral knobs (0..1)
  baseEngagement: number;
  churnRisk: number;
  opennessToHelp: number;
}

export interface Notification {
  arm: Arm;
  title: string;
  body: string;
  hourLocal: number;
  contextual: boolean;
}

/** One simulated day for one agent — drives the animation. */
export interface DayFrame {
  notified: boolean;
  opened: boolean;
  replied: boolean;
  engaged: boolean; // opened a notification OR an organic session
  active: boolean;  // still a retained user at end of day
}

export interface AgentOutcome {
  retained: boolean;
  activeDays: number;
  opened: boolean;
  replied: boolean;
  conversations: number;
  sentiment: number;
  frames: DayFrame[];
}

/** What the animated grid needs for one agent under one arm. */
export interface AgentViz {
  id: string;
  name: string;
  topic: Topic;
  label: string;
  usagePattern: UsagePattern;
  frames: DayFrame[];
  retained: boolean;
}

export interface ArmResult {
  arm: Arm;
  n: number;
  retention: number;          // % active at the end
  returnRate: number;         // avg fraction of days active
  conversationsPerUser: number;
  openRate: number;
  avgSentiment: number;
}

export interface Example {
  name: string;
  topic: Topic;
  label: string;
  chatLine: string;
  usagePattern: UsagePattern;
  control: Notification;
  variant: Notification;
  controlRetained: boolean;
  variantRetained: boolean;
  variantReplied: boolean;
}

export interface TestResult {
  scenario: string;
  days: number;
  agentCount: number;
  kpis: string[];
  control: ArmResult;
  variant: ArmResult;
  retentionLiftPct: number;
  conversationLiftPct: number;
  pValueRetention: number;
  significant: boolean;
  winner: Arm;
  retentionCurve: { day: number; control: number; variant: number }[];
  examples: Example[];
}
