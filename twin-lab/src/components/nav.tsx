"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/ui";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/cohort", label: "Cohort" },
  { href: "/notifications", label: "Notifications" },
  { href: "/experiments", label: "Experiments" },
  { href: "/campaign", label: "Campaign" },
  { href: "/calibration", label: "Calibration" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="sticky top-0 z-10 flex items-center gap-1 border-b border-neutral-200 bg-white/80 px-6 py-3 backdrop-blur">
      <span className="mr-4 font-semibold tracking-tight text-indigo-700">◑ Twin Lab</span>
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100",
            path === l.href && "bg-neutral-100 font-medium text-neutral-900",
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
