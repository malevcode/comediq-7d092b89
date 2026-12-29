import { Plus } from "lucide-react";
import { FAQ } from "./faq";
import { MicGlyph } from "./MicGlyph";

/**
 * The questions accordion (native details/summary, so it works with no
 * script and with any keyboard). Each row starts with the mic glyph; the
 * toggle is a clear glass square that turns blue glass when open.
 */
const FaqList = ({ items = FAQ, limit }: { items?: { q: string; a: string }[]; limit?: number }) => (
  <div className="nq-faq" data-stagger>
    {items.slice(0, limit ?? items.length).map((item) => (
      <details key={item.q} data-reveal="fade">
        <summary>
          <span className="nq-faq-q">
            <MicGlyph size={20} className="nq-faq-mic" />
            <span className="nq-ts">{item.q}</span>
          </span>
          <span className="nq-way-icon" aria-hidden="true">
            <Plus size={22} />
          </span>
        </summary>
        <div>
          <p className="nq-bl">{item.a}</p>
        </div>
      </details>
    ))}
  </div>
);

export default FaqList;
