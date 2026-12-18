import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { SmoothScroll } from "@/components/layout/smooth-scroll";
import { event } from "@/data/event";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${event.name} 2027 | CHARUSAT`,
  description: `${event.tagline} ${event.monthLabel} at ${event.venue}. Organized by ${event.host}.`,
};


export const viewport: Viewport = { themeColor: "#07070d", colorScheme: "dark" };

// Runs before first paint, so the page never flashes ahead of the intro.
// The intro plays once per visit. Add ?intro to the address to replay it.
const introScript = `try {
  var replay = new URLSearchParams(location.search).has("intro");
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!calm && !location.hash && (replay || !sessionStorage.getItem("intro-seen")))
    document.documentElement.dataset.intro = "play";
} catch (e) {}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geist.variable} antialiased`}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
