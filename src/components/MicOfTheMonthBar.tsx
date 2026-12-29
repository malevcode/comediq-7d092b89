import { Capacitor } from "@capacitor/core";
import { useLocation } from "react-router-dom";

/**
 * Static bottom bar telling people how to vote for Mic of the Month: hit like
 * on good mics. It is plain text, not a link.
 *
 * This replaces MarqueeBanner's scrolling ad strip for the run of the contest:
 * one fixed, non-animated bar with a single destination. Unlike the ad bar it
 * shows to everyone, subscribers included, because a community contest is not
 * an ad and paying members should be able to vote too.
 *
 * It sits above the bottom navigation, at the same offset the ad strip used.
 */
const isMicSignupPath = (pathname: string) =>
  pathname === "/mic-signup" || /^\/mic\/[^/]+\/signup\/?$/.test(pathname);

// The Malev & Friends reserve and ticket pages, kept in step with
// BottomNavigation: the bar sat over the bottom of the ticket's "Add to
// calendar" button on a phone.
const isMalevTicketPath = (pathname: string) =>
  /^\/(malevandfriends|storytime|nye|showtn)\/?$/i.test(pathname) || /^\/t\/[^/]+\/?$/.test(pathname);

const MicOfTheMonthBar = () => {
  const location = useLocation();

  // Same suppressions the ad strip used: never over the auth screens, and never
  // over a signup flow where the bar would compete with the primary action.
  if (location.pathname.startsWith("/auth")) return null;
  if (location.pathname === "/new" || location.pathname.startsWith("/new/")) return null; // the new site shows Mic of the Month in its own card deck
  if (isMicSignupPath(location.pathname)) return null;
  if (isMalevTicketPath(location.pathname)) return null;
  if (location.pathname === "/setbuild-privacy") return null;
  if (location.pathname === "/adminconfirm" || location.pathname.startsWith("/confirm")) return null; // it ate the first tap on Save

  // The bottom nav (BottomNavigation.tsx, matches the app since 2026-12-29)
  // floats on every page except /v3, /manage/*, /sets/* and /new. Where it
  // shows, this bar sits just above it instead of under it, so the two never
  // overlap: nav offset (max(safe area, 12px) + 14px) + 62px tall + 8px gap.
  const p = location.pathname;
  const navHidden = p === "/v3" || p.startsWith("/v3/") || p.startsWith("/manage/") || p.startsWith("/sets/");
  const bottomOffset = navHidden && !Capacitor.isNativePlatform()
    ? "bottom-0"
    : "bottom-[calc(max(env(safe-area-inset-bottom),12px)+84px)]";
  const className =
    `keyboard-fixed-hide fixed ${bottomOffset} left-0 right-0 z-[50] flex h-8 items-center justify-center gap-2 ` +
    "bg-contest-live px-4 text-[12px] font-bold leading-none text-contest-live-foreground shadow-lg";

  return <div className={className}>Vote! by hitting like on good mics {"\u{1F44D}"}</div>;
};

export default MicOfTheMonthBar;
