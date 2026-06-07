import * as React from "react";
import { cn } from "@/lib/ui";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-white/10 bg-white/[0.03] shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl", className)} {...props} />;
}
export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4 pt-4 pb-2", className)} {...props} />;
}
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-sm font-semibold text-zinc-200", className)} {...props} />;
}
export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4 pb-4", className)} {...props} />;
}

const BUTTON_VARIANTS = {
  primary: "bg-[#7c6df2] text-white hover:bg-[#8b7dff] shadow-[0_0_24px_-6px_rgba(124,109,242,0.7)]",
  outline: "border border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10 hover:border-white/20",
  danger: "bg-rose-500/90 text-white hover:bg-rose-500",
} as const;

export function Button({
  className, variant = "primary", ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON_VARIANTS }) {
  return (
    <button
      className={cn(
        "inline-flex h-9 items-center justify-center rounded-xl px-4 text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50",
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-zinc-300", className)} {...props} />;
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn("h-9 rounded-lg border border-white/10 bg-white/5 px-2 text-sm text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#7c6df2]/60 [&>option]:bg-zinc-900", className)}
      {...props}
    />
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-xs font-medium text-zinc-400">
      {label}
      {children}
    </label>
  );
}

export function StatCard({ label, value, hint, accent }: { label: string; value: React.ReactNode; hint?: string; accent?: "up" | "down" }) {
  return (
    <Card>
      <CardBody className="pt-4">
        <div className="text-xs uppercase tracking-wide text-zinc-500">{label}</div>
        <div className={cn("mt-1 text-2xl font-semibold tnum text-zinc-100", accent === "up" && "text-emerald-400", accent === "down" && "text-rose-400")}>{value}</div>
        {hint && <div className="mt-0.5 text-xs text-zinc-500">{hint}</div>}
      </CardBody>
    </Card>
  );
}
