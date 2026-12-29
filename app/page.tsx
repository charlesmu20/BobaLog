import { fetchBrandSummariesServer } from "@/lib/server/brands";
import HeroSearch from "@/components/home/hero-search";
import BrandCardGrid from "@/components/home/brand-card-grid";
import { errorGuard } from "@/components/async-guard";

const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-5 min-[760px]:px-6";

export const revalidate = 300;

export default async function Home() {
  let brands;
  try {
    brands = await fetchBrandSummariesServer();
  } catch {
    return errorGuard(MAIN_CLASS, "品牌資料載入失敗");
  }

  return (
    <main className={MAIN_CLASS}>
      <div className="rise">

        <HeroSearch brands={brands} />
        <div className="mt-8">
          <BrandCardGrid brands={brands} />
        </div>
        
      </div>
    </main>
  );
}
