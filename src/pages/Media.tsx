// comediq.com/media shows the live comediqmedia.com page full screen.
// The page itself lives in malevcode/street-stories-studio. Edit it there
// and both addresses change. Nothing to copy.
const Media = () => {
  document.title = "Comediq Media | Unscripted street interview ads";
  return (
    <iframe
      src={`https://comediqmedia.com/${window.location.hash}`}
      title="Comediq Media"
      allow="autoplay; fullscreen; clipboard-write"
      className="fixed inset-0 h-[100dvh] w-full border-0"
    />
  );
};

export default Media;
