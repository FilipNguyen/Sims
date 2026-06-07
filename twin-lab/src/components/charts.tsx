"use client";
import {
  Area, AreaChart, Bar, BarChart, Line, LineChart, ReferenceLine,
  ResponsiveContainer, XAxis, YAxis, Tooltip, Legend,
} from "recharts";
import type { RetentionPoint, VariantResult, GenerationOutcome } from "@/lib/types";

const COLORS = ["#4f46e5", "#e8590c", "#16a34a", "#9333ea"];

export function DistributionChart({ data, color = "#4f46e5" }: { data: { label: string; count: number }[]; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height={170}>
      <BarChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: -18 }}>
        <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={48} />
        <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
        <Tooltip />
        <Bar dataKey="count" fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function RetentionCurveChart({ data, variants }: { data: RetentionPoint[]; variants: VariantResult[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
        <XAxis dataKey="day" tick={{ fontSize: 11 }} tickFormatter={(d) => `D${d}`} />
        <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
        <Tooltip formatter={(v: number) => `${(v * 100).toFixed(1)}%`} labelFormatter={(d) => `Day ${d}`} />
        <Legend />
        {variants.map((v, i) => (
          <Line key={v.strategyId} type="monotone" dataKey={v.strategyId} name={v.label} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function ImprovementChart({ history }: { history: GenerationOutcome[] }) {
  let best = 0;
  const data = history.map((h) => {
    best = Math.max(best, h.bestScore);
    return { generation: h.generation, best: Number(best.toFixed(4)) };
  });
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
        <XAxis dataKey="generation" tick={{ fontSize: 11 }} tickFormatter={(g) => `gen ${g}`} />
        <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
        <Tooltip />
        <Area type="monotone" dataKey="best" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.15} strokeWidth={2} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function GapChart({ data }: { data: { samples: number; calibrated: number; uncalibrated: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
        <XAxis dataKey="samples" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
        <Tooltip formatter={(v: number) => `${(v * 100).toFixed(2)}%`} />
        <Legend />
        <Line type="monotone" dataKey="uncalibrated" name="Uncalibrated gap" stroke="#e8590c" strokeDasharray="4 4" dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="calibrated" name="Calibrated gap" stroke="#4f46e5" strokeWidth={2} dot={false} isAnimationActive={false} />
        <ReferenceLine y={0} stroke="#d4d4d4" />
      </LineChart>
    </ResponsiveContainer>
  );
}
