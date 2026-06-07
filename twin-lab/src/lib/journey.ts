import type { Twin, Strategy, JourneyResult } from "./types";
import { seededRng, clamp01 } from "./rng";
import { buildSendHour, computeTimingFit } from "./timing";
import { openProbability, organicOpenProbability, churnProbability, toneFit, relevanceOf } from "./reaction";

/**
 * Simulate one twin's lived experience over `days` under a strategy.
 *
 * Each day: maybe send a notification (per cadence) → open? Otherwise an organic
 * session? A *good* notification (right time, right tone, relevant) builds more
 * momentum; ignored or over-frequent pushes build fatigue. Momentum, fatigue, and
 * recency drive a daily churn hazard. Aggregated over a cohort this yields real
 * retention curves — and over-notifying backfires, exactly as in production.
 */
export function simulateJourney(twin: Twin, strategy: Strategy, days: number, salt: string): JourneyResult {
  const rng = seededRng(twin.id, strategy.id, salt);
  const sendHour = buildSendHour(strategy, twin);

  // Notification quality for this twin+strategy (timing × tone × relevance), constant across days.
  const openQuality = (computeTimingFit(sendHour, twin) + toneFit(strategy.tone, twin.emotionalState) + relevanceOf(strategy)) / 3;
  // How much more frequent than the user tolerates (0 = fine, →1 = far too often).
  const overCadence = clamp01((twin.preferredCadenceDays - strategy.cadenceDays) / 3);

  let momentum = clamp01(0.45 + 0.3 * twin.traits.engagementPropensity);
  let fatigue = 0;
  let streak = twin.usage.currentStreak;
  let daysSinceEngage = twin.usage.lastActiveDaysAgo;
  let active = true;
  let churnedOnDay: number | null = null;

  const dailyActive: boolean[] = [];
  const sentiments: number[] = [];
  let totalSessions = 0;
  let totalOpens = 0;
  let totalEngagementSeconds = 0;

  for (let day = 1; day <= days; day++) {
    if (!active) {
      dailyActive.push(false);
      continue;
    }

    const notified = strategy.cadenceDays <= 1 || day % strategy.cadenceDays === 0;
    let opened = false;
    let engSeconds = 0;
    let gain = 0;

    if (notified) {
      if (rng() < openProbability(twin, strategy, sendHour, momentum, fatigue)) {
        opened = true;
        totalOpens++;
        gain = 0.06 + 0.16 * openQuality; // great notifications build more momentum
        engSeconds += Math.round((15 + 170 * openQuality * twin.traits.engagementPropensity) * (0.6 + 0.8 * rng()));
        sentiments.push(clamp01(0.3 + 0.6 * openQuality + 0.1 * twin.traits.positivityBaseline));
        fatigue = Math.max(0, fatigue - 0.1 * fatigue);
      }
      // Annoyance of frequency accrues on every send (worse when over-cadenced), extra if ignored.
      fatigue = clamp01(fatigue + twin.traits.notificationFatigueRate * (0.18 * overCadence + (opened ? 0 : 0.12)));
    } else {
      fatigue = Math.max(0, fatigue - 0.05 * fatigue); // recover on quiet days
    }

    let organic = false;
    if (!opened && rng() < organicOpenProbability(twin, momentum, fatigue)) {
      organic = true;
      gain = Math.max(gain, 0.05);
      engSeconds += Math.round(25 + 110 * twin.traits.engagementPropensity * rng());
    }

    const engaged = opened || organic;
    if (engaged) {
      totalSessions++;
      streak++;
      daysSinceEngage = 0;
      momentum = clamp01(momentum + gain * (1 - momentum));
    } else {
      streak = 0;
      daysSinceEngage++;
      momentum = clamp01(momentum - 0.05 * momentum);
    }
    totalEngagementSeconds += engSeconds;

    if (rng() < churnProbability(twin, momentum, fatigue, daysSinceEngage, streak)) {
      active = false;
      churnedOnDay = day;
    }
    dailyActive.push(active);
  }

  const at = (d: number) => (d <= dailyActive.length ? dailyActive[d - 1] : dailyActive[dailyActive.length - 1]);

  return {
    twinId: twin.id,
    strategyId: strategy.id,
    days,
    dailyActive,
    churnedOnDay,
    retainedDays: dailyActive.filter(Boolean).length,
    d1: at(1),
    d7: at(7),
    d30: at(30),
    totalSessions,
    totalOpens,
    totalEngagementSeconds,
    avgSentiment: sentiments.length ? sentiments.reduce((s, x) => s + x, 0) / sentiments.length : 0,
  };
}
