# DESIGN.md — Retention Lab

> A plain-text design system (Google Stitch "DESIGN.md" pattern). AI agents read this to keep the UI consistent and on-brand. Target feel: **modern, calm, slightly futuristic SaaS** — think Linear × Vercel × a wellness app.

## Product framing
This is a **retention lab**. The narrative everywhere: *simulate your real users → design a smarter (dynamic, contextual, well-timed) notification → A/B it for retention.* Notifications are one tool; **retention is the north star**. Copy should always tie a feature back to retention.

## Brand & tone
- Name: **Retention Lab**, wordmark uses a left-to-right indigo→violet gradient.
- Voice: confident, concise, human. No hype words. Lowercase, intimate user quotes.

## Color tokens
- Background: `#fafafa` (light). Surfaces: white. Hairline borders `neutral-200`.
- Primary: indigo `#4f46e5`; secondary accent: violet `#7c3aed`. Signature gradient: `from-indigo-600 to-violet-500`.
- Semantic: success/retained `emerald-600`, warning/control `orange-500`, danger/churn `rose-600`.
- Future pass: optional dark mode (`#0b0b12` bg, glass surfaces `white/5`, gradient glow accents).

## Type
- System sans. Headings: semibold, tight tracking. Metrics: `tabular-nums`.
- Sizes: page h1 `text-2xl`, card titles `text-sm font-semibold`, body `text-sm`, meta `text-xs text-neutral-500`.

## Components
- **Card**: `rounded-xl border border-neutral-200 bg-white shadow-sm`. Hover-interactive cards lift to `border-indigo-300`.
- **Button**: primary = indigo solid; outline = neutral; danger = rose. Height 36px, `rounded-md`, medium weight.
- **Badge**: pill, `bg-neutral-100 text-neutral-700`; tinted variants for topic/status.
- **KPI compare**: variant value large in indigo, control small in orange, green lift below.
- **Stepper chips**: rounded-full tinted chips for the 1·2·3 flow.

## Motion
- Charts render without mount animation (instant, deterministic).
- Sprites/cells use subtle CSS (pop, gentle bob); no jarring movement.

## Signature surfaces
- **Life-cell grid**: each agent in a square "window" tinted by current activity, with day/night overlay, a notification toast, and a chat bubble. This is the hero — keep it legible and calm, not busy.
- **Agent identity modal**: leads with a gradient "data fed into this agent" panel (messages / facts / months), then identity, relationships, family, saved facts, and full chat history.

## Rules
- Every screen answers: *how does this help retention?*
- Prefer one accent color per chart series. Avoid rainbow defaults.
- Keep density high but breathable; generous within cards, tight between meta.
