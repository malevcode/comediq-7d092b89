import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import Starburst from "@/components/new/Starburst";
import { MicGlyph } from "@/components/new/MicGlyph";

export const NotFoundBody = () => (
  <section className="nq-paper" style={{ padding: "clamp(140px, 12.5vw, 160px) var(--nq-pad-x)", minHeight: "86vh" }}>
    <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 36, justifyItems: "start" }}>
      <Starburst fill="#1E4894" ink="#FFFFFF" size="clamp(1.4rem, 3vw, 2rem)" style={{ width: "clamp(150px, 17vw, 210px)" }}>
        <MicGlyph size="1.6em" style={{ display: "block", margin: "0 auto 4px", transform: "rotate(-18deg)" }} />
        404
      </Starburst>
      <h1 className="nq-dl" style={{ maxWidth: 900 }}>This one bombed.</h1>
      <p className="nq-bl" style={{ maxWidth: 620 }}>
        The page you are after is not on the lineup anymore. Let us get you back to a room that is open.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
        <Link to="/new" className="nq-btn">
          Back to the homepage <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link to="/new/work" className="nq-link">
          See every mic
        </Link>
      </div>
    </div>
  </section>
);

const NewNotFound = () => (
  <NewLayout>
    <SEO title="Page Not Found | Comediq" description="This page bombed. Head back to the Comediq homepage and find a mic." noindex />
    <NotFoundBody />
  </NewLayout>
);

export default NewNotFound;
