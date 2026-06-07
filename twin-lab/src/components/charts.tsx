"use client";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend } from "recharts";

export function EngagementCurve({ data }: { data: { hour: number; control: number; variant: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
        <XAxis dataKey="hour" tick={{ fontSize: 11 }} interval={5} tickFormatter={(h) => `${h % 24}:00`} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
        <Tooltip formatter={(v: number) => `${(v * 100).toFixed(0)}%`} labelFormatter={(h) => `${Math.floor(h / 24) + 1}d ${h % 24}:00`} />
        <Legend />
        <Line type="monotone" dataKey="variant" name="Contextual (right time)" stroke="#4f46e5" strokeWidth={2.5} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="control" name="Generic (9am)" stroke="#e8590c" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
