"use client";

import preview from "../../assets/screenshots/2.png";
import { getImageProps } from "next/image";
import { useEffect, useRef } from "react";

// Deliver an optimized poster instead of the full-size dashboard screenshot.
const { props: poster } = getImageProps({
  src: preview, alt: "NestDesk owner dashboard walkthrough", width: 600,
});

export function PromoVideoSection({ videoUrl }: { videoUrl: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;

        if (!entry) return;

        if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
          // Only the viewer should enable sound. Unmuting on autoplay can pause playback.
          void video.play().catch(() => {
            // The native play button remains available when autoplay is blocked.
          });
        } else {
          video.pause();
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(video);

    return () => observer.disconnect();
  }, []);

  return (
    <section id="video" className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 sm:py-4">
      <div className="walkthrough">
        <div className="flex flex-col gap-3">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Video walkthrough
            </span>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              See NestDesk in action in under a minute
            </h2>
            <p className="max-w-4xl text-base text-muted-foreground">
              Watch the core owner workflow in one place: setup, tenant
              tracking, payments, and daily operations.
            </p>
          </div>
        </div>

        <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border bg-foreground shadow-lift">
          <video
            ref={videoRef}
            src={videoUrl}
            aria-label="NestDesk owner workflow walkthrough"
            poster={poster.src}
            controls
            playsInline
            muted
            preload="none"
            loop
            className="aspect-video w-full rounded-xl border border-white/10 bg-black"
          />
        </div>
      </div>
    </section>
  );
}
