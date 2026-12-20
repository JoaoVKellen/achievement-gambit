export type RarityTier =
  "lendaria" | "epica" | "rara" | "incomum" | "comum" | "sem-dados";

export function rarityTier(pct: number | null): RarityTier {
  if (pct === null) return "sem-dados";
  if (pct < 1) return "lendaria";
  if (pct < 5) return "epica";
  if (pct < 20) return "rara";
  if (pct <= 50) return "incomum";
  return "comum";
}

const XP_BY_TIER: Record<RarityTier, number> = {
  lendaria: 200,
  epica: 100,
  rara: 50,
  incomum: 25,
  comum: 10,
  "sem-dados": 25,
};

export function xpFor(pct: number | null): number {
  return XP_BY_TIER[rarityTier(pct)];
}

/** Subir de n para n+1 custa 100 × n XP; nível n começa em 50·n·(n-1) XP acumulados. */
export function levelFromXp(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (remaining >= 100 * level) {
    remaining -= 100 * level;
    level += 1;
  }
  return { level, xpIntoLevel: remaining, xpForNext: 100 * level };
}

/** 5 XP por hora completa. */
export function playtimeXp(totalSeconds: number): number {
  return Math.floor(Math.max(0, totalSeconds) / 3600) * 5;
}
