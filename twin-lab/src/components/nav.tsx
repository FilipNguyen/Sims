"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/ui";

const LINKS = [
  { href: "/", label: "Simulator" },
  { href: "/agents", label: "Agents" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="sticky top-0 z-20 flex items-center gap-1 border-b border-neutral-200 bg-white/85 px-6 py-3 backdrop-blur">
      <span className="mr-4 font-semibold tracking-tight">
        <span className="bg-gradient-to-r from-indigo-600 to-violet-500 bg-clip-text text-transparent">◑ Retention Lab</span>
      </span>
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
      <span className="ml-auto text-xs text-neutral-400">simulate users · test notifications · win retention</span>
    </nav>
  );
}
