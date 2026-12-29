
import type { Firestore } from "firebase-admin/firestore";
import { searchNearbyBobaShops } from "./places";
import { matchPlaceToBrand } from "./placeBrandMatch";
import type { CatalogBrand } from "../catalog";

const NEARBY_RADIUS_METERS = 2500;

export type NearbyBrandsResult =
  | { type: "nearby"; brands: CatalogBrand[] }
  | { type: "allBrands"; brands: CatalogBrand[] };

export async function findNearbyBrands(
  db: Firestore,
  placesApiKey: string,
  center: { lat: number; lng: number },
  catalog: CatalogBrand[]
): Promise<NearbyBrandsResult> {
  const rawPlaces = await searchNearbyBobaShops(db, placesApiKey, center, NEARBY_RADIUS_METERS);

  const matchedBrands = dedupeBrands(
    rawPlaces
      .map((place) => matchPlaceToBrand(place.name, catalog))
      .filter((brand): brand is CatalogBrand => brand !== null)
  );

  if (matchedBrands.length > 0) {
    return { type: "nearby", brands: matchedBrands };
  }

  return { type: "allBrands", brands: catalog };
}

function dedupeBrands(brands: CatalogBrand[]): CatalogBrand[] {
  const seen = new Set<string>();
  const result: CatalogBrand[] = [];
  for (const brand of brands) {
    if (seen.has(brand.id)) continue;
    seen.add(brand.id);
    result.push(brand);
  }
  return result;
}
