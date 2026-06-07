"use client";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend } from "recharts";

export function RetentionCurve({ data }: { data: { day: number; control: number; variant: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
        <XAxis dataKey="day" tick={{ fontSize: 11 }} tickFormatter={(d) => `D${d}`} />
        <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
        <Tooltip formatter={(v: number) => `${(v * 100).toFixed(0)}%`} labelFormatter={(d) => `Day ${d}`} />
        <Legend />
        <Line type="monotone" dataKey="variant" name="Contextual (Variant)" stroke="#4f46e5" strokeWidth={2.5} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="control" name="Generic (Control)" stroke="#e8590c" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
