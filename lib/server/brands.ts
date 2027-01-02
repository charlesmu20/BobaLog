import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Brand, BrandSummary, Drink } from "@/lib/brands";

export async function fetchBrandSummariesServer(): Promise<BrandSummary[]> {
  const brandsSnapshot = await getDocs(collection(db, "brands"));
  return brandsSnapshot.docs.map((d) => d.data() as BrandSummary);
}

export async function fetchBrandServer(slug: string): Promise<Brand | null> {
  const brandRef = doc(db, "brands", slug);
  const drinksRef = collection(db, "brands", slug, "drinks");

  const [brandSnap, drinksSnapshot] = await Promise.all([getDoc(brandRef), getDocs(drinksRef)]);
  if (!brandSnap.exists()) return null;

  const drinks = drinksSnapshot.docs.map((d) => ({ ...(d.data() as Drink), id: d.id }));

  return { ...brandSnap.data(), drinks } as Brand;
}
