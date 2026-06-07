import type { VariantResult } from "@/lib/types";
import { Badge } from "@/components/ui";
import { cn, pct } from "@/lib/ui";

export function VariantTable({ variants, winnerId }: { variants: VariantResult[]; winnerId?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 text-left text-xs uppercase tracking-wide text-neutral-400">
            <th className="py-2 pr-3 font-medium">Variant</th>
            <th className="px-2 font-medium">n</th>
            <th className="px-2 font-medium">D1</th>
            <th className="px-2 font-medium">D7</th>
            <th className="px-2 font-medium">D30</th>
            <th className="px-2 font-medium">Churn</th>
            <th className="px-2 font-medium">Sessions</th>
            <th className="px-2 font-medium">Eng (min)</th>
            <th className="px-2 font-medium">Score</th>
          </tr>
        </thead>
        <tbody>
          {variants.map((v) => (
            <tr key={v.strategyId} className={cn("border-b border-neutral-100", v.strategyId === winnerId && "bg-emerald-50/60")}>
              <td className="py-2 pr-3 font-medium text-neutral-800">
                {v.label} {v.strategyId === winnerId && <Badge className="ml-1 bg-emerald-100 text-emerald-700">winner</Badge>}
              </td>
              <td className="px-2 tnum text-neutral-600">{v.n}</td>
              <td className="px-2 tnum">{pct(v.d1Retention)}</td>
              <td className="px-2 tnum">{pct(v.d7Retention)}</td>
              <td className="px-2 tnum font-semibold">{pct(v.d30Retention)}</td>
              <td className="px-2 tnum text-rose-600">{pct(v.churnRate)}</td>
              <td className="px-2 tnum">{v.avgSessionsPerUser.toFixed(1)}</td>
              <td className="px-2 tnum">{v.avgEngagementMinutes.toFixed(0)}</td>
              <td className="px-2 tnum font-semibold text-indigo-700">{v.compositeScore.toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
