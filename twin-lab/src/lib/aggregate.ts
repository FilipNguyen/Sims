export interface CountBucket {
  key: string;
  count: number;
}

export function countBy<T>(items: T[], keyFn: (t: T) => string): CountBucket[] {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = keyFn(it);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
}

export interface HistBucket {
  label: string;
  count: number;
}

export function histogram(values: number[], min: number, max: number, bins: number): HistBucket[] {
  const width = (max - min) / bins;
  const out: HistBucket[] = Array.from({ length: bins }, (_, i) => ({
    label: `${Math.round(min + i * width)}–${Math.round(min + (i + 1) * width)}`,
    count: 0,
  }));
  for (const v of values) {
    const idx = Math.min(bins - 1, Math.max(0, Math.floor((v - min) / width)));
    out[idx].count++;
  }
  return out;
}
