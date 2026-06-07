import type { Twin, Strategy, CampaignState, GenerationOutcome } from "./types";
import { runExperiment } from "./experiment";
import { proposeNextGeneration } from "./optimizer";

export function newCampaign(id: string, seeds: Strategy[]): CampaignState {
  return { id, generation: 0, strategies: seeds, history: [], running: false };
}

export function runGeneration(
  state: CampaignState, cohort: Twin[], days: number, salt: string,
): { state: CampaignState; outcome: GenerationOutcome } {
  const experiment = runExperiment(cohort, state.strategies, days, `${salt}_g${state.generation}`);
  const best = experiment.winner!;
  const outcome: GenerationOutcome = {
    generation: state.generation,
    bestStrategyId: best.strategyId,
    bestLabel: best.label,
    bestScore: best.compositeScore,
    experiment,
  };
  const nextStrategies = proposeNextGeneration(state.strategies, experiment.variants, state.generation + 1, salt);
  return {
    state: { ...state, generation: state.generation + 1, strategies: nextStrategies, history: [...state.history, outcome] },
    outcome,
  };
}
