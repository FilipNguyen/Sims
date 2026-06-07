import type { Agent, Arm, Notification, DayFrame, AgentOutcome, ArmResult, AgentViz, Example, TestResult } from "./types";
import { seededRng, clamp01 } from "./rng";
import { mean, twoProportionZTest } from "./stats";
import { controlNotification, variantNotification, PATTERN_HOUR } from "./notify";

const logistic = (x: number) => 1 / (1 + Math.exp(-x));

/** 1 if the send hour matches the user's reachable window, decaying with distance. */
function timingFit(notifHour: number, agent: Agent): number {
  const peak = PATTERN_HOUR[agent.usagePattern];
  const d = Math.abs(notifHour - peak) % 24;
  return Math.max(0, 1 - Math.min(d, 24 - d) / 8);
}

const KPIS = ["Retention", "Return rate", "Conversations started", "Open rate"];

export function simulateAgent(agent: Agent, notif: Notification, days: number, salt: string): AgentOutcome {
  const rng = seededRng(agent.id, notif.arm, salt);
  const ctx = notif.contextual ? 1 : 0;
  const tFit = timingFit(notif.hourLocal, agent);

  let momentum = 0.4 + 0.3 * agent.baseEngagement;
  let fatigue = 0;
  let active = true;
  let activeDays = 0;
  let conversations = 0;
  let everOpened = false;
  let everReplied = false;
  const frames: DayFrame[] = [];
  const sentiments: number[] = [];

  for (let day = 1; day <= days; day++) {
    if (!active) {
      frames.push({ notified: false, opened: false, replied: false, engaged: false, active: false });
      continue;
    }

    const notified = day % 2 === 1; // every other day
    let opened = false;
    let replied = false;

    if (notified) {
      const openLogit =
        -0.6 + 1.8 * agent.baseEngagement + 1.6 * ctx * agent.opennessToHelp + 1.3 * tFit + 0.8 * momentum - 1.5 * fatigue;
      if (rng() < logistic(openLogit)) {
        opened = true;
        everOpened = true;
        // a contextual message that lands is far more likely to spark a real conversation
        const replyLogit = -0.9 + 2.4 * ctx * agent.opennessToHelp + 0.6 * momentum - 0.6 * (1 - tFit);
        if (rng() < logistic(replyLogit)) {
          replied = true;
          everReplied = true;
          conversations++;
          sentiments.push(0.7 + 0.3 * ctx);
        } else {
          sentiments.push(0.4 + 0.2 * ctx);
        }
        fatigue = Math.max(0, fatigue - 0.1 * fatigue);
        momentum = clamp01(momentum + (0.05 + 0.1 * ctx) * (1 - momentum));
      } else {
        // an ignored, irrelevant ping annoys more than a thoughtful one
        fatigue = clamp01(fatigue + 0.12 * (1 - 0.5 * ctx));
      }
    }

    let organic = false;
    if (!opened && rng() < clamp01(agent.baseEngagement * 0.45 * (0.5 + 0.5 * momentum) * (1 - 0.4 * fatigue))) {
      organic = true;
    }

    const engaged = opened || organic;
    if (engaged) {
      activeDays++;
      momentum = clamp01(momentum + 0.03 * (1 - momentum));
    } else {
      momentum = clamp01(momentum - 0.06 * momentum);
    }

    const churn = logistic(-2.7 + 2.0 * agent.churnRisk + 1.8 * fatigue - 1.7 * momentum - 0.8 * ctx);
    if (rng() < churn) active = false;

    frames.push({ notified, opened, replied, engaged, active });
  }

  return {
    retained: frames[days - 1].active,
    activeDays,
    opened: everOpened,
    replied: everReplied,
    conversations,
    sentiment: sentiments.length ? mean(sentiments) : 0,
    frames,
  };
}

function aggregate(arm: Arm, outs: AgentOutcome[], days: number): ArmResult {
  return {
    arm,
    n: outs.length,
    retention: mean(outs.map((o) => (o.retained ? 1 : 0))),
    returnRate: mean(outs.map((o) => o.activeDays / days)),
    conversationsPerUser: mean(outs.map((o) => o.conversations)),
    openRate: mean(outs.map((o) => (o.opened ? 1 : 0))),
    avgSentiment: mean(outs.map((o) => o.sentiment)),
  };
}

const VIVID = ["breakup", "grief_pet", "mercury_retro", "panic_interview", "saturn_return", "lonely_move", "low_mood", "big_decision"];

function pickExamples(agents: Agent[], cOut: AgentOutcome[], vOut: AgentOutcome[], k = 4): Example[] {
  const order = agents.map((_, i) => i).sort((x, y) => {
    const vivid = (i: number) => { const r = VIVID.indexOf(agents[i].situationKey); return r < 0 ? 99 : r; };
    const contrast = (i: number) => (vOut[i].retained && !cOut[i].retained ? -1 : 0) + (vOut[i].replied ? -0.5 : 0);
    return vivid(x) + contrast(x) - (vivid(y) + contrast(y));
  });
  const seen = new Set<string>();
  const out: Example[] = [];
  for (const i of order) {
    const a = agents[i];
    if (seen.has(a.situationKey)) continue;
    seen.add(a.situationKey);
    out.push({
      name: a.name, topic: a.topic, label: a.label, chatLine: a.chatLine, usagePattern: a.usagePattern,
      control: controlNotification(a), variant: variantNotification(a),
      controlRetained: cOut[i].retained, variantRetained: vOut[i].retained, variantReplied: vOut[i].replied,
    });
    if (out.length >= k) break;
  }
  return out;
}

export interface RunOutput {
  result: TestResult;
  viz: { control: AgentViz[]; variant: AgentViz[] };
}

export function runTest(scenario: string, agents: Agent[], days: number, salt: string): RunOutput {
  const cOut: AgentOutcome[] = [];
  const vOut: AgentOutcome[] = [];
  for (const a of agents) {
    cOut.push(simulateAgent(a, controlNotification(a), days, salt));
    vOut.push(simulateAgent(a, variantNotification(a), days, salt));
  }

  const control = aggregate("control", cOut, days);
  const variant = aggregate("variant", vOut, days);
  const retentionLiftPct = control.retention > 0 ? ((variant.retention - control.retention) / control.retention) * 100 : 0;
  const conversationLiftPct = control.conversationsPerUser > 0
    ? ((variant.conversationsPerUser - control.conversationsPerUser) / control.conversationsPerUser) * 100
    : 100;
  const z = twoProportionZTest(
    vOut.filter((o) => o.retained).length, vOut.length,
    cOut.filter((o) => o.retained).length, cOut.length,
  );

  const retentionCurve = Array.from({ length: days }, (_, d) => ({
    day: d + 1,
    control: mean(cOut.map((o) => (o.frames[d].active ? 1 : 0))),
    variant: mean(vOut.map((o) => (o.frames[d].active ? 1 : 0))),
  }));

  const toViz = (arm: Arm, outs: AgentOutcome[]): AgentViz[] =>
    agents.map((a, i) => ({ id: a.id, name: a.name, topic: a.topic, label: a.label, usagePattern: a.usagePattern, frames: outs[i].frames, retained: outs[i].retained }));

  const result: TestResult = {
    scenario, days, agentCount: agents.length, kpis: KPIS,
    control, variant, retentionLiftPct, conversationLiftPct,
    pValueRetention: z.pValue,
    significant: z.pValue < 0.05 && variant.retention > control.retention,
    winner: variant.retention >= control.retention ? "variant" : "control",
    retentionCurve,
    examples: pickExamples(agents, cOut, vOut),
  };

  return { result, viz: { control: toViz("control", cOut), variant: toViz("variant", vOut) } };
}
