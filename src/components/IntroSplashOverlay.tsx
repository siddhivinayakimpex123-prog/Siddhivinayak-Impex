import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DEFAULT_INTRO_LOGO_SRC, DEFAULT_INTRO_VIDEO_SRC } from '../data/seedCatalog';
import type { IntroSplashSettings } from '../types/store';
import { isSafeUrl } from '../utils/authGuard';
import { BrandMark } from './BrandMark';

const INTRO_SESSION_KEY = 'introPlayed';
const FALLBACK_TIMEOUT_MS = 3200;
const FADE_OUT_MS = 400;

interface IntroSplashOverlayProps {
  settings: IntroSplashSettings;
  localVideoUrl: string | null;
  skipForRoute: boolean;
  previewNonce: number;
}

export const IntroSplashOverlay: React.FC<IntroSplashOverlayProps> = ({
  settings,
  localVideoUrl,
  skipForRoute,
  previewNonce,
}) => {
  const [visible, setVisible] = useState<boolean>(() => {
    if (skipForRoute || !settings.enabled) return false;
    try {
      return sessionStorage.getItem(INTRO_SESSION_KEY) !== 'true';
    } catch {
      return false;
    }
  });
  const [fading, setFading] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);
  const [isPreviewRun, setIsPreviewRun] = useState(false);

  const closingRef = useRef(false);
  const lastPreviewNonceRef = useRef(previewNonce);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const closeOverlay = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setFading(true);
    window.setTimeout(() => {
      setVisible(false);
      setFading(false);
      setIsPreviewRun(false);
      closingRef.current = false;
    }, FADE_OUT_MS);
  }, []);

  // Admin "Preview 3s Intro Now" trigger
  useEffect(() => {
    if (previewNonce > lastPreviewNonceRef.current) {
      lastPreviewNonceRef.current = previewNonce;
      closingRef.current = false;
      setFading(false);
      setVideoReady(false);
      setVideoFailed(false);
      setIsPreviewRun(true);
      setVisible(true);
    }
  }, [previewNonce]);

  // Strict 3.2-second fallback timer while visible
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      closeOverlay();
    }, FALLBACK_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [visible, closeOverlay, isPreviewRun]);

  // Compute active video source
  const resolvedVideoSrc = (() => {
    if (settings.useDefaultLogo) return '';
    if (localVideoUrl) return localVideoUrl;
    const raw = (settings.videoUrl || '').trim();
    if (!raw || raw === DEFAULT_INTRO_VIDEO_SRC) return DEFAULT_INTRO_VIDEO_SRC;
    return isSafeUrl(raw) ? raw : DEFAULT_INTRO_VIDEO_SRC;
  })();

  const shouldTryVideo =
    resolvedVideoSrc.length > 0 &&
    resolvedVideoSrc !== DEFAULT_INTRO_VIDEO_SRC &&
    !settings.useDefaultLogo &&
    !videoFailed;

  useEffect(() => {
    if (!visible || !shouldTryVideo || !videoRef.current) return;
    videoRef.current.currentTime = 0;
    const playPromise = videoRef.current.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setVideoFailed(true);
      });
    }
  }, [visible, shouldTryVideo, resolvedVideoSrc]);

  if (!visible) return null;

  const videoFitClass =
    settings.mobileFit === 'cover' ? 'object-cover' : 'object-contain md:object-cover';

  return (
    <div
      role="dialog"
      aria-label="Sri Siddhi Vinayak Impex intro"
      className={`fixed inset-0 z-[9999] bg-black text-white flex items-center justify-center transition-opacity duration-[400ms] ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Keep <video id="introVideo"> present with default placeholder src when needed */}
      <video
        ref={videoRef}
        id="introVideo"
        src={shouldTryVideo ? resolvedVideoSrc : DEFAULT_INTRO_VIDEO_SRC}
        autoPlay
        muted
        playsInline
        preload="auto"
        onCanPlay={() => {
          if (shouldTryVideo) setVideoReady(true);
        }}
        onEnded={closeOverlay}
        onError={() => setVideoFailed(true)}
        className={`w-full h-full ${videoFitClass} ${
          shouldTryVideo && videoReady ? 'opacity-100' : 'opacity-0 pointer-events-none absolute inset-0'
        } transition-opacity duration-300`}
      />

      {/* Branded logo splash fallback while video buffers or when no custom video is active */}
      {(!shouldTryVideo || !videoReady) && (
        <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center max-w-md w-full">
          {!logoImgError ? (
            <img
              src={DEFAULT_INTRO_LOGO_SRC}
              alt="Sri Siddhi Vinayak Impex"
              referrerPolicy="no-referrer"
              onError={() => setLogoImgError(true)}
              className="w-28 h-28 object-contain mb-6"
            />
          ) : (
            <div className="mb-6 flex items-center justify-center">
              <BrandMark size="lg" />
            </div>
          )}

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Sri Siddhi Vinayak Impex
          </h1>
          <p className="mt-2 text-sm text-neutral-400">
            Architectural Hardware & Building Materials
          </p>

          <div className="mt-8 w-56 h-1 bg-neutral-800 overflow-hidden">
            <div className="h-full w-full bg-[#FF6B00] svi-intro-bar" />
          </div>
        </div>
      )}

      {/* High-contrast bottom-right Skip button */}
      <button
        type="button"
        onClick={closeOverlay}
        className="fixed bottom-6 right-6 z-20 inline-flex items-center gap-2 px-5 py-2.5 bg-white text-black text-sm font-semibold hover:bg-[#FF6B00] hover:text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B00]"
      >
        <span>Skip Intro</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};
