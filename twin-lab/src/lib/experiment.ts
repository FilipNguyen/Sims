import type {
  Twin, Strategy, JourneyResult, VariantResult, ExperimentResult, RetentionPoint,
} from "./types";
import { hashSeed, clamp } from "./rng";
import { twoProportionZTest, mean } from "./stats";
import { simulateJourney } from "./journey";

export interface CompositeInput {
  d7Retention: number;
  d30Retention: number;
  avgSessionsPerUser: number;
  avgEngagementMinutes: number;
  avgSentiment: number;
}

/** Optimization objective (~0..1): retention-weighted, the product north star. */
export function compositeScore(v: CompositeInput): number {
  return clamp(0, 1,
    0.45 * v.d30Retention +
    0.20 * v.d7Retention +
    0.15 * Math.min(1, v.avgSessionsPerUser / 30) +
    0.12 * Math.min(1, v.avgEngagementMinutes / 120) +
    0.08 * v.avgSentiment,
  );
}

function aggregateVariant(strategy: Strategy, js: JourneyResult[]): VariantResult {
  const d1Retention = mean(js.map((j) => (j.d1 ? 1 : 0)));
  const d7Retention = mean(js.map((j) => (j.d7 ? 1 : 0)));
  const d30Retention = mean(js.map((j) => (j.d30 ? 1 : 0)));
  const avgSessionsPerUser = mean(js.map((j) => j.totalSessions));
  const avgOpensPerUser = mean(js.map((j) => j.totalOpens));
  const avgEngagementMinutes = mean(js.map((j) => j.totalEngagementSeconds / 60));
  const avgSentiment = mean(js.map((j) => j.avgSentiment));
  return {
    strategyId: strategy.id,
    label: strategy.label,
    n: js.length,
    d1Retention,
    d7Retention,
    d30Retention,
    churnRate: 1 - d30Retention,
    avgSessionsPerUser,
    avgOpensPerUser,
    avgEngagementMinutes,
    avgSentiment,
    compositeScore: compositeScore({ d7Retention, d30Retention, avgSessionsPerUser, avgEngagementMinutes, avgSentiment }),
  };
}

function buildRetentionCurve(strategies: Strategy[], byStrategy: Map<string, JourneyResult[]>, days: number): RetentionPoint[] {
  const points: RetentionPoint[] = [];
  for (let day = 1; day <= days; day++) {
    const point: RetentionPoint = { day };
    for (const s of strategies) {
      const js = byStrategy.get(s.id)!;
      point[s.id] = mean(js.map((j) => (j.dailyActive[day - 1] ? 1 : 0)));
    }
    points.push(point);
  }
  return points;
}

export function runExperiment(
  twins: Twin[], strategies: Strategy[], days: number, salt: string,
): ExperimentResult {
  const byStrategy = new Map<string, JourneyResult[]>(strategies.map((s) => [s.id, []]));

  for (const twin of twins) {
    const strategy = strategies[hashSeed(twin.id, salt) % strategies.length]; // randomized assignment
    byStrategy.get(strategy.id)!.push(simulateJourney(twin, strategy, days, salt));
  }

  const variants = strategies.map((s) => aggregateVariant(s, byStrategy.get(s.id)!));
  const controlId = strategies[0].id;
  const control = variants.find((v) => v.strategyId === controlId)!;
  const winner = variants.reduce((a, b) => (b.compositeScore > a.compositeScore ? b : a));

  const wJourneys = byStrategy.get(winner.strategyId)!;
  const cJourneys = byStrategy.get(controlId)!;
  const { pValue } = twoProportionZTest(
    wJourneys.filter((j) => j.d30).length, wJourneys.length,
    cJourneys.filter((j) => j.d30).length, cJourneys.length,
  );
  const isControlWinner = winner.strategyId === controlId;
  const liftPct = isControlWinner ? 0 : control.d30Retention > 0
    ? ((winner.d30Retention - control.d30Retention) / control.d30Retention) * 100
    : null;

  return {
    experimentId: `exp_${salt}`,
    variants,
    winner,
    controlId,
    liftPct,
    pValueD30: pValue,
    significant: !isControlWinner && pValue < 0.05,
    retentionCurve: buildRetentionCurve(strategies, byStrategy, days),
  };
}
