
import { matchBrand, type CatalogBrand, type CatalogDrink } from "../catalog";

export type BrandDrinkQueryResult =
  | { type: "brandNotFound" }
  | { type: "inBrand"; brand: CatalogBrand; drinks: CatalogDrink[] };

export function resolveBrandDrinkQuery(brandNameRaw: string, catalog: CatalogBrand[]): BrandDrinkQueryResult {
  const brand = matchBrand(brandNameRaw, catalog);
  if (!brand) {
    return { type: "brandNotFound" };
  }
  return { type: "inBrand", brand, drinks: brand.drinks };
}
