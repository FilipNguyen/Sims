import type { Twin } from "@/lib/types";
import { Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { cn } from "@/lib/ui";

function Meter({ label, value, color = "bg-indigo-500" }: { label: string; value: number; color?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-32 shrink-0 text-neutral-500">{label}</span>
      <div className="h-1.5 flex-1 rounded-full bg-neutral-100">
        <div className={cn("h-full rounded-full", color)} style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
      <span className="w-7 text-right tnum text-neutral-600">{Math.round(value * 100)}</span>
    </div>
  );
}

export function TwinCard({ twin }: { twin: Twin }) {
  const b = twin.bigFive;
  return (
    <Card>
      <CardHeader>
        <div className="text-sm font-semibold text-neutral-800">
          {twin.age}y {twin.gender} · {twin.nationality} · {twin.occupation}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1">
          <Badge className="bg-indigo-50 text-indigo-700">{twin.lifeContext.replace("_", " ")}</Badge>
          <Badge>{twin.primaryMotivation.replace("_", " ")}</Badge>
          <Badge className="bg-amber-50 text-amber-700">{twin.primaryProblem.replace("_", " ")}</Badge>
          <Badge className="bg-rose-50 text-rose-700">{twin.emotionalState}</Badge>
        </div>
      </CardHeader>
      <CardBody className="space-y-3">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Personality (OCEAN)</div>
          <Meter label="Openness" value={b.openness} color="bg-sky-500" />
          <Meter label="Conscientiousness" value={b.conscientiousness} color="bg-emerald-500" />
          <Meter label="Extraversion" value={b.extraversion} color="bg-amber-500" />
          <Meter label="Agreeableness" value={b.agreeableness} color="bg-teal-500" />
          <Meter label="Neuroticism" value={b.neuroticism} color="bg-rose-500" />
        </div>
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Behavior</div>
          <Meter label="Engagement" value={twin.traits.engagementPropensity} />
          <Meter label="Churn risk" value={twin.traits.churnRisk} color="bg-rose-500" />
          <Meter label="Notif. fatigue" value={twin.traits.notificationFatigueRate} color="bg-orange-500" />
          <Meter label="Intrinsic motiv." value={twin.traits.intrinsicMotivation} color="bg-emerald-500" />
        </div>
        <div className="text-xs text-neutral-500">
          Active {twin.activeWindow.startHour}:00–{twin.activeWindow.endHour}:00 · prefers <b>{twin.preferredTone}</b> · nudge every {twin.preferredCadenceDays}d
        </div>
        <div className="space-y-1 border-t border-neutral-100 pt-2 text-xs">
          {twin.conversation.map((t, i) => (
            <div key={i} className={t.role === "user" ? "text-neutral-800" : "text-neutral-400"}>
              <span className="font-medium">{t.role === "user" ? "User" : "Coach"}:</span> {t.text}
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
