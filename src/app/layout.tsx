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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geist.variable} antialiased`}
    >
      <body>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
