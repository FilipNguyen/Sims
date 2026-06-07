import type { Situation } from "./types";

// Specific, emotionally real situations users share with a wellness / mental-health /
// astrology chatbot. The `nudge` is the contextual notification — it references what
// they actually said, instead of a generic "don't break your streak".

export const SITUATIONS: Situation[] = [
  // ---- mental health ----
  {
    key: "breakup", topic: "mental_health", label: "Going through a breakup",
    chatLine: "honestly since the breakup i can't focus on anything",
    nudge: (n) => `Hey ${n} — breakups knock the wind out of you. How are you holding up tonight? I'm right here if you want to talk it through. 💙`,
  },
  {
    key: "panic_interview", topic: "mental_health", label: "Anxious before a big interview",
    chatLine: "i have a huge interview tomorrow and my anxiety is through the roof",
    nudge: (n) => `Big day tomorrow, ${n}. Want to take 90 seconds to settle the nerves together? You've prepared for this — you've got it.`,
  },
  {
    key: "grief_pet", topic: "mental_health", label: "Grieving a pet",
    chatLine: "i had to put my dog down last week and the house feels so empty",
    nudge: (n) => `Thinking of you, ${n}. The quiet is the hardest part. I'm here whenever you want to talk about him.`,
  },
  {
    key: "lonely_move", topic: "mental_health", label: "Lonely after moving cities",
    chatLine: "i moved to a new city and i don't know a single person here",
    nudge: (n) => `New-city quiet hitting hard, ${n}? Want to map out one small way to feel a little less alone this week?`,
  },
  {
    key: "burnout", topic: "mental_health", label: "Burnt out at work",
    chatLine: "i'm so burnt out i can barely get out of bed for work",
    nudge: (n) => `${n}, running on empty is real — not a character flaw. Let's find five minutes today that are just yours.`,
  },
  {
    key: "insomnia", topic: "mental_health", label: "Can't sleep",
    chatLine: "it's 3am again and i still can't switch my brain off",
    nudge: (n) => `Still wired, ${n}? Let's try a 2-minute wind-down — no pressure to sleep, just to soften the edges.`,
  },
  {
    key: "low_mood", topic: "mental_health", label: "Low mood lately",
    chatLine: "everything just feels kind of grey right now",
    nudge: (n) => `Some stretches are just heavy, ${n}. You don't have to fix it today — want to talk for a minute?`,
  },
  {
    key: "social_anxiety", topic: "mental_health", label: "Bailed on plans again",
    chatLine: "i canceled on my friends again because i got too anxious",
    nudge: (n) => `${n}, stepping back when it's too much isn't failing. Want to talk through what felt heavy about tonight?`,
  },

  // ---- wellness ----
  {
    key: "plateau", topic: "wellness", label: "Stuck on a plateau",
    chatLine: "i've been so consistent but the scale just won't move",
    nudge: (n) => `${n}, plateaus are brutal when you're doing everything right. Want to look at what's actually working before changing anything?`,
  },
  {
    key: "fell_off", topic: "wellness", label: "Fell off their routine",
    chatLine: "i completely fell off my routine this whole week",
    nudge: (n) => `Falling off happens to everyone, ${n} — forget the streak. What's one tiny thing we could do just for today?`,
  },
  {
    key: "low_energy", topic: "wellness", label: "Afternoon energy crash",
    chatLine: "i'm dragging by 3pm every single day no matter what",
    nudge: (n) => `That 3pm wall again, ${n}? Let's try one small reset before it hits today.`,
  },
  {
    key: "stress_eating", topic: "wellness", label: "Stress-ate after a rough day",
    chatLine: "i stress-ate the entire day after a brutal meeting",
    nudge: (n) => `Rough day, ${n}? Food and stress get tangled — zero judgment here. Want to talk about the meeting instead?`,
  },

  // ---- astrology ----
  {
    key: "mercury_retro", topic: "astrology", label: "Mercury retrograde anxiety",
    chatLine: "mercury retrograde has my whole life feeling chaotic",
    nudge: (n) => `Mercury's still scrambling things, ${n}. You said decisions feel foggy — want to think one through together?`,
  },
  {
    key: "big_decision", topic: "astrology", label: "Facing a big decision",
    chatLine: "i can't decide whether to take the new job or stay where i am",
    nudge: (n) => `${n}, that job call is a big one. Want to lay out what your gut's actually whispering underneath the noise?`,
  },
  {
    key: "saturn_return", topic: "astrology", label: "Saturn return wobble",
    chatLine: "i'm turning 29 and feel like my whole life is up in the air",
    nudge: (n) => `Saturn-return energy, ${n} — everything feels like it's shifting at once. Want to talk about what you actually want next?`,
  },
  {
    key: "compatibility", topic: "astrology", label: "Unsure about a new person",
    chatLine: "i really like them but i don't know if we're actually compatible",
    nudge: (n) => `Still thinking about them, ${n}? Want to talk through what's pulling you in — and what's quietly holding you back?`,
  },
  {
    key: "feeling_lost", topic: "astrology", label: "Feeling directionless",
    chatLine: "i just feel really lost about my direction in life right now",
    nudge: (n) => `Feeling unmoored is hard, ${n}. Want to find just one small point of clarity for this week?`,
  },
];

const BY_KEY = new Map(SITUATIONS.map((s) => [s.key, s]));
export const getSituation = (key: string): Situation => BY_KEY.get(key)!;
