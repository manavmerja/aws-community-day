/** Single source of truth for event details. Change them here and the whole site follows. */

export type Registration = "soon" | "open" | "sold-out";

type EventConfig = {
  name: string;
  host: string;
  tagline: string;
  /** Shown until `start` is set. */
  monthLabel: string;
  venue: string;
  /** ISO date with +05:30 offset, e.g. "2027-03-27T08:30:00+05:30". null = not confirmed. */
  start: string | null;
  end: string | null;
  registration: Registration;
  registerUrl: string | null;
};

export const event: EventConfig = {
  name: "AWS Student Community Day",
  host: "AWS Student Builder Group, CHARUSAT",
  tagline: "One day of cloud, AI and security, built by students, for students.",
  monthLabel: "March 2027",
  venue: "CHARUSAT, Changa",
  start: null, // TODO: set once the date is confirmed
  end: null,
  registration: "soon",
  registerUrl: null, // TODO: ticket page link
};

export const navLinks = [
  { label: "About", href: "#about" },
  { label: "Speakers", href: "#speakers" },
  { label: "Agenda", href: "#agenda" },
  { label: "Venue", href: "#venue" },
];
