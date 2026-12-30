import { useEffect, useRef } from "react";
import { mountMic } from "./micEngine";
import { useReducedMotion } from "./motion";

/**
 * The hero microphone: a floppy mic with "Comediq" down the handle. It waves
 * on its own, bends when you drag it, and thumps when you tap it. Takes the
 * place of RibbonHero (kept, unused). The drawing lives in micEngine.ts.
 *
 * Purely decorative, so the canvas is hidden from screen readers; the page
 * says the same thing in text.
 */
const MicHero = () => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!boxRef.current || !canvasRef.current) return;
    return mountMic(boxRef.current, canvasRef.current, reduce);
  }, [reduce]);

  return (
    <div ref={boxRef} className="nq-ribbon-box nq-mic-box">
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
};

export default MicHero;
