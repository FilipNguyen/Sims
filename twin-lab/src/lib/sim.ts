import type { Agent, Arm, Notification, HourFrame, AgentOutcome, ArmResult, AgentViz, Example, TestResult } from "./types";
import { seededRng, clamp01 } from "./rng";
import { mean, twoProportionZTest } from "./stats";
import { controlNotification, variantNotification } from "./notify";
import { activityAt, receptive } from "./activities";

const logistic = (x: number) => 1 / (1 + Math.exp(-x));
const KPIS = ["Re-engagement rate", "Conversations", "Right-time delivery", "Sessions / user"];
const FOLLOWUP_HOUR = 21; // a gentle evening check-in for anyone the app has reached

export function simulateAgent(agent: Agent, notif: Notification, hours: number, salt: string): AgentOutcome {
  const rng = seededRng(agent.id, notif.arm, salt);
  const ctx = notif.contextual ? 1 : 0;

  const frames: HourFrame[] = [];
  const sentiments: number[] = [];
  let reEngaged = false;
  let everOpened = false;
  let conversations = 0;
  let sessions = 0;
  let notifs = 0;
  let rightTimeNotifs = 0;

  for (let hour = 0; hour < hours; hour++) {
    const hod = hour % 24;
    const activity = activityAt(agent, hour);
    const night = hod < 6 || hod >= 22;
    let notified = false;
    let followup = false;
    let opened = false;
    let chatting = false;

    const engage = (open: number, reply: number) => {
      if (rng() < logistic(open)) {
        opened = true;
        everOpened = true;
        reEngaged = true;
        sessions++;
        if (rng() < logistic(reply)) {
          chatting = true;
          conversations++;
          sentiments.push(0.7 + 0.3 * ctx);
        } else {
          sentiments.push(0.45 + 0.2 * ctx);
        }
      }
    };

    if (hod === notif.hourLocal) {
      // the primary nudge — you can only re-engage someone who's reachable; then relevance decides
      notified = true;
      notifs++;
      const free = receptive(agent, hour);
      if (free) rightTimeNotifs++;
      if (free) engage(-0.6 + 1.6 * agent.baseEngagement + 1.8 * ctx * agent.opennessToHelp + 0.9 * ctx, -0.5 + 2.2 * ctx * agent.opennessToHelp + 0.4);
    } else if (ctx && hod === FOLLOWUP_HOUR && everOpened) {
      // the intelligent, timed follow-up — only the contextual app remembers to check back
      notified = true;
      followup = true;
      notifs++;
      const free = receptive(agent, hour);
      if (free) rightTimeNotifs++;
      if (free) engage(-0.1 + 1.4 * agent.baseEngagement + 1.6 * agent.opennessToHelp + 0.6, -0.2 + 2.2 * agent.opennessToHelp);
    }

    // organic phone use during evening leisure (independent of notifications)
    if (!opened && (activity === "leisure" || activity === "winddown") && rng() < 0.16 * agent.baseEngagement) {
      opened = true;
      sessions++;
      chatting = rng() < 0.4;
      if (chatting) conversations++;
    }

    frames.push({ hour, activity, notified, followup, opened, chatting, night });
  }

  return {
    reEngaged,
    opened: everOpened,
    conversations,
    sessions,
    sentiment: sentiments.length ? mean(sentiments) : 0,
    notifs,
    rightTimeNotifs,
    frames,
  };
}

function aggregate(arm: Arm, outs: AgentOutcome[]): ArmResult {
  const totalNotifs = outs.reduce((s, o) => s + o.notifs, 0);
  const rightTime = outs.reduce((s, o) => s + o.rightTimeNotifs, 0);
  return {
    arm,
    n: outs.length,
    reEngageRate: mean(outs.map((o) => (o.reEngaged ? 1 : 0))),
    conversationsPerUser: mean(outs.map((o) => o.conversations)),
    rightTimeRate: totalNotifs ? rightTime / totalNotifs : 0,
    sessionsPerUser: mean(outs.map((o) => o.sessions)),
    openRate: mean(outs.map((o) => (o.opened ? 1 : 0))),
    avgSentiment: mean(outs.map((o) => o.sentiment)),
  };
}

const VIVID = ["breakup", "grief_pet", "mercury_retro", "panic_interview", "saturn_return", "lonely_move", "low_mood", "big_decision"];

function pickExamples(agents: Agent[], cOut: AgentOutcome[], vOut: AgentOutcome[], k = 4): Example[] {
  const order = agents.map((_, i) => i).sort((x, y) => {
    const vivid = (i: number) => { const r = VIVID.indexOf(agents[i].situationKey); return r < 0 ? 99 : r; };
    const contrast = (i: number) => (vOut[i].reEngaged && !cOut[i].reEngaged ? -1 : 0);
    return vivid(x) + contrast(x) - (vivid(y) + contrast(y));
  });
  const seen = new Set<string>();
  const out: Example[] = [];
  for (const i of order) {
    const a = agents[i];
    if (seen.has(a.situationKey)) continue;
    seen.add(a.situationKey);
    out.push({
      id: a.id, name: a.name, topic: a.topic, label: a.label, chatLine: a.chatLine, usagePattern: a.usagePattern,
      control: controlNotification(a), variant: variantNotification(a),
      controlReengaged: cOut[i].reEngaged, variantReengaged: vOut[i].reEngaged, variantReplied: vOut[i].conversations > 0,
    });
    if (out.length >= k) break;
  }
  return out;
}

export interface RunOutput {
  result: TestResult;
  viz: { control: AgentViz[]; variant: AgentViz[] };
}

export function runTest(scenario: string, agents: Agent[], hours: number, salt: string): RunOutput {
  const cOut = agents.map((a) => simulateAgent(a, controlNotification(a), hours, salt));
  const vOut = agents.map((a) => simulateAgent(a, variantNotification(a), hours, salt));

  const control = aggregate("control", cOut);
  const variant = aggregate("variant", vOut);
  const reEngageLiftPct = control.reEngageRate > 0 ? ((variant.reEngageRate - control.reEngageRate) / control.reEngageRate) * 100 : 100;
  const conversationLiftPct = control.conversationsPerUser > 0 ? ((variant.conversationsPerUser - control.conversationsPerUser) / control.conversationsPerUser) * 100 : 100;
  const z = twoProportionZTest(
    vOut.filter((o) => o.reEngaged).length, vOut.length,
    cOut.filter((o) => o.reEngaged).length, cOut.length,
  );

  const engagementByHour = Array.from({ length: hours }, (_, h) => ({
    hour: h,
    control: mean(cOut.map((o) => (o.frames[h].opened ? 1 : 0))),
    variant: mean(vOut.map((o) => (o.frames[h].opened ? 1 : 0))),
  }));

  const toViz = (outs: AgentOutcome[]): AgentViz[] =>
    agents.map((a, i) => ({ id: a.id, name: a.name, topic: a.topic, label: a.label, usagePattern: a.usagePattern, frames: outs[i].frames, reEngaged: outs[i].reEngaged }));

  const result: TestResult = {
    scenario, hours, agentCount: agents.length, kpis: KPIS,
    control, variant, reEngageLiftPct, conversationLiftPct,
    pValueReengage: z.pValue,
    significant: z.pValue < 0.05 && variant.reEngageRate > control.reEngageRate,
    winner: variant.reEngageRate >= control.reEngageRate ? "variant" : "control",
    engagementByHour,
    examples: pickExamples(agents, cOut, vOut),
  };

  return { result, viz: { control: toViz(cOut), variant: toViz(vOut) } };
}
