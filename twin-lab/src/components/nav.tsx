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
    <nav className="sticky top-0 z-20 border-b border-white/[0.07] bg-[#0c0a07]/95 px-5 py-3 md:px-8 lg:px-14 xl:px-20">
      <div className="mx-auto flex max-w-[1900px] items-center gap-1">
        <span className="mr-4 font-semibold tracking-tight">
          <span className="bg-gradient-to-r from-amber-100 via-amber-400 to-amber-700 bg-clip-text text-transparent">◑ Retention Lab</span>
        </span>
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm text-stone-400 transition-colors hover:bg-white/5 hover:text-stone-200",
              path === l.href && "bg-white/10 font-medium text-stone-100",
            )}
          >
            {l.label}
          </Link>
        ))}
        <span className="ml-auto hidden truncate pl-4 text-xs text-stone-500 sm:block">simulate users · test notifications · win retention</span>
      </div>
    </nav>
  );
}
