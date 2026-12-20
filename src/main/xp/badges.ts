export interface BadgeInput {
  completedGames: number;
  platformsWithAchievements: number;
  legendaryCount: number;
  /** Maior sequência de sempre (os distintivos nunca descem). */
  longestStreakDays: number;
  returns: number;
}

export type BadgeId =
  | "completista"
  | "multiplataforma"
  | "cacador-lendarias"
  | "maratonista"
  | "regresso";

export interface BadgeState {
  id: BadgeId;
  name: string;
  /** 0 nenhum, 1 bronze, 2 prata, 3 ouro, 4 platina */
  tier: 0 | 1 | 2 | 3 | 4;
  progress: { current: number; next: number | null };
}

const DEFS: {
  id: BadgeId;
  name: string;
  key: keyof BadgeInput;
  thresholds: number[];
  title: string;
}[] = [
  {
    id: "completista",
    name: "Completista",
    key: "completedGames",
    thresholds: [1, 5, 10, 25],
    title: "Completista",
  },
  {
    id: "multiplataforma",
    name: "Multiplataforma",
    key: "platformsWithAchievements",
    thresholds: [2, 3, 4, 5],
    title: "Multiplataforma",
  },
  {
    id: "cacador-lendarias",
    name: "Caçador de lendárias",
    key: "legendaryCount",
    thresholds: [1, 5, 10, 25],
    title: "Caçador de lendárias",
  },
  {
    id: "maratonista",
    name: "Maratonista",
    key: "longestStreakDays",
    thresholds: [3, 7, 14, 30],
    title: "Maratonista",
  },
  {
    id: "regresso",
    name: "Regresso",
    key: "returns",
    thresholds: [1, 3, 5, 10],
    title: "Fénix",
  },
];

export function evaluateBadges(input: BadgeInput): BadgeState[] {
  return DEFS.map((d) => {
    const current = input[d.key];
    const tier = d.thresholds.filter((t) => current >= t)
      .length as BadgeState["tier"];
    return {
      id: d.id,
      name: d.name,
      tier,
      progress: { current, next: tier >= 4 ? null : (d.thresholds[tier] ?? null) },
    };
  });
}

/** Títulos dos distintivos em ouro ou platina, pela ordem dos distintivos. */
export function titlesFor(badges: BadgeState[]): string[] {
  const out: string[] = [];
  for (const d of DEFS) {
    const b = badges.find((x) => x.id === d.id);
    if (b && b.tier >= 3) out.push(d.title);
  }
  return out;
}

const DAY_MS = 86400000;

function dayNumber(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** Maior sequência de dias consecutivos; entrada: datas locais 'YYYY-MM-DD' distintas. */
export function longestStreakDays(dayKeys: string[]): number {
  const days = [...new Set(dayKeys.map(dayNumber))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}
