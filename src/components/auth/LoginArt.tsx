import { useState } from "react";

/**
 * The three login looks from the design board (Big mic, Skyline, The Q).
 * Each visit to the sign-in page shows the next one, so a person sees a
 * different one on each login attempt. Saved on this device.
 */
export const LOGIN_ARTS = [
  { key: "mic", head: "Your next set starts here.", sub: "Mics, shows and your sets in one place." },
  { key: "city", head: "Every stage in the city.", sub: "Find a mic or a show tonight." },
  { key: "guy", head: "Your mic is waiting.", sub: "Sign in and grab your spot." },
] as const;

export type LoginArt = (typeof LOGIN_ARTS)[number];

const KEY = "comediq-login-art";

export function useRotatingLoginArt(): LoginArt {
  const [art] = useState<LoginArt>(() => {
    let i = 0;
    try {
      const raw = window.localStorage.getItem(KEY);
      const last = raw === null ? -1 : Number(raw);
      i = Number.isFinite(last) ? (last + 1) % LOGIN_ARTS.length : 0;
      window.localStorage.setItem(KEY, String(i));
    } catch {
      i = Math.floor(Math.random() * LOGIN_ARTS.length);
    }
    return LOGIN_ARTS[i];
  });
  return art;
}

const HEAD: React.CSSProperties = {
  fontFamily: "Archivo, 'Bricolage Grotesque', sans-serif",
  fontWeight: 800,
  letterSpacing: "-0.03em",
  textTransform: "uppercase",
  lineHeight: 0.95,
};

/** Big panel for computers (left side of the page). */
export function LoginArtPanel({ art }: { art: LoginArt }) {
  return (
    <div className="relative hidden overflow-hidden lg:flex lg:w-[58%] flex-col justify-between p-10 text-white">
      <img className="absolute inset-0 h-full w-full object-cover" src={`/login/${art.key}.webp`} alt="" />
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(to bottom, rgba(8,20,43,0.25), rgba(8,20,43,0) 35%, rgba(8,20,43,0.75))" }}
      />
      <p className="relative z-10 text-[20px] font-bold text-[#F4EDE1]">Comediq</p>
      <div className="relative z-10">
        <p className="text-[clamp(2.25rem,4vw,3.5rem)] text-[#F4EDE1]" style={HEAD}>
          {art.head}
        </p>
        <p className="mt-2 text-[15px] text-white/85">{art.sub}</p>
      </div>
    </div>
  );
}

/** Banner on top for phones and tablets. */
export function LoginArtBanner({ art }: { art: LoginArt }) {
  return (
    <div className="relative -mx-6 -mt-12 mb-6 h-[300px] w-[calc(100%+3rem)] overflow-hidden lg:hidden">
      <img className="absolute inset-0 h-full w-full object-cover" src={`/login/${art.key}-720.webp`} alt="" />
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(to bottom, rgba(8,20,43,0.2), rgba(8,20,43,0.05) 40%, rgba(8,20,43,0.85))" }}
      />
      <p className="absolute left-5 top-5 text-[17px] font-bold text-[#F4EDE1]">Comediq</p>
      <div className="absolute bottom-5 left-5 right-5">
        <p className="text-[30px] text-[#F4EDE1]" style={HEAD}>
          {art.head}
        </p>
        <p className="mt-1 text-[13px] text-white/85">{art.sub}</p>
      </div>
    </div>
  );
}
