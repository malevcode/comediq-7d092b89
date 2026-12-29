import { Link } from "react-router-dom";
import { useOpenMics } from "@/hooks/useOpenMics";
import SEO from "@/components/SEO";
import { MicListPageShell, StandardMicCards } from "@/components/mic/StandardMicList";
import { generateBreadcrumbSchema } from "@/utils/structuredData";

const FreeMics = () => {
  const { data: mics, isLoading } = useOpenMics();
  
  const freeMics = mics?.filter(mic => 
    mic.cost.toLowerCase().includes('free') || mic.cost === '$0'
  );

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      generateBreadcrumbSchema([
        { name: 'Home', url: 'https://comediq.com' },
        { name: 'Open Mics', url: 'https://comediq.com/open-mics' },
        { name: 'Free Mics', url: 'https://comediq.com/free-mics' }
      ])
    ]
  };

  if (isLoading) {
    return <div className="container mx-auto px-4 py-16">Loading...</div>;
  }

  return (
    <>
      <SEO
        title="Free Comedy Open Mics in NYC - No Cover Charge | Comediq"
        description={`Find ${freeMics?.length || 0} free comedy open mics in NYC. No cover charge, no minimum. Perfect for new comedians building skills and seasoned performers trying new material.`}
        keywords="free open mic NYC, no cover comedy, free stand up NYC, comedy open mic no charge, free comedy shows NYC"
        url="https://comediq.com/free-mics"
        structuredData={structuredData}
      />

      <MicListPageShell>
        <div className="container mx-auto max-w-3xl px-4 py-8">
          <h1 className="text-4xl font-bold mb-4">Free Comedy Open Mics in NYC</h1>
          <p className="text-lg mq-muted mb-8">
            Found {freeMics?.length || 0} free open mics with no cover charge
          </p>

          <StandardMicCards mics={freeMics ?? []} />

          {(!freeMics || freeMics.length === 0) && (
            <div className="text-center py-16">
              <p className="text-xl mq-muted">No free open mics found at the moment.</p>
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

export default FreeMics;
