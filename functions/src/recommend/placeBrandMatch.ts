
import type { CatalogBrand } from "../catalog";

function normalize(text: string) {
  return text.toLowerCase().replace(/の/g, "");
}

export function matchPlaceToBrand(placeName: string, brands: CatalogBrand[]): CatalogBrand | null {
  const normalizedPlaceName = normalize(placeName);

  let best: { brand: CatalogBrand; coverage: number } | null = null;

  for (const brand of brands) {
    const normalizedBrandName = normalize(brand.name).replace(/\s+/g, "");
    const segments = brand.name.split(/\s+/).filter((segment) => segment.length >= 2);

    let bestCoverageForThisBrand = 0;
    for (const segment of segments) {
      const normalizedSegment = normalize(segment);
      if (!normalizedPlaceName.includes(normalizedSegment)) continue;
      const coverage = normalizedSegment.length / normalizedBrandName.length;
      if (coverage > bestCoverageForThisBrand) {
        bestCoverageForThisBrand = coverage;
      }
    }

    if (bestCoverageForThisBrand > 0 && (!best || bestCoverageForThisBrand > best.coverage)) {
      best = { brand, coverage: bestCoverageForThisBrand };
    }
  }

  return best?.brand ?? null;
}
