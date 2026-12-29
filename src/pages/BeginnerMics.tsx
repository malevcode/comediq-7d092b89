import { Link } from "react-router-dom";
import { useOpenMics } from "@/hooks/useOpenMics";
import SEO from "@/components/SEO";
import { MicListPageShell, StandardMicCards } from "@/components/mic/StandardMicList";
import { generateBreadcrumbSchema } from "@/utils/structuredData";
import { Heart } from "lucide-react";

const BeginnerMics = () => {
  const { data: mics, isLoading } = useOpenMics();
  
  // Filter for curated beginner-friendly venues
  const beginnerVenues = [
    'laughing buddha',
    'luxor',
    'comediq',
    'easy lover',
    'westside comedy club'
  ];
  
  const beginnerMics = mics?.filter(mic => {
    const venueLower = mic.venueName.toLowerCase();
    const micNameLower = mic.openMic.toLowerCase();
    
    return beginnerVenues.some(venue => 
      venueLower.includes(venue) || micNameLower.includes(venue)
    );
  });

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      generateBreadcrumbSchema([
        { name: 'Home', url: 'https://comediq.com' },
        { name: 'Open Mics', url: 'https://comediq.com/open-mics' },
        { name: 'Beginner-Friendly', url: 'https://comediq.com/beginner-friendly' }
      ])
    ]
  };

  if (isLoading) {
    return <div className="container mx-auto px-4 py-16">Loading...</div>;
  }

  return (
    <>
      <SEO
        title="Beginner-Friendly Comedy Open Mics NYC - Start Your Journey | Comediq"
        description={`Find ${beginnerMics?.length || 0} beginner-friendly comedy open mics in NYC. Welcoming venues, supportive crowds, and good stage time for first-timers. Start your comedy career here.`}
        keywords="beginner open mic NYC, first time comedy, new comedian NYC, open mic for beginners, learn stand up NYC"
        url="https://comediq.com/beginner-friendly"
        structuredData={structuredData}
      />

      <MicListPageShell>
        <div className="container mx-auto max-w-3xl px-4 py-8">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-4 flex items-center gap-2">
              <Heart className="w-8 h-8 text-[#1E4894]" />
              Beginner-Friendly Open Mics
            </h1>
            <p className="text-lg mq-muted mb-4">
              Perfect for your first time on stage! Found {beginnerMics?.length || 0} welcoming open mics.
            </p>
            <div className="mq-panel rounded-xl p-4">
              <h2 className="font-semibold mb-2">Why these mics?</h2>
              <ul className="text-sm space-y-1">
                <li>• Hand-picked for new comedians</li>
                <li>• Supportive audiences</li>
                <li>• Welcoming hosts</li>
                <li>• Great for building confidence</li>
              </ul>
            </div>
          </div>

          <StandardMicCards mics={beginnerMics ?? []} />

          {(!beginnerMics || beginnerMics.length === 0) && (
            <div className="text-center py-16">
              <p className="text-xl mq-muted">No beginner-friendly mics found at the moment.</p>
              <Link to="/open-mics" className="text-[#1E4894] hover:underline mt-4 inline-block">
                Browse all open mics →
              </Link>
            </div>
          )}
        </div>
      </MicListPageShell>
    </>
  );
};

export default BeginnerMics;
