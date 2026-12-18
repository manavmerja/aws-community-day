import { Hero } from "@/components/hero/hero";
import { Navbar } from "@/components/layout/navbar";

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        {/* Placeholder until the About section is designed. */}
        <section id="about" className="mx-auto min-h-[70svh] max-w-7xl px-5 py-28 sm:px-8">
          <h2 className="text-4xl font-semibold tracking-tight">About the event</h2>
          <p className="mt-4 text-lg text-muted">This section comes next.</p>
        </section>
      </main>
    </>
  );
}
