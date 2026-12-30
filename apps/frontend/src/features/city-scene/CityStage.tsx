import { useEffect, useRef, useState } from 'react';
import tallStill from './assets/city-still-tall.webp';
import wideStill from './assets/city-still-wide.webp';
import { canShowLiveCity, isSmallDevice } from './device';
import type { CityScene } from './scene/create-city-scene';

/** Lets the form appear and take the first click before the city starts loading. */
const START_DELAY_MS = 150;

interface CityStageProps {
  isLeaving: boolean;
  /** The flight has finished and the stage can be removed. */
  onLeft: () => void;
}

/**
 * Shows a still picture of the city at once, then fades in the live one if the device can run it.
 * A failure is not an error for the user: the still picture simply stays.
 */
export function CityStage({ isLeaving, onLeft }: CityStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<CityScene | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !canShowLiveCity()) {
      return;
    }
    const controller = new AbortController();
    let created: CityScene | null = null;

    async function start(target: HTMLElement): Promise<void> {
      try {
        const { createCityScene } = await import('./scene/create-city-scene');
        created = await createCityScene({
          container: target,
          isLite: isSmallDevice(),
          signal: controller.signal,
          onUnsupported: () => {
            setScene(null);
            created?.dispose();
          },
        });
        setScene(created);
      } catch {
        // No WebGL, a graphics card that is too slow, or a failed download.
      }
    }

    const timer = setTimeout(() => void start(container), START_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
      created?.dispose();
    };
  }, []);

  useEffect(() => {
    if (isLeaving) {
      scene?.flyIn();
    } else {
      scene?.setPaused(isPaused);
    }
  }, [scene, isPaused, isLeaving]);

  return (
    <>
      <div
        aria-hidden="true"
        onAnimationEnd={onLeft}
        className={`fixed inset-0 overflow-hidden bg-night ${
          isLeaving ? 'pointer-events-none z-50 animate-fly-out' : 'z-0'
        }`}
      >
        <picture>
          <source media="(orientation: portrait)" srcSet={tallStill} />
          <img src={wideStill} alt="" className="size-full object-cover" />
        </picture>
        <div
          ref={containerRef}
          data-testid="live-city"
          className={`absolute inset-0 transition-opacity duration-700 ${scene ? '' : 'opacity-0'}`}
        />
        {/* Dark edges keep the logo and the text over the city readable. */}
        <div className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-night/75 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-night/85 to-transparent" />
      </div>
      {!isLeaving && (
        <div className="theme-night absolute right-0 bottom-0 z-20 flex h-14 items-center gap-3 px-4 text-xs text-body">
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="rounded-sm py-2 underline-offset-4 hover:underline"
          >
            © OpenStreetMap contributors
          </a>
          {scene && (
            <button
              type="button"
              onClick={() => setIsPaused((current) => !current)}
              aria-label={isPaused ? 'Play background animation' : 'Pause background animation'}
              className="flex size-10 items-center justify-center rounded-full border border-line bg-night/70 transition-colors hover:bg-canvas"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 fill-current">
                <path d={isPaused ? 'M4 2.5v11l9-5.5z' : 'M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z'} />
              </svg>
            </button>
          )}
        </div>
      )}
    </>
  );
}
