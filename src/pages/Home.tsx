import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Hero } from "@/components/Hero";
import { Ticker } from "@/components/Ticker";
import { Manifesto } from "@/components/Manifesto";
import { Ecosystem } from "@/components/Ecosystem";
import { Stats } from "@/components/Stats";
import { OilCollage } from "@/components/OilCollage";
import { SoundLibrary } from "@/components/SoundLibrary";
import { CtaSection } from "@/components/CtaSection";
import { Footer } from "@/components/Footer";
import { CtaModal } from "@/components/CtaModal";
import { ScrollProgress } from "@/components/ScrollProgress";

export default function Home() {
  const [ctaOpen, setCtaOpen] = useState(false);

  return (
    <>
      <ScrollProgress />
      <Navbar onCtaClick={() => setCtaOpen(true)} />
      <main>
        <Hero onCtaClick={() => setCtaOpen(true)} />
        <Ticker />
        <Manifesto />
        <Ecosystem />
        <OilCollage />
        <Stats />
        <SoundLibrary />
        <CtaSection onCtaClick={() => setCtaOpen(true)} />
      </main>
      <Footer />
      <CtaModal isOpen={ctaOpen} onClose={() => setCtaOpen(false)} />
    </>
  );
}
