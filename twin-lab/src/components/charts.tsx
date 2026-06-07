"use client";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend } from "recharts";

const AXIS = { fontSize: 11, fill: "#b3a892" };

export function EngagementCurve({ data }: { data: { hour: number; control: number; variant: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
        <XAxis dataKey="hour" tick={AXIS} interval={5} tickFormatter={(h) => `${h % 24}:00`} stroke="#ffffff20" />
        <YAxis tick={AXIS} tickFormatter={(v) => `${Math.round(v * 100)}%`} stroke="#ffffff20" />
        <Tooltip
          formatter={(v: number) => `${(v * 100).toFixed(0)}%`}
          labelFormatter={(h) => `${Math.floor(h / 24) + 1}d ${h % 24}:00`}
          contentStyle={{ background: "#111118", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, color: "#e9eaee" }}
        />
        <Legend wrapperStyle={{ color: "#b3a892", fontSize: 12 }} />
        <Line type="monotone" dataKey="variant" name="Contextual (right time)" stroke="#d9a441" strokeWidth={2.5} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="control" name="Generic (9am)" stroke="#9a8f7d" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
