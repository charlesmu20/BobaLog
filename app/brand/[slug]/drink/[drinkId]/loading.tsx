import { loadingGuard } from "@/components/async-guard";

const MAIN_CLASS = "w-full min-w-0 max-w-6xl mx-auto px-2.5 py-6 min-h-screen min-[760px]:px-6";

export default function Loading() {
  return loadingGuard(MAIN_CLASS);
}
