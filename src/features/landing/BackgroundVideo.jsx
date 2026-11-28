import React, { useRef, useEffect } from 'react';

const VIDEO_URL = 'https://motionsites.org/assets/prompt-media/ec921711daab86fd52b3.mp4';

export default function BackgroundVideo({ secondary = false, className = '' }) {
  const videoRef = useRef(null);

  useEffect(() => {
    // Respect prefers-reduced-motion
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches && videoRef.current) {
      videoRef.current.pause();
    }
  }, []);

  return (
    <div
      className={`landing-bg-layer ${secondary ? 'landing-bg-layer--secondary' : 'landing-bg-layer--primary'} ${className}`.trim()}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: secondary ? 2 : 1,
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center top',
          display: 'block',
          opacity: secondary ? 0.35 : 0.75,
          filter: secondary ? 'url(#grade2)' : 'url(#grade)',
          mixBlendMode: secondary ? 'plus-lighter' : 'normal',
          maskImage: secondary ? 'linear-gradient(180deg, transparent 20%, #000 100%)' : 'none',
          WebkitMaskImage: secondary ? 'linear-gradient(180deg, transparent 20%, #000 100%)' : 'none',
        }}
      >
        <source src={VIDEO_URL} type="video/mp4" />
      </video>
    </div>
  );
}
