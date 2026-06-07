import * as React from "react";
import { cn } from "@/lib/ui";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border border-neutral-200 bg-white shadow-sm", className)} {...props} />;
}
export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4 pt-4 pb-2", className)} {...props} />;
}
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-sm font-semibold text-neutral-700", className)} {...props} />;
}
export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4 pb-4", className)} {...props} />;
}

const BUTTON_VARIANTS = {
  primary: "bg-indigo-600 text-white hover:bg-indigo-700",
  outline: "border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100",
  danger: "bg-rose-600 text-white hover:bg-rose-700",
} as const;

export function Button({
  className, variant = "primary", ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON_VARIANTS }) {
  return (
    <button
      className={cn(
        "inline-flex h-9 items-center justify-center rounded-md px-3.5 text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none",
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700", className)} {...props} />;
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn("h-9 rounded-md border border-neutral-300 bg-white px-2 text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-indigo-500", className)}
      {...props}
    />
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-xs font-medium text-neutral-600">
      {label}
      {children}
    </label>
  );
}

export function StatCard({ label, value, hint, accent }: { label: string; value: React.ReactNode; hint?: string; accent?: "up" | "down" }) {
  return (
    <Card>
      <CardBody className="pt-4">
        <div className="text-xs uppercase tracking-wide text-neutral-500">{label}</div>
        <div className={cn("mt-1 text-2xl font-semibold tnum", accent === "up" && "text-emerald-600", accent === "down" && "text-rose-600")}>{value}</div>
        {hint && <div className="mt-0.5 text-xs text-neutral-500">{hint}</div>}
      </CardBody>
    </Card>
  );
}
