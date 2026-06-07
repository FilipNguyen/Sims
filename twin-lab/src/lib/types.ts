// Scenario-driven domain: agents on a wellness / mental-health / astrology chatbot,
// each with a SPECIFIC recent situation and a realistic 48-hour daily routine.

export type Topic = "mental_health" | "wellness" | "astrology";
export type UsagePattern = "morning" | "midday" | "evening" | "late_night";
export type Arm = "control" | "variant";

/** A specific, non-generic situation a user shared in chat. */
export interface Situation {
  key: string;
  topic: Topic;
  label: string;
  chatLine: string;
  nudge: (name: string) => string;
}

export interface ChatTurn {
  who: "user" | "bot";
  text: string;
}

export type RelStatus = "single" | "dating" | "broke up" | "it's complicated" | "married";

/** The intimate, identity-level data the app has accumulated on a user. */
export interface Profile {
  hometown: string;
  livesIn: string;
  occupation: string;
  sign: string;
  relationship: { status: RelStatus; partner?: string };
  bestFriend: string;
  family: string;
  savedFacts: string[];
  monthsOnApp: number;
  messagesSaved: number;
}

export interface Agent {
  id: string;
  name: string;
  age: number;
  topic: Topic;
  situationKey: string;
  label: string;
  chatLine: string;
  usagePattern: UsagePattern;
  baseEngagement: number;
  churnRisk: number;
  opennessToHelp: number;
  profile: Profile;
  conversation: ChatTurn[];
}

export interface Notification {
  arm: Arm;
  title: string;
  body: string;
  hourLocal: number;
  contextual: boolean;
}

/** What an agent is doing during a given hour — a realistic day in the life. */
export type Activity =
  | "sleep" | "shower" | "breakfast" | "commute" | "work" | "lunch"
  | "gym" | "errand" | "cooking" | "social" | "leisure" | "winddown";

/** One simulated hour for one agent — drives the life-cell animation. */
export interface HourFrame {
  hour: number;       // 0..47
  activity: Activity;
  notified: boolean;  // a notification was delivered this hour
  followup: boolean;  // this notification is a timed follow-up ("how did it go?")
  opened: boolean;    // they opened the app
  chatting: boolean;  // they're in a back-and-forth with the app
  night: boolean;     // night-time (for the day/night tint)
}

export interface AgentOutcome {
  reEngaged: boolean; // a notification successfully pulled them back
  opened: boolean;
  conversations: number;
  sessions: number;
  sentiment: number;
  notifs: number;
  rightTimeNotifs: number; // delivered while they were receptive
  frames: HourFrame[];
}

export interface AgentViz {
  id: string;
  name: string;
  topic: Topic;
  label: string;
  usagePattern: UsagePattern;
  frames: HourFrame[];
  reEngaged: boolean;
}

export interface ArmResult {
  arm: Arm;
  n: number;
  reEngageRate: number;       // % pulled back by a notification
  conversationsPerUser: number;
  rightTimeRate: number;      // % of notifications delivered at a receptive moment
  sessionsPerUser: number;
  openRate: number;
  avgSentiment: number;
}

export interface Example {
  id: string;
  name: string;
  topic: Topic;
  label: string;
  chatLine: string;
  usagePattern: UsagePattern;
  control: Notification;
  variant: Notification;
  controlReengaged: boolean;
  variantReengaged: boolean;
  variantReplied: boolean;
  aiWritten?: boolean;
}

export interface TestResult {
  scenario: string;
  hours: number;
  agentCount: number;
  kpis: string[];
  control: ArmResult;
  variant: ArmResult;
  reEngageLiftPct: number;
  conversationLiftPct: number;
  pValueReengage: number;
  significant: boolean;
  winner: Arm;
  engagementByHour: { hour: number; control: number; variant: number }[];
  examples: Example[];
}
