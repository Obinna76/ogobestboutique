import { HeroSection } from "@/components/home/HeroSection";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { ShopsStrip } from "@/components/home/ShopsStrip";
import { NewArrivalsSection } from "@/components/home/NewArrivalsSection";
import { CollectionBanner } from "@/components/home/CollectionBanner";
import { TrustStrip } from "@/components/home/TrustStrip";

export const revalidate = 60;

export default async function HomePage() {
  return (
    <main>
      <HeroSection />
      <CategoryStrip />
      <ShopsStrip />
      <NewArrivalsSection />
      <CollectionBanner />
      <TrustStrip />
    </main>
  );
}
