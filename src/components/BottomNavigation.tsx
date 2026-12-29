import { useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useAnalytics } from "@/components/AnalyticsProvider";
import { supabase } from "@/integrations/supabase/client";
import { useMicListTheme } from "@/hooks/useMicListTheme";
import "@/components/bottomNav.css";

/**
 * Floating bottom nav, matching the phone app's tab bar (comediq-app
 * src/components/navigation/V3TabBar.tsx, 2026-12-29):
 *   a white glass pill holding the tabs, the active tab a filled royal-blue
 *   blob with a cream icon, inactive tabs navy line icons, the profile tab as
 *   the person's headshot (initials, or a person icon when logged out), and a
 *   separate round white Search button to the right of the pill.
 * Dark (Appearance setting = dark): navy glass pill, cream blob, navy icon.
 *
 * Tabs: Home (/), Map (mic map), Laugh (/laugh), Stats (leaderboard; hosts get
 * their dashboard, like the app's Manage tab), Profile. The app has no Laugh
 * tab; the website keeps it in the pill so it stays one tap away.
 *
 * The old dark pill is archived in BottomNavigationClassic.tsx.
 */

const isMicSignupPath = (pathname: string) =>
  pathname === "/mic-signup" || /^\/mic\/[^/]+\/signup\/?$/.test(pathname);

// Focused ticket pages go without the nav (it sat on the ticket's buttons).
const isMalevTicketPath = (pathname: string) =>
  /^\/(malevandfriends|storytime|nye|showtn)\/?$/i.test(pathname) || /^\/t\/[^/]+\/?$/.test(pathname);

/** The list routes that read ?view= and ?search= (OpenMics). */
const LIST_PATHS = ["/open-mics", "/perform"];

function getInitials(source: string): string {
  const parts = source.replace(/[^a-zA-Z\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return source.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const S = { width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true } as const;
const line = { strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, stroke: "currentColor" };

/* Same paths as the app's glyphs. */
const HomeGlyph = () => (
  <svg {...S}><path d="M3 10.5 12 3l9 7.5" {...line} /><path d="M5 9.5V20h5v-6h4v6h5V9.5" {...line} /></svg>
);
const MapGlyph = () => (
  <svg {...S}><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Z" {...line} /><path d="M9 4v13.5M15 6.5V20" {...line} /></svg>
);
const StatsGlyph = () => (
  <svg {...S}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" {...line} /></svg>
);
/* Laugh: a ticket, in the same line style (the app's Pass tab used a ticket). */
const LaughGlyph = () => (
  <svg {...S}>
    <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4V8Z" {...line} />
    <path d="M14 6v12" {...line} strokeDasharray="2 2.5" />
  </svg>
);
const PersonGlyph = () => (
  <svg {...S}><circle cx="12" cy="8" r="4" {...line} /><path d="M4 21a8 8 0 0 1 16 0" {...line} /></svg>
);
const SearchGlyph = () => (
  <svg {...S}><circle cx="11" cy="11" r="7" {...line} strokeWidth={2.2} /><path d="m20 20-3.5-3.5" {...line} strokeWidth={2.2} /></svg>
);

function useHeadshot(userId?: string) {
  // Same query key as Header.tsx, so the two share the cache. Read only.
  const { data } = useQuery({
    queryKey: ["userProfile", userId],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("username, headshot_url").eq("user_id", userId!).maybeSingle();
      return (data as { username?: string; headshot_url?: string } | null) ?? null;
    },
    enabled: !!userId,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  return data;
}

const BottomNavigation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, role } = useAuth();
  const { trackClick } = useAnalytics();
  const { theme } = useMicListTheme();
  const profile = useHeadshot(user?.id);
  const [imgFailed, setImgFailed] = useState(false);

  const isHost = role === "host" || role === "showrunner";
  const path = location.pathname;
  const onList = LIST_PATHS.includes(path) || path.startsWith("/open-mics/");
  const viewParam = new URLSearchParams(location.search).get("view");
  const mapOn = onList && (viewParam === "map" || (viewParam !== "list" && readSavedMap()));

  const tabs = [
    { key: "home", label: "Home", to: "/", glyph: <HomeGlyph />, active: path === "/" || (onList && !mapOn) },
    { key: "map", label: "Map", to: "/open-mics?view=map", glyph: <MapGlyph />, active: mapOn || path === "/shows/map" },
    { key: "laugh", label: "Laugh", to: "/laugh", glyph: <LaughGlyph />, active: path === "/laugh" || path === "/audience-shows" },
    isHost
      ? { key: "stats", label: "Dashboard", to: "/host-dashboard", glyph: <StatsGlyph />, active: path === "/host-dashboard" }
      : { key: "stats", label: "Leaderboard", to: "/leaderboard", glyph: <StatsGlyph />, active: path === "/leaderboard" },
    { key: "profile", label: "Profile", to: "/profile", glyph: null, active: path === "/profile" },
  ];
  const activeIndex = tabs.findIndex((t) => t.active);

  const hidden =
    path.startsWith("/auth") ||
    isMicSignupPath(path) ||
    isMalevTicketPath(path) ||
    path === "/setbuild-privacy" ||
    path === "/adminconfirm" ||
    path.startsWith("/confirm");

  // The blob sits under the active tab, measured.
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [blob, setBlob] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    if (hidden) return undefined;
    const measure = () => {
      const el = refs.current[activeIndex];
      setBlob(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeIndex, hidden]);

  if (hidden) return null;

  const dark = theme === "dark";
  const headshot = !imgFailed ? profile?.headshot_url : undefined;
  const name = profile?.username || user?.email?.split("@")[0] || "";

  const onSearch = () => {
    trackClick("nav_search", { target: "/open-mics" });
    // OpenMics focuses its search field whenever ?search changes.
    const target = onList ? path : "/open-mics";
    navigate(`${target}?view=list&search=${Date.now()}`);
  };

  return (
    <div
      className="cq-nav keyboard-fixed-hide pointer-events-none fixed left-4 right-4 z-50 mx-auto flex max-w-[480px] items-center justify-between gap-3"
      data-theme={dark ? "dark" : "light"}
      style={{ bottom: "calc(max(env(safe-area-inset-bottom, 0px), 12px) + 14px)" }}
    >
      <nav aria-label="Main" className="cq-nav-pill pointer-events-auto relative flex min-w-0 gap-1 p-1.5">
        {blob && (
          <span
            aria-hidden="true"
            className="cq-nav-blob pointer-events-none absolute bottom-1.5 top-1.5"
            style={{ left: blob.left, width: blob.width }}
          />
        )}
        {tabs.map((t, i) => (
          <Link
            key={t.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            to={t.to}
            onClick={() => trackClick(`nav_${t.key}`, { target: t.to })}
            aria-label={t.label}
            title={t.label}
            aria-current={t.active ? "page" : undefined}
            data-active={t.active ? "true" : undefined}
            className="cq-nav-tab relative z-10 flex items-center justify-center"
          >
            {t.key === "profile" ? (
              user ? (
                headshot ? (
                  <img src={headshot} alt="" width={32} height={32} className="cq-nav-avatar" onError={() => setImgFailed(true)} />
                ) : (
                  <span className="cq-nav-avatar cq-nav-initials">{getInitials(name || "You")}</span>
                )
              ) : (
                <PersonGlyph />
              )
            ) : (
              t.glyph
            )}
          </Link>
        ))}
      </nav>
      <button type="button" onClick={onSearch} aria-label="Search mics" title="Search mics" className="cq-nav-search pointer-events-auto flex shrink-0 items-center justify-center">
        <SearchGlyph />
      </button>
    </div>
  );
};

function readSavedMap(): boolean {
  try {
    return localStorage.getItem("comediq.openMics.viewMode") === "map";
  } catch {
    return false;
  }
}

export default BottomNavigation;
