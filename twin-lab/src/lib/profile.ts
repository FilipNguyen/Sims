import type { Agent, Profile, ChatTurn, RelStatus } from "./types";
import { pick, weightedPick, type RNG } from "./rng";

const CITIES = ["Lagos", "Manchester", "Austin, TX", "Berlin", "São Paulo", "Mumbai", "Osaka", "Lyon", "Melbourne", "Mexico City", "Chicago", "Toronto", "Lisbon", "Seoul", "Nairobi", "Glasgow", "Denver", "Rotterdam"];
const OCCUPATIONS = ["nurse", "graphic designer", "barista", "software engineer", "teacher", "grad student", "nanny", "account manager", "freelance writer", "line cook", "physical therapist", "junior lawyer", "retail manager", "social worker", "UX researcher", "bartender"];
const ZODIAC = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const NAMES = ["Maya", "Sam", "Lena", "Theo", "Aisha", "Noah", "Priya", "Marcus", "Elena", "Jay", "Sofia", "Daniel", "Nina", "Omar", "Grace", "Leo", "Hana", "Ravi", "Chloe", "Ben", "Zara", "Kai", "Ivy", "Tom", "Mara", "Felix", "Nadia", "Eli", "Rosa", "Dev"];
const FAMILIES = [
  "parents divorced when they were 13 — still the family messenger",
  "very close with their mom; lost their dad two years ago",
  "only child of immigrant parents who 'don't believe in therapy'",
  "eldest of four — everyone leans on them",
  "raised mostly by their grandmother",
  "parents still married but emotionally distant",
  "estranged from their father; close with a younger sibling",
  "just became an aunt/uncle and it stirred a lot up",
];
const FACTS = [
  "journals every night before bed", "training for their first half-marathon", "terrified of flying",
  "vegetarian for six years", "plays piano to decompress", "has a rescue dog named Biscuit",
  "in and out of therapy since college", "sober for 14 months", "dreams of moving abroad",
  "closest to their younger sister", "runs a small Etsy shop on weekends", "former competitive swimmer",
  "learning to set boundaries", "grew up religious, now figuring it out", "recently diagnosed with ADHD",
  "keeps a gratitude list most mornings", "scared of ending up like their parents", "wants kids 'someday, maybe'",
  "hates small talk", "most creative late at night", "a recovering people-pleaser", "secretly writes poetry",
];

const SITUATION_REVEALS: Record<string, string[]> = {
  breakup: ["{p} and i were together almost three years. i really thought that was it.", "{f} keeps telling me to get back out there but i'm nowhere near ready.", "the worst part is the nights — my brain just replays everything."],
  panic_interview: ["it's at a place i've wanted to work for years. if i blow this i don't know.", "i told {f} i'd be fine but honestly my hands won't stop shaking.", "i keep imagining freezing up in front of everyone."],
  grief_pet: ["i had him for twelve years. the house is so loud without him.", "{f} offered to come over but i can't stop crying.", "i keep reaching for his leash out of habit."],
  lonely_move: ["i moved here for work and don't know a single soul. {f} is eight hours away.", "i eat dinner alone every night and it's starting to get to me.", "i scroll my phone just to feel a little less alone."],
  burnout: ["i used to love my job. now i dread opening my laptop.", "{p} says i've been distant — they're not wrong, i've got nothing left to give.", "i can't remember the last time i did something just for me."],
  insomnia: ["it's 3am again and my brain won't switch off.", "{p} is asleep next to me and i'm just staring at the ceiling.", "i'm exhausted all day, but the second i lie down — nothing."],
  low_mood: ["everything feels grey lately, like i'm watching my life from behind glass.", "i cancelled on {f} again. i just couldn't.", "i know i should reach out more but it all feels like too much."],
  social_anxiety: ["i bailed on {f}'s birthday because i got too anxious. i feel awful.", "i rehearse conversations in my head and they still go wrong out loud.", "everyone seems to find this so easy and i just don't."],
  plateau: ["i've been so consistent for months and the scale won't budge.", "{f} says i look great but i can't see it.", "i'm starting to wonder if it's even worth it."],
  fell_off: ["i completely fell off this week — work blew up and i just stopped.", "{p} has been picking up my slack at home and i feel guilty.", "every time i fall off i feel like i'm starting from zero."],
  low_energy: ["by 3pm every day i'm completely wiped, no matter how i sleep.", "{f} wanted to work out after work and i had to say no again.", "i feel like i'm running on fumes constantly."],
  stress_eating: ["i stress-ate the whole day after a brutal meeting.", "{p} doesn't get why i can't just 'have one'.", "food's the only thing that quiets my head when it's loud."],
  mercury_retro: ["mercury retrograde has my whole life feeling chaotic.", "i had a huge misunderstanding with {f} and don't even know how it started.", "every decision feels foggy, like i can't trust my own gut."],
  big_decision: ["i can't decide whether to take the new job or stay. it's keeping me up.", "{p} says they'll support whatever i choose but i can feel their preference.", "i'm scared of regretting it either way."],
  saturn_return: ["i'm turning 29 and feel like my whole life is up in the air.", "all my friends seem settled and i feel so behind.", "{f} and i used to have it all figured out at 22."],
  compatibility: ["i really like {p} but i don't know if we're actually compatible.", "{f} thinks i'm overthinking but my gut keeps nagging.", "i've been hurt before and i'm scared to ignore the signs."],
  feeling_lost: ["i just feel really lost about my direction right now.", "everyone keeps asking about my 'five year plan' and i want to scream.", "{f} is the only one i can admit this to."],
};

const BOT = [
  "I'm really glad you told me that. How long has it been sitting with you?",
  "That sounds heavy. Where do you feel it most — your chest, your head?",
  "Thank you for trusting me with this. Who else in your life knows?",
  "That makes complete sense. What would feel like even a little relief tonight?",
  "You're holding a lot. Has it been getting in the way of your sleep?",
];
const CLOSE = [
  "You showed up here tonight — that counts for more than you think. I'll check in tomorrow. 💙",
  "Let's keep this gentle. I'm here whenever the quiet gets loud.",
  "You don't have to have it all figured out tonight. One small thing — that's all today asks.",
];

export function buildProfile(agent: Pick<Agent, "name" | "age" | "situationKey">, rng: RNG): Profile {
  const hometown = pick(rng, CITIES);
  let livesIn = pick(rng, CITIES);
  if (livesIn === hometown) livesIn = pick(rng, CITIES);
  let status: RelStatus;
  if (agent.situationKey === "breakup") status = "broke up";
  else if (agent.situationKey === "compatibility") status = "it's complicated";
  else if (["lonely_move", "saturn_return", "feeling_lost", "social_anxiety"].includes(agent.situationKey)) status = weightedPick<RelStatus>(rng, ["single", "dating"], [3, 1]);
  else status = weightedPick<RelStatus>(rng, ["dating", "married", "single"], [3, 1, 1]);
  const partner = status === "single" ? undefined : pick(rng, NAMES);
  const facts = [...FACTS].sort(() => rng() - 0.5).slice(0, 4 + Math.floor(rng() * 3));
  const monthsOnApp = 3 + Math.floor(rng() * 22);
  return {
    hometown, livesIn,
    occupation: pick(rng, OCCUPATIONS),
    sign: pick(rng, ZODIAC),
    relationship: { status, partner },
    bestFriend: pick(rng, NAMES),
    family: pick(rng, FAMILIES),
    savedFacts: facts,
    monthsOnApp,
    messagesSaved: monthsOnApp * (40 + Math.floor(rng() * 120)),
  };
}

export function buildConversation(agent: Pick<Agent, "chatLine" | "situationKey">, profile: Profile, rng: RNG): ChatTurn[] {
  const p = profile.relationship.partner ?? "them";
  const f = profile.bestFriend;
  const reveals = SITUATION_REVEALS[agent.situationKey] ?? ["it's just a lot right now.", "{f} has been checking in but i don't want to be a burden.", "i don't really know what i need."];
  const turns: ChatTurn[] = [{ who: "user", text: agent.chatLine }];
  reveals.forEach((line, i) => {
    turns.push({ who: "bot", text: BOT[(i + Math.floor(rng() * BOT.length)) % BOT.length] });
    turns.push({ who: "user", text: line.replace(/\{p\}/g, p).replace(/\{f\}/g, f) });
  });
  turns.push({ who: "bot", text: pick(rng, CLOSE) });
  return turns;
}
