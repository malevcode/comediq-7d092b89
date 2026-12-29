import { Link } from "react-router-dom";
import { linkManager } from "@/utils/linkManager";
import { PREMIUM_INTEREST_FORM_URL } from "@/config/premium";
import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const SiteFooter = () => {
  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const boroughs = ['Manhattan', 'Brooklyn', 'Queens', 'Bronx', 'Staten Island'];
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTopButton = (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      // Palette only (2026-12-29): royal glass with a cream arrow, no orange.
      className={`fixed bottom-32 right-11 z-50 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-[#1E4894]/90 text-[#F4EDE1] shadow-[0_8px_20px_rgba(30,72,148,0.28)] backdrop-blur-md transition duration-300 hover:bg-[#173A7A] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#8FC2F5] ${
        showScrollTop ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-full opacity-0'
      } keyboard-fixed-hide`}
      aria-label="Scroll to top"
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );

  return (
    <footer className="keyboard-fixed-hide site-footer-glass relative mt-0 border-t py-12 pt-8 text-[#07111f] dark:text-white">
      {hasMounted ? createPortal(scrollTopButton, document.body) : null}
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 ml-6 gap-6 sm:gap-8 mr-6">
          {/* Browse by Day */}
          <div>
            <h2 className="font-bold mb-4 text-lg">Browse by Day</h2>
            <ul className="space-y-2">
              {daysOfWeek.map(day => (
                <li key={day}>
                  <Link 
                    to={linkManager.openMicsFilteredByDay(day)} 
                    className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]"
                  >
                    {day} Mics
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          
          {/* Browse by Borough */}
          <div>
            <h2 className="font-bold mb-4 text-lg">Browse by Borough</h2>
            <ul className="space-y-2">
              {boroughs.map(borough => (
                <li key={borough}>
                  <Link 
                    to={linkManager.openMicsFilteredByBorough(borough)} 
                    className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]"
                  >
                    {borough} Open Mics
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          
          {/* Popular Searches */}
          <div>
            <h2 className="font-bold mb-4 text-lg">Popular Searches</h2>
            <ul className="space-y-2">
              <li>
                <Link 
                  to={linkManager.freeMics()} 
                   className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]"
                >
                  Free Open Mics
                </Link>
              </li>
              <li>
                <Link 
                  to={linkManager.beginnerMics()} 
                   className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]"
                >
                  Beginner Mics
                </Link>
              </li>
              <li>
                <Link 
                  to={linkManager.openMicsFilteredByBorough('Manhattan')} 
                   className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]"
                >
                  Manhattan Mics
                </Link>
              </li>
              <li>
                <Link 
                  to={linkManager.openMicsFilteredByBorough('Brooklyn')} 
                   className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]"
                >
                  Brooklyn Mics
              </Link>
            </li>
          </ul>
          </div>
          
          {/* Company */}
          <div>
            <h2 className="font-bold mb-4 text-lg">Comediq</h2>
            <ul className="space-y-2">
              <li>
                <Link to="/" className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/open-mics" className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]">
                  All Open Mics
                </Link>
              </li>
              <li>
                <Link to="/adminconfirm" className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]">
                  Help confirm mics
                </Link>
              </li>
              <li>
                <Link to="/cancelled" className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]">
                  Cancelled mics
                </Link>
              </li>
              <li>
                <Link to="/historical-mics" className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]">
                  Historical mics
                </Link>
              </li>
              <li>
                <a
                  href={PREMIUM_INTEREST_FORM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]"
                >
                  Get Premium Free
                </a>
              </li>
              <li>
                <Link to="/privacy" className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-[#07111f]/70 hover:text-[#1a5fb4] transition text-sm dark:text-white/70 dark:hover:text-[#1a5fb4]">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/blog" className="text-sm text-muted-foreground transition-colors hover:text-accent">
                  Blog
                </Link>
              </li>
            </ul>
          </div>
        </div>
        
        {/* Origin Story */}
        <div className="mt-8 ml-6 mr-6 mb-8 border-t border-[#07111f]/10 pt-6 dark:border-white/10">
          <p className="text-xs text-[#07111f]/60 mb-2 dark:text-white/60">
            Started as a Google Sheet tracking all of NYC's open mics, still publicly editable here
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#07111f]/60 mb-2 dark:text-white/60">
            <a
              href="https://docs.google.com/spreadsheets/d/1wROLFgLrbgP1aP_b9VIJn0QzbGzmifT9r7CV15Lw7Mw/edit?usp=drivesdk"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#1a5fb4] transition-colors underline dark:hover:text-[#1a5fb4]"
            >
              View Open Mics Data
            </a>
            <span>•</span>
            <span>Made by @malevcomedy</span>
          </div>
          <p className="text-[10px] text-[#07111f]/60 leading-relaxed mb-4 dark:text-white/60">
            ComediQ is not an AI comedy writer. Your comedy comes from your unique experience and performance personality.
          </p>
        </div>
        
        {/* Copyright */}
        <div className="border-t border-[#07111f]/10 pt-4 dark:border-white/10">
          <p className="text-xs text-[#07111f]/60 dark:text-white/60">
            © {new Date().getFullYear()} Comediq. All rights reserved.
          </p>
          <p className="text-xs text-[#07111f]/60 mt-1 dark:text-white/60">
            By comedians, for comedians.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
