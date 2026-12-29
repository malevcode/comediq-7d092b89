import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { MIC_OF_THE_MONTH_WINNER, isExternalVotingLink, micOfTheMonthCta, votingHref } from "@/config/micOfTheMonth";
import { NEW_SITE_KIND_WORDS } from "@/config/newSiteKindWords";
import type { OpenMic } from "@/types/openMic";
import CardDeck, { type DeckCard } from "./CardDeck";
import Starburst from "./Starburst";
import { cleanName, shortTime, whereLabel } from "./micData";

/**
 * Kringle's "Kind words" deck, without invented testimonials: the real Mic of
 * the Month result, an invite to vote, and a card for hosts. Real quotes are
 * added only through src/config/newSiteKindWords.ts.
 */
const KindWords = ({ mics }: { mics: OpenMic[] }) => {
  const winner = MIC_OF_THE_MONTH_WINNER;
  const winnerMic = winner ? mics.find((m) => m.uniqueIdentifier === winner.micId) : undefined;
  const vote = votingHref();
  const VoteLink = ({ children }: { children: React.ReactNode }) =>
    isExternalVotingLink() ? (
      <a href={vote} target="_blank" rel="noopener noreferrer" className="nq-btn nq-btn-light">
        {children}
      </a>
    ) : (
      <Link to={vote} className="nq-btn nq-btn-light">
        {children}
      </Link>
    );

  const cards: DeckCard[] = [];

  if (winner) {
    const name = winnerMic ? cleanName(winnerMic.openMic) : "Last month's winner";
    cards.push({
      key: "winner",
      bg: "#1E4894",
      ink: "#FFFFFF",
      label: `${winner.month} Mic of the Month: ${name}, ${winner.votes} votes`,
      content: (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <p className="nq-label">{winner.month} Mic of the Month</p>
            <Starburst fill="#8FC2F5" ink="#0C1D3D" size="0.95rem" style={{ width: 104, marginTop: -8, marginRight: -8 }}>
              <span className="nq-num" style={{ display: "block", fontSize: "1.9em" }}>{winner.votes}</span>
              votes
            </Starburst>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <p className="nq-dm nq-display">{name}</p>
            {winnerMic ? (
              <p className="nq-b" style={{ color: "rgba(255,255,255,0.88)" }}>
                {winnerMic.day}s at {shortTime(winnerMic.startTime)}, {whereLabel(winnerMic)}. Picked by comics in the monthly vote.
              </p>
            ) : null}
          </div>
          {winnerMic?.slug ? (
            <Link to={`/new/work/${winnerMic.slug}`} className="nq-link" style={{ color: "#fff" }}>
              See the mic <ArrowRight size={18} aria-hidden="true" />
            </Link>
          ) : null}
        </>
      ),
    });
  }

  NEW_SITE_KIND_WORDS.forEach((word, i) => {
    cards.push({
      key: `quote-${i}`,
      bg: i % 2 ? "#FFFFFF" : "#173A7A",
      ink: i % 2 ? "#0C1D3D" : "#FFFFFF",
      label: `Quote from ${word.name}`,
      content: (
        <>
          <p className="nq-ts">“{word.quote}”</p>
          <p className="nq-label">
            {word.name}
            {word.role ? `, ${word.role}` : ""}
          </p>
        </>
      ),
    });
  });

  cards.push({
    key: "vote",
    bg: "#8FC2F5",
    ink: "#0C1D3D",
    label: "Vote for this month's Mic of the Month",
    content: (
      <>
        <p className="nq-label">{micOfTheMonthCta()}</p>
        <p className="nq-dm nq-display">Your favorite room could be next.</p>
        <p className="nq-b">Comics vote every month for the mic they love most. The winner gets a month on the front page.</p>
        <div>
          <VoteLink>Cast your vote</VoteLink>
        </div>
      </>
    ),
  });

  cards.push({
    key: "host",
    bg: "#FFFFFF",
    ink: "#0C1D3D",
    label: "For hosts: take sign-ups on Comediq",
    content: (
      <>
        <p className="nq-label">For hosts</p>
        <p className="nq-dm nq-display">Run a mic? Get it in the running.</p>
        <p className="nq-b">Take sign-ups on Comediq in about two minutes. It is free.</p>
        <div>
          <Link to="/host/start" className="nq-btn">
            Take sign-ups
          </Link>
        </div>
      </>
    ),
  });

  return (
    <div data-reveal="card">
      <CardDeck cards={cards} />
    </div>
  );
};

export default KindWords;
