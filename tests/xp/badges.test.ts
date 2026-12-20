import { describe, expect, it } from "vitest";
import {
  evaluateBadges,
  longestStreakDays,
  titlesFor,
  type BadgeInput,
} from "../../src/main/xp/badges";

const zero: BadgeInput = {
  completedGames: 0,
  platformsWithAchievements: 0,
  legendaryCount: 0,
  longestStreakDays: 0,
  returns: 0,
};
const get = (i: BadgeInput, id: string) =>
  evaluateBadges(i).find((b) => b.id === id)!;

describe("evaluateBadges", () => {
  it("tudo a zero: grau 0, proximo e o bronze", () => {
    const all = evaluateBadges(zero);
    expect(all.map((b) => b.id)).toEqual([
      "completista",
      "multiplataforma",
      "cacador-lendarias",
      "maratonista",
      "regresso",
    ]);
    expect(all.every((b) => b.tier === 0)).toBe(true);
    expect(get(zero, "completista").progress).toEqual({ current: 0, next: 1 });
  });

  it("Completista com 5 jogos: prata, 5/10", () => {
    const b = get({ ...zero, completedGames: 5 }, "completista");
    expect(b).toMatchObject({
      name: "Completista",
      tier: 2,
      progress: { current: 5, next: 10 },
    });
  });

  it("Multiplataforma com 4: ouro, 4/5", () => {
    const b = get({ ...zero, platformsWithAchievements: 4 }, "multiplataforma");
    expect(b).toMatchObject({ tier: 3, progress: { current: 4, next: 5 } });
  });

  it("platina: next null", () => {
    const b = get({ ...zero, legendaryCount: 30 }, "cacador-lendarias");
    expect(b).toMatchObject({ tier: 4, progress: { current: 30, next: null } });
  });

  it("limiares de Maratonista e Regresso", () => {
    expect(get({ ...zero, longestStreakDays: 14 }, "maratonista").tier).toBe(3);
    expect(get({ ...zero, longestStreakDays: 13 }, "maratonista").tier).toBe(2);
    expect(get({ ...zero, returns: 10 }, "regresso").tier).toBe(4);
    expect(get({ ...zero, returns: 1 }, "regresso").tier).toBe(1);
  });
});

describe("titlesFor", () => {
  it("so ouro ou platina, pela ordem dos distintivos", () => {
    const badges = evaluateBadges({
      completedGames: 10,
      platformsWithAchievements: 4,
      legendaryCount: 5,
      longestStreakDays: 30,
      returns: 10,
    });
    expect(titlesFor(badges)).toEqual([
      "Completista",
      "Multiplataforma",
      "Maratonista",
      "Fénix",
    ]);
  });
  it("prata nao da titulo", () => {
    expect(titlesFor(evaluateBadges({ ...zero, completedGames: 5 }))).toEqual(
      [],
    );
  });
});

describe("longestStreakDays", () => {
  it("vazio e 0", () => expect(longestStreakDays([])).toBe(0));
  it("uma data e 1", () => expect(longestStreakDays(["2026-03-01"])).toBe(1));
  it("maior sequencia, desordenado e com repetidos", () => {
    expect(
      longestStreakDays([
        "2026-03-05",
        "2026-03-01",
        "2026-03-02",
        "2026-03-02",
        "2026-03-03",
      ]),
    ).toBe(3);
  });
  it("fronteira de mes e ano", () => {
    expect(longestStreakDays(["2026-01-31", "2026-02-01", "2026-02-02"])).toBe(
      3,
    );
    expect(longestStreakDays(["2025-12-31", "2026-01-01"])).toBe(2);
    expect(longestStreakDays(["2028-02-28", "2028-02-29", "2028-03-01"])).toBe(
      3,
    );
  });
});
