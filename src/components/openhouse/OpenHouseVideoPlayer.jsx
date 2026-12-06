import { useState } from 'react';

export default function OpenHouseVideoPlayer({ src, videoRef }) {
  // Keep one playback URL for this mounted video. Album refreshes and note
  // responses can supply new signed URLs for the same file.
  const [playbackUrl] = useState(src);
  return (
    <video
      ref={videoRef}
      src={playbackUrl}
      className="block w-full h-full object-contain"
      controls
      playsInline
      preload="metadata"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    />
  );
}