import { type ReactNode, useState } from 'react';
import { CityStage } from './CityStage';
import { prefersReducedMotion } from './device';

interface CityBackdropProps {
  isShown: boolean;
  /** When the backdrop goes away, fly into the city instead of removing it at once. */
  isFlyingOut: boolean;
  children: ReactNode;
}

/**
 * Puts Dubai at night behind the page. It belongs above the routes, so that the flight after a
 * sign-in plays over the next page while that page is already loading and usable.
 */
export function CityBackdrop({ isShown, isFlyingOut, children }: CityBackdropProps) {
  const [wasShown, setWasShown] = useState(isShown);
  const [isLeaving, setIsLeaving] = useState(false);
  const [visit, setVisit] = useState(0);

  if (isShown !== wasShown) {
    setWasShown(isShown);
    setIsLeaving(wasShown && isFlyingOut && !prefersReducedMotion());
    if (isShown) {
      setVisit(visit + 1);
    }
  }

  return (
    <div className="relative">
      {children}
      {/* After the page, so that keyboard users reach the form before the pause button. */}
      {(isShown || isLeaving) && (
        <CityStage key={visit} isLeaving={isLeaving} onLeft={() => setIsLeaving(false)} />
      )}
    </div>
  );
}
