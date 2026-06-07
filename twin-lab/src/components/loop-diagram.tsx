import { ArrowRight, RotateCw } from "lucide-react";

const STEPS = [
  { k: "Real signal", d: "chatbot profiles" },
  { k: "Digital twins", d: "granular personality" },
  { k: "Simulate 30d", d: "retention + behavior" },
  { k: "A/B + optimize", d: "evolve the winner" },
  { k: "Calibrate", d: "shrink sim↔real gap" },
];

export function LoopDiagram() {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-white p-4">
      {STEPS.map((s, i) => (
        <div key={s.k} className="flex items-center gap-2">
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
            <div className="text-sm font-medium text-neutral-800">{s.k}</div>
            <div className="text-xs text-neutral-500">{s.d}</div>
          </div>
          {i < STEPS.length - 1 && <ArrowRight className="h-4 w-4 text-neutral-400" />}
        </div>
      ))}
      <div className="ml-1 flex items-center gap-1 text-xs font-medium text-indigo-600">
        <RotateCw className="h-4 w-4" /> loops continuously
      </div>
    </div>
  );
}
