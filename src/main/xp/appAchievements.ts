/** Timestamps em segundos (como na tabela sessions). */
export interface GameStats {
  firstSessionAt: number | null;
  totalSeconds: number;
  official: { unlocked: number; total: number };
  lastSessionBefore: number | null;
  sessionStart: number | null;
}

export interface AppAchievementResult {
  id: string;
  name: string;
  xp: number;
  unlocked: boolean;
  progress: { current: number; total: number } | null;
}

const REGRESSO_SECONDS = 182 * 86400;

export function evaluateAppAchievements(
  stats: GameStats,
): AppAchievementResult[] {
  const out: AppAchievementResult[] = [];

  out.push({
    id: "primeira-sessao",
    name: "Primeira sessão",
    xp: 25,
    unlocked: stats.firstSessionAt !== null,
    progress: null,
  });

  const hours = Math.floor(Math.max(0, stats.totalSeconds) / 3600);
  for (const [h, xp] of [
    [10, 25],
    [50, 50],
    [100, 100],
  ] as const) {
    out.push({
      id: `horas-${h}`,
      name: `${h} horas`,
      xp,
      unlocked: hours >= h,
      progress: { current: Math.min(hours, h), total: h },
    });
  }

  const { unlocked, total } = stats.official;
  if (total > 0) {
    const pct = Math.floor((unlocked * 100) / total);
    for (const [p, xp] of [
      [50, 25],
      [75, 50],
      [100, 100],
    ] as const) {
      out.push({
        id: `oficiais-${p}`,
        name: `${p}% das conquistas oficiais`,
        xp,
        unlocked: pct >= p,
        progress: { current: Math.min(pct, p), total: p },
      });
    }
  }

  out.push({
    id: "regresso",
    name: "Regresso",
    xp: 50,
    unlocked:
      stats.sessionStart !== null &&
      stats.lastSessionBefore !== null &&
      stats.sessionStart - stats.lastSessionBefore > REGRESSO_SECONDS,
    progress: null,
  });

  return out;
}
