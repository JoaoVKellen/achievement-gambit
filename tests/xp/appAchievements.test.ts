import { describe, expect, it } from "vitest";
import {
  evaluateAppAchievements,
  type GameStats,
} from "../../src/main/xp/appAchievements";

const DAY = 86400;
const base: GameStats = {
  firstSessionAt: 1000,
  totalSeconds: 0,
  official: { unlocked: 0, total: 0 },
  lastSessionBefore: null,
  sessionStart: null,
};
const get = (s: GameStats, id: string) =>
  evaluateAppAchievements(s).find((a) => a.id === id);

describe("evaluateAppAchievements", () => {
  it("sem conquistas oficiais (0/0) nao devolve oficiais-*", () => {
    const ids = evaluateAppAchievements(base).map((a) => a.id);
    expect(ids.some((i) => i.startsWith("oficiais-"))).toBe(false);
  });

  it("31/50 desbloqueia oficiais-50 e oficiais-75 fica a 62/75", () => {
    const s = { ...base, official: { unlocked: 31, total: 50 } };
    expect(get(s, "oficiais-50")?.unlocked).toBe(true);
    const a75 = get(s, "oficiais-75")!;
    expect(a75.unlocked).toBe(false);
    expect(a75.progress).toEqual({ current: 62, total: 75 });
    expect(get(s, "oficiais-100")?.unlocked).toBe(false);
  });

  it("primeira sessao", () => {
    expect(get(base, "primeira-sessao")).toMatchObject({
      unlocked: true,
      xp: 25,
    });
    expect(
      get({ ...base, firstSessionAt: null }, "primeira-sessao")?.unlocked,
    ).toBe(false);
  });

  it("horas com progresso em horas inteiras", () => {
    const s = { ...base, totalSeconds: 46 * 3600 + 100 };
    expect(get(s, "horas-10")).toMatchObject({ unlocked: true, xp: 25 });
    expect(get(s, "horas-50")).toMatchObject({
      unlocked: false,
      xp: 50,
      progress: { current: 46, total: 50 },
    });
    expect(get(s, "horas-100")?.xp).toBe(100);
  });

  it("regresso: mais de 182 dias", () => {
    const s = { ...base, lastSessionBefore: 0, sessionStart: 182 * DAY + 1 };
    expect(get(s, "regresso")).toMatchObject({
      unlocked: true,
      xp: 50,
      progress: null,
    });
    expect(get({ ...s, sessionStart: 182 * DAY }, "regresso")?.unlocked).toBe(
      false,
    );
    expect(get({ ...s, lastSessionBefore: null }, "regresso")?.unlocked).toBe(
      false,
    );
    expect(get({ ...s, sessionStart: null }, "regresso")?.unlocked).toBe(false);
  });
});
