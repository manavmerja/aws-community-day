"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { navLinks } from "@/data/event";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="after-intro fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-5">
      <div
        className={cn(
          "mx-auto flex h-16 items-center justify-between rounded-[2rem] border pr-3 pl-3 transition-[max-width,background-color,border-color] duration-500",
          scrolled || open
            ? "max-w-4xl border-white/10 bg-[#0b0f14]/90 backdrop-blur-xl"
            : "max-w-7xl border-transparent",
        )}
      >
        <a href="#top" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <span className="relative size-10 overflow-hidden rounded-full bg-white">
            <Image
              src="/images/logo.png"
              alt=""
              fill
              sizes="56px"
              loading="eager"
              className="object-cover"
            />
          </span>
          <span className="text-sm leading-tight font-medium">
            AWS Student Builder Group
            <span className="block text-primary">CHARUSAT</span>
          </span>
        </a>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex gap-1">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="block px-4 py-2.5 text-[15px] text-foreground/80 transition-colors hover:text-primary"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
          className="grid size-11 place-items-center md:hidden"
        >
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
        </button>
      </div>

      <nav id="mobile-menu" aria-label="Mobile" hidden={!open} className="mt-2 rounded-[2rem] border border-white/10 bg-[#0b0f14] md:hidden">
        <ul className="px-7 py-4">
          {navLinks.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                onClick={() => setOpen(false)}
                className="block py-3 text-2xl font-medium tracking-tight"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
