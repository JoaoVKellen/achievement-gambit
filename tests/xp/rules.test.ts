import { describe, expect, it } from "vitest";
import {
  levelFromXp,
  playtimeXp,
  rarityTier,
  xpFor,
} from "../../src/main/xp/rules";

describe("xpFor / rarityTier", () => {
  it.each([
    [0.8, 200, "lendaria"],
    [1, 100, "epica"],
    [5, 50, "rara"],
    [20, 25, "incomum"],
    [50, 25, "incomum"],
    [50.1, 10, "comum"],
    [null, 25, "sem-dados"],
  ] as const)("pct %s -> %s XP (%s)", (pct, xp, tier) => {
    expect(xpFor(pct)).toBe(xp);
    expect(rarityTier(pct)).toBe(tier);
  });
});

describe("levelFromXp", () => {
  it("0 XP e nivel 1", () => {
    expect(levelFromXp(0)).toEqual({
      level: 1,
      xpIntoLevel: 0,
      xpForNext: 100,
    });
  });
  it("4500 XP e nivel 10", () => {
    expect(levelFromXp(4500)).toEqual({
      level: 10,
      xpIntoLevel: 0,
      xpForNext: 1000,
    });
  });
  it("7440 XP e nivel 12", () => {
    expect(levelFromXp(7440)).toEqual({
      level: 12,
      xpIntoLevel: 840,
      xpForNext: 1200,
    });
  });
  it("um XP antes de subir", () => {
    expect(levelFromXp(99)).toEqual({
      level: 1,
      xpIntoLevel: 99,
      xpForNext: 100,
    });
    expect(levelFromXp(100).level).toBe(2);
  });
});

describe("playtimeXp", () => {
  it("so conta horas completas, 5 XP cada", () => {
    expect(playtimeXp(3 * 3600 + 3599)).toBe(15);
    expect(playtimeXp(0)).toBe(0);
  });
});
