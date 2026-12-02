import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import { getScentQuestCatalog } from "@/lib/scent-quest-catalog";
import ScentQuestClient from "./ScentQuestClient";

export const dynamic = "force-dynamic";

export default function ScentQuestPage() {
  const initialCatalog = getScentQuestCatalog();

  return (
    <div className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />
      <main className="flex-1 py-6 sm:py-8">
        <ScentQuestClient initialCatalog={initialCatalog} />
      </main>
      <BuyerFooter />
    </div>
  );
}
