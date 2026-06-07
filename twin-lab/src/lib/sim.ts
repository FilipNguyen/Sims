import type { Agent, Arm, Notification, HourFrame, AgentOutcome, ArmResult, AgentViz, Example, TestResult } from "./types";
import { seededRng, clamp01, clamp } from "./rng";
import { mean, twoProportionZTest } from "./stats";
import { controlNotification, variantNotification } from "./notify";
import { activityAt, receptivity } from "./activities";

const KPIS = ["Re-engagement rate", "Conversations", "Right-time delivery", "Sessions / user"];
const FOLLOWUP_HOUR = 21; // a gentle evening check-in for anyone the app has reached

/**
 * One agent's 48 hours under a notification strategy. Behaviour is stochastic and emerges from the
 * agent's own engagement / openness / churn-risk, so the aggregate metrics land in believable ranges
 * (push open-rates are low; timing is good-but-imperfect; over-notifying causes fatigue; some users
 * drift away no matter what). Re-engagement here means "a notification actually pulled them back."
 */
export function simulateAgent(agent: Agent, notif: Notification, hours: number, salt: string): AgentOutcome {
  const rng = seededRng(agent.id, notif.arm, salt);
  const ctx = notif.contextual;
  const eng = agent.baseEngagement;
  const open = agent.opennessToHelp;
  const churn = agent.churnRisk;

  const frames: HourFrame[] = [];
  const sentiments: number[] = [];
  let reEngaged = false;   // a notification successfully pulled them back at least once
  let everOpened = false;  // opened the app at all (notification or organic)
  let conversations = 0;
  let sessions = 0;
  let notifs = 0;
  let rightTimeNotifs = 0;
  let fatigue = 0;         // accumulated annoyance — too many/badly-timed pings and they tune out

  // A notification fires this hour. Returns whether it landed well, was opened, and led to a chat.
  const deliver = (hour: number, isFollowup: boolean) => {
    notifs++;
    // Delivery timing: the smart system aims for a receptive moment (good, not perfect); the generic
    // blast just fires at 9am and lands well only for whoever happens to be free then.
    const well = ctx
      ? rng() < clamp(0.5, 0.86, 0.62 + 0.18 * open + 0.08 * eng)
      : rng() < receptivity(agent, hour);
    if (well) rightTimeNotifs++;

    // Per-notification open probability — push opens are low; contextual + well-timed does best.
    let p = ctx ? (well ? 0.37 : 0.05) : (well ? 0.18 : 0.04);
    if (isFollowup) p += 0.06;          // a softer re-touch on someone already warm
    p += 0.24 * (eng - 0.5);            // engaged users open more
    if (ctx) p += 0.16 * (open - 0.5);  // open-to-help users respond to relevance
    p *= Math.max(0.18, 1 - fatigue);   // notification fatigue suppresses opens
    p *= 1 - 0.5 * churn;               // churn-risk users are already drifting

    let opened = false;
    let chatting = false;
    if (rng() < clamp01(p)) {
      opened = true;
      everOpened = true;
      reEngaged = true;
      sessions++;
      let rp = ctx ? 0.48 + 0.3 * (open - 0.5) : 0.2; // reply rate once they're in the app
      rp += 0.16 * (eng - 0.5);
      if (rng() < clamp01(rp)) { chatting = true; conversations++; sentiments.push(0.72 + (ctx ? 0.22 : 0)); }
      else sentiments.push(0.46 + (ctx ? 0.18 : 0));
    }
    // Fatigue: generic & mistimed pings annoy fastest; churn-prone users tire sooner.
    fatigue = clamp01(fatigue + (ctx ? 0.05 : 0.13) + (well ? 0 : 0.05) + 0.08 * churn);
    return { opened, chatting, isFollowup };
  };

  for (let hour = 0; hour < hours; hour++) {
    const hod = hour % 24;
    const activity = activityAt(agent, hour);
    const night = hod < 6 || hod >= 22;
    let notified = false;
    let followup = false;
    let opened = false;
    let chatting = false;

    if (hod === notif.hourLocal) {
      const r = deliver(hour, false);
      notified = true; opened = r.opened; chatting = r.chatting;
    } else if (ctx && hod === FOLLOWUP_HOUR && everOpened) {
      const r = deliver(hour, true);
      notified = true; followup = true; opened = r.opened; chatting = r.chatting;
    }

    // Organic usage — engaged people open the app on their own in the evening, no nudge needed.
    // This is identical pressure on both arms, so it doesn't bias the A/B; it just adds a realistic floor.
    if (!opened && (activity === "leisure" || activity === "winddown" || activity === "social")) {
      const op = 0.13 * (0.6 + eng) * (1 - 0.45 * churn);
      if (rng() < op) {
        opened = true; everOpened = true; sessions++;
        if (rng() < 0.34) { chatting = true; conversations++; }
      }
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
