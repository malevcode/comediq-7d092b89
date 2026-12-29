import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus } from "lucide-react";

export const WAYS = [
  {
    n: "01",
    title: "Perform",
    body: "Find an open mic tonight by day, neighborhood or price, sign up, and keep track of every set you do.",
    tags: ["Open mics", "Map", "Sign-ups", "Set tracker"],
    links: [
      { to: "/perform", label: "Find a mic" },
      { to: "/track-sets", label: "Track your sets" },
    ],
  },
  {
    n: "02",
    title: "Laugh",
    body: "Browse stand-up shows near you, keep a list of the comedians you have seen live, and rate the shows you go to.",
    tags: ["Shows", "Map", "Ratings"],
    links: [{ to: "/laugh", label: "Find a show" }],
  },
  {
    n: "03",
    title: "Host",
    body: "Run a mic? Put it on the list and take sign-ups on Comediq in about two minutes. It is free, and those mics are featured at the top of tonight's list.",
    tags: ["List a mic", "Sign-up sheet", "Featured spot"],
    links: [
      { to: "/host/start", label: "Take sign-ups" },
      { to: "/v3/listing", label: "Add a mic" },
    ],
  },
  {
    n: "04",
    title: "LaughPass",
    body: "A monthly pass to pro NYC comedy shows. Tickets you can roll over or give to a friend, from $10.00 a month.",
    tags: ["Pro shows", "Roll over", "Share with friends"],
    links: [{ to: "/showtn", label: "See LaughPass" }],
  },
];

/** The four things Comediq does, as an expandable list (Kringle's "Things we twist"). */
const WaysIn = () => {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="nq-ways" data-stagger>
      {WAYS.map((way, i) => {
        const isOpen = open === i;
        const panelId = `nq-way-${i}`;
        return (
          <div key={way.n} className="nq-way" data-reveal="card">
            <h3 style={{ margin: 0 }}>
              <button
                type="button"
                className="nq-way-btn"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <span className="nq-ts nq-num">{way.n}</span>
                <span className="nq-dm">{way.title}</span>
                <span className="nq-way-icon" aria-hidden="true">
                  <Plus size={22} />
                </span>
              </button>
            </h3>
            <div className="nq-way-panel" data-open={isOpen} id={panelId}>
              <div>
                <div className="nq-way-inner">
                  <p className="nq-bl">{way.body}</p>
                  <div style={{ display: "grid", gap: 16 }}>
                    <div className="nq-tags">
                      {way.tags.map((tag) => (
                        <span key={tag} className="nq-tag nq-small">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 24px", alignItems: "center" }}>
                      {way.links.map((link, j) => (
                        <Link key={link.to} to={link.to} className={j === 0 ? "nq-btn nq-btn-2" : "nq-link"}>
                          {link.label} <ArrowRight size={18} aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default WaysIn;
