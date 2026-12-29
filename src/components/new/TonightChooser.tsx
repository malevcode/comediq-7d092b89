import { Link } from "react-router-dom";
import { ArrowRight, Mic, Laugh } from "lucide-react";

/**
 * "What are you doing tonight?" with two big answers, Perform and Laugh
 * (Adam, 2026-12-29). The first thing on the /new home page, so a comic and
 * an audience member each get their own door before anything else.
 *
 * Perform goes to the live mic list (/perform), Laugh to shows (/laugh).
 * Polish pass: two big glass tiles (blue glass and sky glass) with a plain
 * line under each word, so the choice reads in one glance.
 */
const TonightChooser = () => (
  <div className="nq-choose" role="group" aria-labelledby="nq-choose-q">
    <h2 id="nq-choose-q" className="nq-choose-q">What are you doing tonight?</h2>
    <div className="nq-choose-grid">
      <Link to="/perform" className="nq-choice nq-choice-perform">
        <Mic className="nq-choice-icon" aria-hidden="true" />
        <span className="nq-choice-text">
          <span className="nq-choice-word">Perform</span>
          <span className="nq-choice-sub">Find an open mic and get up</span>
        </span>
        <ArrowRight className="nq-choice-arrow" aria-hidden="true" />
      </Link>
      <Link to="/laugh" className="nq-choice nq-choice-laugh">
        <Laugh className="nq-choice-icon" aria-hidden="true" />
        <span className="nq-choice-text">
          <span className="nq-choice-word">Laugh</span>
          <span className="nq-choice-sub">Find a show to watch</span>
        </span>
        <ArrowRight className="nq-choice-arrow" aria-hidden="true" />
      </Link>
    </div>
  </div>
);

export default TonightChooser;
