import { Hero } from "@/components/home/hero";
import { FeaturedDoctors } from "@/components/home/featured-doctors";
import { DepartmentsShowcase } from "@/components/home/departments-showcase";
import { HowItWorksSection } from "@/components/home/how-it-works-section";
import { TrustSection } from "@/components/home/trust-section";
import { CtaBanner } from "@/components/home/cta-banner";

export default function HomePage() {
  return (
    <>
      <Hero />
      <FeaturedDoctors />
      <DepartmentsShowcase />
      <HowItWorksSection />
      <TrustSection />
      <CtaBanner />
    </>
  );
}
