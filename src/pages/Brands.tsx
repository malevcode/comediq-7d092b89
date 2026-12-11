import { Link } from "react-router-dom";
import SEO from "@/components/SEO";
import Wordmark from "@/components/Wordmark";
import HamburgerMenu from "@/components/HamburgerMenu";
import { ForBrandsDetails } from "@/components/landing/ForBrands";
import "@/components/landing/landing.css";

/**
 * /brands: the full "For brands" page. Same look as the homepage (lp styles),
 * same copy as the homepage teaser, plus "What you get" and "How it works".
 * Title and description come from the shared SEO catalogue (seoShared.js).
 * The site-wide SiteFooter (rendered in App) supplies the footer.
 */
const Brands = () => (
  <div className="lp relative overflow-x-hidden">
    <SEO url="https://comediq.com/brands" />
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
      <Wordmark />
      <nav className="hidden items-center gap-7 text-sm font-medium md:flex" aria-label="Main">
        <Link to="/" className="hover:text-[var(--lp-accent)]">Home</Link>
        <Link to="/perform" className="hover:text-[var(--lp-accent)]">Perform</Link>
        <Link to="/laugh" className="hover:text-[var(--lp-accent)]">Laugh</Link>
        <Link to="/brands" aria-current="page" className="text-[var(--lp-accent)]">For brands</Link>
      </nav>
      <div className="md:hidden">
        <HamburgerMenu />
      </div>
    </header>
    <main>
      <ForBrandsDetails />
    </main>
  </div>
);

export default Brands;
