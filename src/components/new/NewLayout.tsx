import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUp, Menu, X } from "lucide-react";
import { CONTACT_EMAIL, INSTAGRAM_APP, INSTAGRAM_MALEV } from "./micData";
import { Spark } from "./Starburst";
import NewSky from "./NewSky";
import FeedbackBar from "./FeedbackBar";
import { MicGlyph } from "./MicGlyph";
import { useFinePointer, useReducedMotion } from "./motion";
import "./newSite.css";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Instrument+Sans:wght@400;500;600;700&display=swap";

/** Top nav: the same four tabs as the Comediq app's bottom bar. */
export const NAV_ITEMS = [
  { to: "/perform", label: "Perform", note: "Find a mic" },
  { to: "/open-mics?view=map", label: "Map", note: "Mics near you" },
  { to: "/laugh", label: "Laugh", note: "Find a show" },
  { to: "/profile", label: "Profile", note: "Your sets and saves" },
];

/** The new site's own pages, kept in the footer. */
export const SITE_PAGES = [
  { to: "/new/work", label: "Mics", note: "Every room on the list" },
  { to: "/new/services", label: "Plans", note: "What it costs" },
  { to: "/new/about", label: "About", note: "Why Comediq exists" },
  { to: "/new/contact", label: "Contact", note: "Say hi" },
];

/** Until the app is live on the App Store, "Get the app" opens the beta sign-up form. Swap to APP_STORE_URL at launch. */
const GetTheApp = ({ className = "nq-btn nq-nav-cta", onClick }: { className?: string; onClick?: () => void }) => (
  <Link to="/new/beta" className={className} onClick={onClick}>
    Get the app
  </Link>
);

const Brand = () => (
  <Link to="/" className="nq-brand" aria-label="Comediq home">
    <img src="/brand/comediq-q-logo.png" alt="" width={30} height={30} />
    <span>
      Comediq
    </span>
  </Link>
);

const Nav = () => {
  const [open, setOpen] = useState(false);
  return (
    <header className="nq-nav">
      <div className="nq-nav-bar">
        <Brand />
        <nav className="nq-nav-links" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <GetTheApp />
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className="nq-menu-btn" aria-label="Open menu">
            <Menu size={20} aria-hidden="true" /> Menu
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="nq-menu-overlay" />
            <Dialog.Content className="nq-menu-panel nq-on-dark" aria-describedby={undefined}>
              <Dialog.Title className="nq-sr">Menu</Dialog.Title>
              <Dialog.Close className="nq-menu-close" aria-label="Close menu">
                <X size={20} aria-hidden="true" /> Close
              </Dialog.Close>
              <nav aria-label="Menu" style={{ marginTop: 24 }}>
                <Link className="nq-menu-link" to="/" onClick={() => setOpen(false)}>
                  Home
                </Link>
                {NAV_ITEMS.map((item) => (
                  <Link key={item.to} to={item.to} className="nq-menu-link" onClick={() => setOpen(false)}>
                    {item.label}
                  </Link>
                ))}
              </nav>
              <div style={{ marginTop: "auto", paddingTop: 32, display: "grid", gap: 12 }}>
                <GetTheApp className="nq-btn" onClick={() => setOpen(false)} />
                <a className="nq-link" href={`mailto:${CONTACT_EMAIL}`} style={{ color: "#fff" }}>
                  {CONTACT_EMAIL}
                </a>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </header>
  );
};

const TRAIL = [
  "/landing/proof-1.jpg",
  "/landing/proof-2.jpg",
  "/landing/perform.jpg",
  "/landing/proof-3.jpg",
  "/landing/watch.jpg",
  "/landing/proof-4.jpg",
  "/landing/hero.jpg",
  "/landing/proof-6.jpg",
];

/** Photos that trail the mouse across the footer. Mouse only, never with reduced motion. */
const useImageTrail = (enabled: boolean) => {
  const areaRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const area = areaRef.current;
    const layer = layerRef.current;
    if (!enabled || !area || !layer) return;
    // Warm the cache so the first photos do not pop in late.
    TRAIL.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
    let lastX = 0;
    let lastY = 0;
    let n = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const rect = area.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (Math.hypot(x - lastX, y - lastY) < 110) return;
      lastX = x;
      lastY = y;
      const img = document.createElement("img");
      img.src = TRAIL[n % TRAIL.length];
      img.alt = "";
      img.style.left = `${x - 90}px`;
      img.style.top = `${y - 65}px`;
      img.style.rotate = `${(n % 2 ? 1 : -1) * (4 + (n % 3) * 2)}deg`;
      n += 1;
      layer.appendChild(img);
      const enter = img.animate(
        [
          { opacity: 0, transform: "scale(0.9)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" },
      );
      enter.finished
        .then(() =>
          img.animate(
            [
              { opacity: 1, transform: "scale(1)" },
              { opacity: 0, transform: "scale(0.96)" },
            ],
            { duration: 420, delay: 520, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" },
          ).finished,
        )
        .catch(() => undefined)
        .finally(() => img.remove());
      while (layer.childElementCount > 9) layer.firstElementChild?.remove();
    };
    area.addEventListener("pointermove", onMove);
    return () => area.removeEventListener("pointermove", onMove);
  }, [enabled]);
  return { areaRef, layerRef };
};

const MarqueeText = () => (
  <span>
    Find a mic tonight <Spark /> {CONTACT_EMAIL} <Spark /> Get up, get better <Spark />
  </span>
);

const Footer = () => {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const { areaRef, layerRef } = useImageTrail(fine && !reduce);
  const year = new Date().getFullYear();
  useCurtainRise(areaRef, reduce);
  return (
    <footer className="nq-footer nq-on-dark" ref={areaRef as React.RefObject<HTMLElement>}>
      <div className="nq-trail" ref={layerRef} aria-hidden="true" />
      <div className="nq-footer-inner nq-footer-rise">
        <div className="nq-footer-top">
          <div style={{ display: "grid", gap: 14 }}>
            <span className="nq-footer-mic"><MicGlyph size={22} /></span>
            <h2 className="nq-dl" style={{ maxWidth: 760 }}>Your next five minutes start tonight.</h2>
            <p className="nq-small" style={{ color: "rgba(255,255,255,0.8)", marginTop: 8 }}>Got a mic we are missing?</p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="nq-dm nq-display" style={{ overflowWrap: "anywhere" }}>
              {CONTACT_EMAIL}
            </a>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0 24px" }}>
              <a className="nq-foot-link nq-label" href={INSTAGRAM_APP} target="_blank" rel="noopener noreferrer">
                Instagram @comediqapp
              </a>
              <a className="nq-foot-link nq-label" href={INSTAGRAM_MALEV} target="_blank" rel="noopener noreferrer">
                Instagram @malevcomedy
              </a>
              <Link className="nq-foot-link nq-label" to="/blog">
                Blog
              </Link>
            </div>
          </div>
          <Link to="/open-mics" className="nq-btn">
            Find a mic tonight
          </Link>
        </div>
      </div>
      <div className="nq-marquee" aria-hidden="true">
        <div className="nq-marquee-track">
          <MarqueeText />
          <MarqueeText />
          <MarqueeText />
          <MarqueeText />
        </div>
      </div>
      <div className="nq-footer-inner" style={{ paddingTop: 24 }}>
        <div className="nq-footer-bottom nq-small">
          <span>© {year} Comediq LLC</span>
          <nav aria-label="Footer">
            {SITE_PAGES.map((item) => (
              <Link key={item.to} className="nq-foot-link" to={item.to}>
                {item.label}
              </Link>
            ))}
            <Link className="nq-foot-link" to="/privacy">Privacy</Link>
            <Link className="nq-foot-link" to="/terms">Terms</Link>
          </nav>
          <a
            className="nq-foot-link"
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
              document.getElementById("nq-top")?.focus({ preventScroll: true });
            }}
          >
            Back to top <ArrowUp size={14} aria-hidden="true" style={{ marginLeft: 6 }} />
          </a>
        </div>
      </div>
    </footer>
  );
};

/**
 * As the page (the "curtain") slides up off the footer, the footer's content
 * rises the last few pixels into place. Scroll linked, transform only (it
 * never fades, so the footer is readable in any state), and off with reduced motion.
 */
function useCurtainRise(footerRef: React.RefObject<HTMLElement | HTMLDivElement>, reduce: boolean) {
  useEffect(() => {
    const footer = footerRef.current;
    const rise = footer?.querySelector<HTMLElement>(".nq-footer-rise");
    if (!footer || !rise) return;
    if (reduce) {
      rise.style.transform = "";
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const main = document.getElementById("nq-main");
      if (!main) return;
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - main.getBoundingClientRect().bottom) / Math.max(1, Math.min(footer.offsetHeight, vh) * 0.7)));
      rise.style.transform = `translateY(${((1 - p) * 56).toFixed(1)}px)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [footerRef, reduce]);
}

/**
 * One scroll reveal system for the whole new site. Elements marked
 * data-reveal ("head", "card", "fade" or plain) ease up into place once,
 * the first time they come into view. Siblings inside a data-stagger parent
 * are delayed 30ms apart (capped), so lists arrive as a ripple rather than
 * one block. The CSS only hides anything once this has run, and never with
 * reduced motion.
 */
function useReveal(rootRef: React.RefObject<HTMLDivElement>, key: string) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-shown", "");
          io.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px 6% 0px", threshold: 0.01 },
    );
    // Tracked per run, not with an attribute, so a re-run of this effect
    // (React StrictMode in dev does that) observes everything again.
    const watched = new WeakSet<Element>();
    const scan = () => {
      root.querySelectorAll<HTMLElement>("[data-reveal]:not([data-shown])").forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        const parent = el.parentElement?.closest("[data-stagger]");
        if (parent) {
          const siblings = Array.from(parent.querySelectorAll("[data-reveal]"));
          const i = Math.min(10, Math.max(0, siblings.indexOf(el)));
          el.style.setProperty("--nq-d", `${i * 30}ms`);
        }
        io.observe(el);
      });
    };
    scan();
    root.classList.add("nq-js");
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [rootRef, key]);
}

type ViewTransition = { finished: Promise<void>; skipTransition: () => void };
let activeTransition: ViewTransition | null = null;

/**
 * Smooth page changes inside /new. Clicks on links to other /new pages go
 * through the View Transitions API: the new page fades up over the old one,
 * and a mic card grows into the mic page's poster. A second click skips the
 * running transition and starts the new one, so it never blocks. Browsers
 * without the API get a short CSS fade on the new page instead (.nq-no-vt),
 * and reduced motion gets a plain, instant page change.
 */
function usePageTransitions(reduce: boolean) {
  const navigate = useNavigate();
  useEffect(() => {
    const doc = document as Document & { startViewTransition?: (cb: () => Promise<void> | void) => ViewTransition };
    if (!doc.startViewTransition) return;
    const onClick = (e: MouseEvent) => {
      if (reduce || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (!(url.pathname === "/" || url.pathname === "/new" || url.pathname.startsWith("/new/"))) return;
      if (url.pathname === window.location.pathname) return;
      e.preventDefault();
      const to = url.pathname + url.search + url.hash;

      const marked: HTMLElement[] = [];
      // Only a mic card morphs. Anything else (say "Next up" on a mic page)
      // is a plain page change, so the old poster must not fly in from offscreen.
      document.querySelectorAll<HTMLElement>(".nq-main [style*='view-transition-name']").forEach((el) => {
        el.style.viewTransitionName = "none";
      });
      if (a.dataset.vt === "mic") {
        a.style.viewTransitionName = "nq-mic-card";
        marked.push(a);
        const title = a.querySelector<HTMLElement>("[data-vt-title]");
        if (title) {
          title.style.viewTransitionName = "nq-mic-title";
          marked.push(title);
        }
      }
      activeTransition?.skipTransition();
      const vt = doc.startViewTransition(async () => {
        marked.forEach((el) => (el.style.viewTransitionName = ""));
        flushSync(() => navigate(to));
        // Land the new page at the top before its snapshot, not wherever the old page was scrolled.
        if (!url.hash) window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
        // Wait for the lazy page to mount before the new snapshot is taken.
        const started = performance.now();
        while (!document.querySelector(`.nq[data-path="${CSS.escape(url.pathname)}"] .nq-main > :not(.nq-sky)`) && performance.now() - started < 600) {
          // setTimeout, not requestAnimationFrame: rendering is paused while
          // this callback runs, so a frame callback would never come.
          await new Promise((r) => window.setTimeout(r, 16));
        }
      });
      activeTransition = vt;
      vt.finished.finally(() => {
        if (activeTransition === vt) activeTransition = null;
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [navigate, reduce]);
}

/** Shell for every page of the new site: fonts, skip link, nav, curtain footer. */
const NewLayout = ({ children }: { children: ReactNode }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  const hasVT = typeof document !== "undefined" && "startViewTransition" in document;
  useReveal(rootRef, pathname);
  usePageTransitions(reduce);

  // Warm the other new pages' code once the browser is idle, so a page change
  // never waits on a download mid-transition.
  useEffect(() => {
    const warm = () => {
      import("@/pages/new/NewHome");
      import("@/pages/new/NewWork");
      import("@/pages/new/NewMic");
      import("@/pages/new/NewServices");
      import("@/pages/new/NewAbout");
      import("@/pages/new/NewContact");
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(warm);
    else window.setTimeout(warm, 1200);
  }, []);

  // The live site paints the page itself dark. On the new site the canvas
  // behind everything is cream, so overscroll and page changes never flash dark.
  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.backgroundColor;
    html.style.backgroundColor = "#F4EDE1";
    return () => {
      html.style.backgroundColor = before;
    };
  }, []);

  return (
  <div ref={rootRef} className={`nq${hasVT ? "" : " nq-no-vt"}`} data-path={pathname} id="nq-top" tabIndex={-1} style={{ outline: "none" }}>
    <Helmet>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href={FONTS} />
    </Helmet>
    <a href="#nq-main" className="nq-skip">Skip to content</a>
    <Nav />
    <main id="nq-main" className="nq-main" tabIndex={-1} style={{ outline: "none" }}>
      <NewSky />
      <FeedbackBar />
      {children}
    </main>
    <Footer />
  </div>
  );
};

export default NewLayout;
