import { useParams, Link, useNavigate, useSearchParams, Navigate } from "react-router-dom";
import { micSlug, currentMicSlug, micPath, venuePath, eventSchema, breadcrumbSchema, graph, slugify as seoSlugify, formatVerified, micMeta, micDescription, micFaqs, faqSchema } from "@/lib/seoShared";
import { useOpenMics } from "@/hooks/useOpenMics";
import { useMicRatings } from "@/hooks/useMicRatings";
import { generateVenueSlug, parseVenueSlug, slugify } from "@/utils/slugify";
import { linkManager } from "@/utils/linkManager";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Heart, ExternalLink, Navigation } from "lucide-react";
import { WentUpToggle } from "@/components/mic/WentUpToggle";
import ClaimMicButton from "@/components/host/ClaimMicButton";
import ClaimThisMicLink from "@/components/host/ClaimThisMicLink";
import EditMicButton from "@/components/mic/EditMicButton";
import { useAuth } from "@/contexts/AuthContext";
import PageHeader from "@/components/PageHeader";
import { ComediqSticker } from "@/components/ComediqSticker";
import { factsOf, igHandleOf, metaLine, takesSignupsHere } from "@/utils/micFacts";

function getMapUrl(location: string, venueName: string) {
  const searchQuery = encodeURIComponent(`${venueName}, ${location}`);
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  return isIOS
    ? `https://maps.apple.com/?q=${searchQuery}`
    : `https://www.google.com/maps/search/?api=1&query=${searchQuery}`;
}

const MicDetailPage = () => {
  const { venueSlug, slug } = useParams<{ venueSlug?: string; slug?: string }>();
  const [searchParams] = useSearchParams();
  const idParam = searchParams.get('id');
  const navigate = useNavigate();
  const { data: mics, isLoading } = useOpenMics();
  const { user } = useAuth();

  // Prefer unique_identifier when provided (disambiguates mics that share venue+neighborhood)
  const mic = mics?.find(m => {
    if (idParam) return m.uniqueIdentifier === idParam;
    if (slug) return micSlug(m) === slug || micSlug(m) === currentMicSlug(slug);
    return `${slugify(m.venueName)}-${slugify(m.neighborhood)}` === venueSlug;
  }) ?? (slug ? mics?.find(m => seoSlugify(m.openMic) === slug) : undefined);

  const { userRating, ratingCounts, rateMic, removeRating, isRating } = useMicRatings(mic?.uniqueIdentifier || '');

  // Find similar mics (same borough, day, or cost)
  const similarMics = mics?.filter(m => {
    if (!mic || m.uniqueIdentifier === mic.uniqueIdentifier) return false;
    return m.borough === mic.borough || m.day === mic.day || m.cost === mic.cost;
  }).slice(0, 6);

  if (isLoading) {
    return <div className="container mx-auto px-4 py-16">Loading...</div>;
  }

  if (!mic) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">Open Mic Not Found</h1>
        <p className="mb-4">The open mic you're looking for doesn't exist.</p>
        <Button onClick={() => navigate('/open-mics')}>Browse All Mics</Button>
      </div>
    );
  }

  // Legacy /mics/:venueSlug and ?id= links move to the canonical /mic/:slug page.
  if (!slug || idParam || micSlug(mic) !== slug) {
    return <Navigate to={micPath(mic)} replace />;
  }

  const description = micDescription(mic, mics);
  const faqs = micFaqs(mic);
  const structuredData = graph(
    eventSchema(mic),
    faqSchema(faqs),
    breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Open Mics', path: '/open-mics' },
      ...(mic.borough ? [{ name: mic.borough, path: `/open-mics/${seoSlugify(mic.borough)}` }] : []),
      { name: mic.openMic, path: micPath(mic) },
    ]),
  );

  const titleTextClass = "text-[#07111f] dark:text-white";
  const mutedTextClass = "text-[#07111f]/60 dark:text-white/60";
  const descriptionTextClass = "text-[#07111f]/70 dark:text-white/80";
  const panelClass = "border border-[#07111f]/10 bg-white/25 text-[#07111f] shadow-[0_30px_100px_rgba(4,20,55,0.18),0_10px_32px_rgba(4,20,55,0.10)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#102a53]/20 dark:text-white dark:shadow-[0_30px_100px_rgba(2,10,30,0.44),0_10px_32px_rgba(2,10,30,0.28)]";
  const chipClass = "rounded-full border border-[#07111f]/10 bg-white/25 px-3 py-1.5 text-[11px] uppercase tracking-[0.15em] text-[#07111f] shadow-[0_18px_60px_rgba(2,10,30,0.14),0_6px_20px_rgba(2,10,30,0.08)] backdrop-blur-2xl transition hover:bg-white/35 dark:border-white/20 dark:bg-[#102a53]/20 dark:text-white dark:hover:bg-white/20 dark:shadow-[0_20px_70px_rgba(2,10,30,0.34)]";

  const Attr = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="rounded-xl border border-[#07111f]/10 bg-white/25 p-3 shadow-[0_20px_70px_rgba(2,10,30,0.14),0_8px_24px_rgba(2,10,30,0.08)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#102a53]/20 dark:shadow-[0_24px_80px_rgba(2,10,30,0.34)]">
      <div className={`mb-1 text-[10px] uppercase tracking-[0.2em] ${mutedTextClass}`}>{label}</div>
      <div className={`break-words text-sm md:text-base ${titleTextClass}`}>{value}</div>
    </div>
  );

  const facts = factsOf(mic);
  const igHandle = igHandleOf(mic);
  const mapUrl = getMapUrl(mic.location, mic.venueName);

  // Plain blue-and-white surfaces. No pill shapes, no uppercase.
  const cardClass =
    "rounded-2xl border border-[#07111f]/10 bg-white/25 p-5 backdrop-blur-2xl dark:border-white/10 dark:bg-[#102a53]/20 md:p-6";
  const linkClass = "text-[#1a5fb4] hover:underline dark:text-[#8ec5ff]";
  const headingStyle: React.CSSProperties = {
    fontFamily: "Archivo, 'Instrument Sans', system-ui, sans-serif",
    fontStretch: "112%",
    fontWeight: 800,
    letterSpacing: "-0.03em",
  };

  return (
    <>
      {/* The SEO block is unchanged: same title, meta, keywords and structured
          data as before, so the search listing does not move. */}
      <SEO
        {...micMeta(mic)}
        keywords={`${mic.venueName} open mic, ${mic.neighborhood} comedy, ${mic.borough} open mic, ${mic.day} comedy NYC, ${mic.cost === 'Free' ? 'free' : 'paid'} open mic`}
        url={`https://comediq.com${micPath(mic)}`}
        type="article"
        structuredData={structuredData}
      />

      <PageHeader title={mic.openMic} subtitle={`${mic.venueName} · ${mic.neighborhood}, ${mic.borough}`} />

      <div className="min-h-screen bg-transparent pb-10 pt-8 page-content-offset">
        <div className="mx-auto max-w-3xl px-5 md:px-8">
          <button
            onClick={() => navigate(-1)}
            className={`mb-5 text-sm font-semibold ${linkClass}`}
          >
            Back
          </button>

          {/* The name, in its own case rather than forced lower. */}
          <h1
            className={`m-0 break-words text-[32px] leading-[1.05] md:text-[44px] ${titleTextClass}`}
            style={headingStyle}
          >
            {mic.openMic}
          </h1>

          {/* One meta line, tappable for directions. Says the day, the time,
              the venue and the neighbourhood once each. */}
          <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={`mt-2 block text-[15px] ${mutedTextClass} hover:underline`}>
            {metaLine(mic)}
          </a>

          {/* The same three facts, in the same words, as the mic sheet. */}
          <div className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] font-semibold ${titleTextClass}`}>
            {facts.map((fact, index) => (
              <span key={fact} className="flex items-center gap-3">
                {index > 0 && <span className="opacity-30">·</span>}
                {fact}
              </span>
            ))}
          </div>

          {/* The host line, matching the sheet. */}
          {(mic.hosts || igHandle) && (
            <p className={`mt-3 text-[15px] ${mutedTextClass}`}>
              {mic.hosts ? `Hosted by ${mic.hosts}` : 'Hosted on Comediq'}
              {igHandle && (
                <>
                  {' · '}
                  <a
                    href={`https://instagram.com/${igHandle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`font-semibold ${linkClass}`}
                  >
                    @{igHandle}
                  </a>
                </>
              )}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {/* The signup sheet opens days ahead. Without this button the only
                thing here was "Check-in closed", which hosts read as "signup
                is closed". Same path the mic popup's Sign up button uses. */}
            {takesSignupsHere(mic) && (
              <Link
                to={`/mic/${generateVenueSlug(mic)}/signup`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1a5fb4] px-4 py-2 text-sm font-bold text-white dark:bg-[#8ec5ff] dark:text-[#07111f]"
              >
                Sign up
              </Link>
            )}
            <WentUpToggle mic={mic} />
            <button
              onClick={() => {
                if (!user) {
                  navigate(`/auth?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
                  return;
                }
                if (userRating === 'like') removeRating(mic.uniqueIdentifier);
                else rateMic({ micUniqueIdentifier: mic.uniqueIdentifier, rating: 'like' });
              }}
              disabled={isRating}
              title={user ? 'Upvote this mic' : 'Sign in to upvote'}
              className={`inline-flex items-center gap-2 rounded-xl border border-[#07111f]/15 px-4 py-2 text-sm font-semibold disabled:opacity-50 dark:border-white/20 ${userRating === 'like' ? 'text-[#1a5fb4] dark:text-[#8ec5ff]' : titleTextClass}`}
            >
              <Heart className={`h-4 w-4 ${userRating === 'like' ? 'fill-current' : ''}`} />
              {ratingCounts?.likes || 0}
            </button>
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1a5fb4] px-4 py-2 text-sm font-bold text-white dark:bg-[#8ec5ff] dark:text-[#07111f]"
            >
              <Navigation className="h-4 w-4" />
              Directions
            </a>
          </div>

          {/* SEO copy, kept. */}
          {description && (
            <p className={`mt-6 text-[15px] leading-relaxed ${descriptionTextClass}`}>{description}</p>
          )}

          {/* Signing up: the facts row already says where, so this is only the
              detail a comic needs on the night. */}
          <div className={`${cardClass} mt-6`}>
            <h2 className={`m-0 mb-2 text-lg ${titleTextClass}`} style={headingStyle}>
              Signing up
            </h2>
            <p className={`m-0 whitespace-pre-wrap text-[15px] leading-relaxed ${descriptionTextClass}`}>
              {mic.signUpInstructions || 'Ask the host when you arrive.'}
            </p>
          </div>

          {/* Where, said once. */}
          <div className={`${cardClass} mt-4`}>
            <h2 className={`m-0 mb-2 text-lg ${titleTextClass}`} style={headingStyle}>
              Where
            </h2>
            <p className={`m-0 text-[15px] ${descriptionTextClass}`}>
              <Link to={venuePath(mic)} className={linkClass}>{mic.venueName}</Link>
              {mic.location ? <>, <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>{mic.location}</a></> : null}
              {mic.borough ? `, ${mic.borough}` : ''}
            </p>
            {formatVerified(mic.lastVerifiedAt) && (
              <p className={`m-0 mt-2 text-sm ${mutedTextClass}`}>
                Verified {formatVerified(mic.lastVerifiedAt)}
              </p>
            )}
          </div>

          {/* The FAQ block is SEO content and stays as it was. */}
          {faqs.length > 0 && (
            <section aria-labelledby="mic-faq-heading" className={`${cardClass} mt-4`}>
              <h2 id="mic-faq-heading" className={`m-0 mb-3 text-lg ${titleTextClass}`} style={headingStyle}>
                Frequently asked questions
              </h2>
              <dl className="m-0 grid grid-cols-1 gap-4 md:grid-cols-2">
                {faqs.map(({ question, answer }) => (
                  <div key={question} className="min-w-0">
                    <dt className={`text-sm font-semibold ${titleTextClass}`}>{question}</dt>
                    <dd className={`mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed ${descriptionTextClass}`}>
                      {answer}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Browse links, in sentence case. */}
          <div className={`${cardClass} mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[15px]`}>
            <Link to={linkManager.borough(mic.borough)} className={linkClass}>All {mic.borough} mics</Link>
            <Link to={linkManager.neighborhood(mic.neighborhood)} className={linkClass}>More in {mic.neighborhood}</Link>
            <Link to={linkManager.micsByDay(mic.day)} className={linkClass}>All {mic.day} mics</Link>
            {mic.cost === 'Free' && (
              <Link to={linkManager.freeMics()} className={linkClass}>All free mics</Link>
            )}
          </div>

          <div className="mt-6 space-y-3">
            <EditMicButton micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} />
            <ClaimMicButton
              micUniqueIdentifier={mic.uniqueIdentifier}
              micName={mic.openMic}
              venueName={mic.venueName}
            />
            {/* The multi-mic claim, for a mic with no host. ClaimMicButton
                above is the older single-mic claim against mic_hosts and is
                left as it is. */}
            <ClaimThisMicLink mic={mic} className="inline-block text-sm font-semibold underline underline-offset-2" />
          </div>

          {similarMics && similarMics.length > 0 && (
            <section className={`${cardClass} mt-8`}>
              <h2 className={`m-0 mb-3 text-lg ${titleTextClass}`} style={headingStyle}>
                You might also like
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {similarMics.map((similarMic) => (
                  <Link
                    key={similarMic.uniqueIdentifier}
                    to={linkManager.micDetail(similarMic)}
                    className="block rounded-xl border border-[#07111f]/10 p-3 transition hover:bg-white/20 dark:border-white/10"
                  >
                    <div className={`text-[15px] font-semibold ${titleTextClass}`}>{similarMic.openMic}</div>
                    <div className={`mt-0.5 text-sm ${mutedTextClass}`}>
                      {[similarMic.day, similarMic.cost, similarMic.neighborhood].filter(Boolean).join(' · ')}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
};

export default MicDetailPage;
