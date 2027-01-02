import { describe, expect, it } from "vitest";
import {
  matchAddOnInBrand,
  matchBrand,
  matchDrinkAcrossBrands,
  matchDrinkInBrand,
  type CatalogBrand,
} from "./catalog";

function makeBrand(overrides: Partial<CatalogBrand> & { name: string }): CatalogBrand {
  return {
    id: overrides.name,
    slug: overrides.name,
    icon: "",
    drinks: [],
    addOns: [],
    ...overrides,
  };
}

describe("matchBrand", () => {
  const brands = [
    makeBrand({ name: "50嵐" }),
    makeBrand({ name: "可不可の茶" }),
  ];

  it("converts Chinese numerals so '五十嵐' matches '50嵐'", () => {
    expect(matchBrand("五十嵐", brands)?.name).toBe("50嵐");
  });

  it("ignores 'の' and strips a trailing '茶' when comparing names", () => {
    expect(matchBrand("可不可", brands)?.name).toBe("可不可の茶");
  });

  it("falls back to single-character typo tolerance", () => {
    // "可不河" is one character off from the normalized "可不可".
    expect(matchBrand("可不河", brands)?.name).toBe("可不可の茶");
  });

  it("returns null when nothing is close enough to match", () => {
    expect(matchBrand("鹹酥雞", brands)).toBeNull();
  });
});

describe("matchDrinkInBrand (tiered matching)", () => {
  it("returns only the exact match, even when a looser match would also qualify", () => {
    const brand = makeBrand({
      name: "test",
      drinks: [
        { id: "d1", name: "奶茶", prices: { M: 25, L: 35 } },
        { id: "d2", name: "奶茶(無糖)", prices: { M: 25, L: 35 } },
      ],
    });
    const result = matchDrinkInBrand("奶茶", brand);
    expect(result.map((d) => d.id)).toEqual(["d1"]);
  });

  it("falls back to a substring match when there is no exact name", () => {
    const brand = makeBrand({
      name: "test",
      drinks: [
        { id: "d1", name: "珍珠奶茶", prices: { M: 30, L: 40 } },
        { id: "d2", name: "四季春茶", prices: { M: 25, L: 35 } },
        { id: "d3", name: "烏龍茶", prices: { M: 25, L: 35 } },
      ],
    });
    const result = matchDrinkInBrand("珍珠", brand);
    expect(result.map((d) => d.id)).toEqual(["d1"]);
  });

  it("falls back to a subsequence match when there is no substring match", () => {
    const brand = makeBrand({
      name: "test",
      drinks: [
        { id: "d1", name: "阿薩姆奶茶", prices: { M: 30, L: 40 } },
        { id: "d2", name: "四季春茶", prices: { M: 25, L: 35 } },
      ],
    });
    // "阿薩奶" skips the middle character of "阿薩姆奶" but keeps the order.
    const result = matchDrinkInBrand("阿薩奶", brand);
    expect(result.map((d) => d.id)).toEqual(["d1"]);
  });

  it("falls back to typo tolerance as the last resort", () => {
    const brand = makeBrand({
      name: "test",
      drinks: [
        { id: "d1", name: "四季春茶", prices: { M: 25, L: 35 } },
        { id: "d2", name: "烏龍茶", prices: { M: 25, L: 35 } },
      ],
    });
    const result = matchDrinkInBrand("四季椿", brand);
    expect(result.map((d) => d.id)).toEqual(["d1"]);
  });

  it("returns an empty list when nothing matches at any tier", () => {
    const brand = makeBrand({
      name: "test",
      drinks: [{ id: "d1", name: "四季春茶", prices: { M: 25, L: 35 } }],
    });
    expect(matchDrinkInBrand("完全不相關的字串", brand)).toEqual([]);
  });
});

describe("matchDrinkAcrossBrands", () => {
  it("pairs the matched drink with the brand it actually belongs to", () => {
    const brandA = makeBrand({
      name: "50嵐",
      drinks: [{ id: "a1", name: "珍珠奶茶", prices: { M: 30, L: 40 } }],
    });
    const brandB = makeBrand({
      name: "可不可",
      drinks: [{ id: "b1", name: "四季春茶", prices: { M: 25, L: 35 } }],
    });
    const result = matchDrinkAcrossBrands("四季春茶", [brandA, brandB]);
    expect(result).toHaveLength(1);
    expect(result[0].brand.name).toBe("可不可");
    expect(result[0].drink.id).toBe("b1");
  });
});

describe("matchAddOnInBrand", () => {
  it("matches an add-on by the same tiered rules", () => {
    const brand = makeBrand({
      name: "test",
      addOns: [
        { name: "珍珠", price: 10 },
        { name: "椰果", price: 10 },
      ],
    });
    expect(matchAddOnInBrand("珍珠", brand).map((a) => a.name)).toEqual(["珍珠"]);
  });
});
