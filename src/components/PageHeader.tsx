import { Link, NavLink } from "react-router-dom";
import { ReactNode, useLayoutEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import HamburgerMenu from "@/components/HamburgerMenu";
import { TopAdBar } from "@/components/TopAdBar";
import "@/components/glassHeader.css";

interface PageHeaderProps {
  title?: string;
  subtitle?: string;
  children?: ReactNode;
  className?: string;
}

/** Same four tabs as the app's bottom bar and the home page's glass bar. */
const TABS = [
  { to: "/perform", label: "Perform" },
  { to: "/open-mics?view=map", label: "Map" },
  { to: "/laugh", label: "Laugh" },
  { to: "/profile", label: "Profile" },
];

/**
 * The glass top bar, on every page (Dec 30, 2026). Matches the home page's
 * bar: Comediq on the left, Perform / Map / Laugh / Profile, and one
 * "Get the app" button (the beta form until the app is on the App Store).
 * On phones it is the logo and the menu; the app-style bottom bar does the
 * rest. Settings, admin and sign out stay in the menu. The old navy bar is
 * kept, unused, in PageHeaderClassic.tsx.
 */
const PageHeader = ({ title, subtitle, children, className = "" }: PageHeaderProps) => {
  const { isAdmin } = useAuth();
  const navRef = useRef<HTMLElement | null>(null);

  // Pages offset their content by --nav-height, so keep publishing it.
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const publish = () => document.documentElement.style.setProperty("--nav-height", `${el.getBoundingClientRect().height}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const label = title && title !== "Comediq" ? title : subtitle;

  return (
    <nav ref={navRef} className="cq-glass-header" aria-label="Site">
      <div className="cq-glass-bar">
        <div className="flex min-w-0 items-center">
          <Link to="/" className="cq-glass-brand" aria-label="Comediq home">
            <img src="/brand/comediq-q-logo.png" alt="" width={30} height={30} />
            <span>
              comediq<sup aria-hidden="true">®</sup>
            </span>
          </Link>
          {label && <span className="cq-glass-sub">{label}</span>}
        </div>
        <div className="cq-glass-links">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to}>
              {t.label}
            </NavLink>
          ))}
        </div>
        <div className="cq-glass-right">
          {children}
          <Link to="/new/beta" className="cq-glass-cta">
            Get the app
          </Link>
          {/* Menu: always on phones, kept on computers for admins. */}
          <div className={`cq-glass-menu ${isAdmin ? "" : "cq-hide-desktop"} ${className}`}>
            <HamburgerMenu />
          </div>
        </div>
      </div>
      <TopAdBar />
    </nav>
  );
};

export default PageHeader;
