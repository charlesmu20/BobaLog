import { fetchBrandServer } from "@/lib/server/brands";
import DrinkPageClient from "@/components/drink/drink-page-client";
import { errorGuard } from "@/components/async-guard";

const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-6 min-h-screen min-[760px]:px-6";

export const revalidate = 300;

export default async function DrinkCommentPage({
  params,
}: {
  params: Promise<{ slug: string; drinkId: string }>;
}) {
  const { slug, drinkId } = await params;

  let brand;
  try {
    brand = await fetchBrandServer(slug);
  } catch {
    return errorGuard(MAIN_CLASS, "品牌資料載入失敗");
  }

  if (!brand) return errorGuard(MAIN_CLASS, "找不到這個品牌", "這個品牌可能已經下架或網址有誤");

  const drink = brand.drinks.find((d) => d.id === drinkId);

  if (!drink) return errorGuard(MAIN_CLASS, "找不到這杯飲料", "這杯飲料可能已經下架或網址有誤");

  return <DrinkPageClient brand={brand} drink={drink} slug={slug} drinkId={drinkId} />;
}
