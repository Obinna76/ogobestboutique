import { HeroSection } from "@/components/home/HeroSection";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { NewArrivalsSection } from "@/components/home/NewArrivalsSection";
import { CollectionBanner } from "@/components/home/CollectionBanner";
import { TrustStrip } from "@/components/home/TrustStrip";

export const revalidate = 60;

export default function HomePage() {
  return (
    <main>
      <HeroSection />
      <CategoryStrip />
      <NewArrivalsSection />
      <CollectionBanner />
      <TrustStrip />
    </main>
  );
}
