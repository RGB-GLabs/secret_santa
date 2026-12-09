import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

interface LegalPageProps {
  title: string;
}

export function LegalPage({ title }: LegalPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="section-container flex-1 py-16">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-charcoal">
            {title}
          </h1>
          <div className="mt-6 space-y-6 rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft sm:p-8">
            <p className="text-sm leading-relaxed text-charcoal-soft">
              This is a placeholder document for the frontend demo. The full
              policy will be published here before the application launches
              publicly.
            </p>
            <p className="text-sm leading-relaxed text-charcoal-soft">
              For questions about this demo project, reach out through the
              project repository.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
