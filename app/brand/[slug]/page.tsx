import { fetchBrandServer } from "@/lib/server/brands";
import BrandMenuPageClient from "@/components/brand-menu/brand-menu-page-client";
import { errorGuard } from "@/components/async-guard";

const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-6 min-h-screen min-[760px]:px-6";

export const revalidate = 300;

export default async function BrandMenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  let brand;
  try {
    brand = await fetchBrandServer(slug);
  } catch {
    return errorGuard(MAIN_CLASS, "品牌資料載入失敗");
  }

  if (!brand) return errorGuard(MAIN_CLASS, "找不到這個品牌", "這個品牌可能已經下架或網址有誤");

  return <BrandMenuPageClient brand={brand} slug={slug} />;
}
