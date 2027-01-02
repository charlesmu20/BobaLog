import { describe, expect, it } from "vitest";
import { matchBrand } from "./matchBrand";
import type { BrandSummary } from "@/lib/brands";

function makeBrand(name: string): BrandSummary {
  return { name, slug: name, icon: "", drinkCount: 0 };
}

describe("matchBrand (Google Places name -> catalog brand)", () => {
  it("matches a single-word brand name even with a branch suffix attached", () => {
    const brandA = makeBrand("阿甲茶飲");
    expect(matchBrand("阿甲茶飲 信義店", [brandA])).toBe(brandA);
  });

  it("returns null when the place name contains none of the brand names", () => {
    const brandA = makeBrand("阿甲茶飲");
    expect(matchBrand("完全不相關的店名", [brandA])).toBeNull();
  });

  it("matches a multi-word brand name through just one of its segments", () => {
    // Catalog name has a space ("阿乙 特調紅茶"), but the real Google place name
    // usually won't - it should still match via the "特調紅茶" segment.
    const brandB = makeBrand("阿乙 特調紅茶");
    expect(matchBrand("阿乙特調紅茶 板橋店", [brandB])).toBe(brandB);
  });

  it("prefers a brand whose full name matches over one that only matches a shorter segment", () => {
    const brandB = makeBrand("阿乙 特調紅茶"); // matches via "特調紅茶", coverage 4/6
    const brandZ = makeBrand("特調紅茶"); // matches in full, coverage 4/4
    expect(matchBrand("阿乙特調紅茶 板橋店", [brandB, brandZ])).toBe(brandZ);
  });

  it("can never match a brand whose name is a single character", () => {
    // Segments shorter than 2 characters are filtered out entirely, so a
    // one-character brand name has no usable segment to match against.
    const brandTea = makeBrand("茶");
    expect(matchBrand("茶 板橋店", [brandTea])).toBeNull();
  });
});
