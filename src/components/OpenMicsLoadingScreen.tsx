export default function OpenMicsLoadingScreen({ showFeatured = true }: { showFeatured?: boolean }) {
  return (
    <div role="status" aria-label="Loading open mics" className="min-h-screen">
      <div className="mb-4 rounded-xl border border-transparent px-3 py-2">
        <p className="text-xs text-muted-foreground">Loading open mics...</p>
      </div>
      <div aria-hidden="true" className="flex flex-col gap-3">
        {showFeatured && <div className="h-[160px] md:h-[144px] rounded-xl bg-muted/40" />}
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="h-[180px] md:h-[96px] rounded-xl border border-border/30 bg-muted/40 p-3">
            <div className="mx-auto h-5 w-1/2 rounded bg-muted" />
            <div className="mx-auto mt-3 h-3 w-1/3 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
