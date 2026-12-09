import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "./landing/Hero";
import { HowItWorks } from "./landing/HowItWorks";
import { Features } from "./landing/Features";
import { AnonymousMessaging } from "./landing/AnonymousMessaging";
import { FinalCta } from "./landing/FinalCta";
import { Faq } from "./landing/Faq";

export default function Landing() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <Features />
        <AnonymousMessaging />
        <FinalCta />
        <Faq />
      </main>
      <Footer />
    </div>
  );
}
