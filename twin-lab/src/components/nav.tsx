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
    <nav className="sticky top-0 z-20 flex items-center gap-1 border-b border-white/10 bg-[#08090c]/70 px-6 py-3 backdrop-blur-xl">
      <span className="mr-4 font-semibold tracking-tight">
        <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-orange-400 bg-clip-text text-transparent">◑ Retention Lab</span>
      </span>
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={cn(
            "rounded-lg px-3 py-1.5 text-sm text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
            path === l.href && "bg-white/10 font-medium text-zinc-100",
          )}
        >
          {l.label}
        </Link>
      ))}
      <span className="ml-auto text-xs text-zinc-500">simulate users · test notifications · win retention</span>
    </nav>
  );
}
