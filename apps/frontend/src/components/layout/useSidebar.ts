import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'nextway.sidebar';

/** In pixels. The icons keep their place at every width, so this is their padding plus the icon. */
export const SIDEBAR_ICONS_WIDTH = 76;
export const SIDEBAR_MAX_WIDTH = 360;
const MIN_FULL_WIDTH = 200;
const DEFAULT_WIDTH = 248;
/** Dragging the edge to the left of this shows icons only. */
const SNAP_WIDTH = 140;

interface SidebarState {
  isCollapsed: boolean;
  /** The width when not collapsed, kept so that expanding restores it. */
  fullWidth: number;
}

export interface Sidebar {
  isCollapsed: boolean;
  /** The current width in pixels. */
  width: number;
  /** The width when not collapsed. */
  fullWidth: number;
  /** `widthToRestore` is the full width to go back to if this shows icons only. */
  resize: (width: number, widthToRestore?: number) => void;
  /** Moves the edge one step, for the keyboard. */
  step: (direction: 1 | -1) => void;
  toggle: () => void;
}

const STEP = 16;

/** The width of the left menu. This browser remembers it for the next visit. */
export function useSidebar(): Sidebar {
  const [{ isCollapsed, fullWidth }, setState] = useState(readSaved);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ isCollapsed, fullWidth }));
    } catch {
      // Storage may be blocked or full. The menu still works, it is just not remembered.
    }
  }, [isCollapsed, fullWidth]);

  const resize = useCallback((width: number, widthToRestore?: number) => {
    setState((current) =>
      width < SNAP_WIDTH
        ? { isCollapsed: true, fullWidth: widthToRestore ?? current.fullWidth }
        : { isCollapsed: false, fullWidth: clampWidth(width) },
    );
  }, []);

  const step = useCallback((direction: 1 | -1) => {
    setState((current) => {
      if (current.isCollapsed) {
        return direction === 1 ? { isCollapsed: false, fullWidth: MIN_FULL_WIDTH } : current;
      }
      return direction === -1 && current.fullWidth === MIN_FULL_WIDTH
        ? { ...current, isCollapsed: true }
        : { ...current, fullWidth: clampWidth(current.fullWidth + direction * STEP) };
    });
  }, []);

  const toggle = useCallback(() => {
    setState((current) => ({ ...current, isCollapsed: !current.isCollapsed }));
  }, []);

  return {
    isCollapsed,
    width: isCollapsed ? SIDEBAR_ICONS_WIDTH : fullWidth,
    fullWidth,
    resize,
    step,
    toggle,
  };
}

function clampWidth(width: number): number {
  return Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(MIN_FULL_WIDTH, width)));
}

function readSaved(): SidebarState {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (
      typeof saved === 'object' &&
      saved !== null &&
      'isCollapsed' in saved &&
      typeof saved.isCollapsed === 'boolean' &&
      'fullWidth' in saved &&
      typeof saved.fullWidth === 'number'
    ) {
      return { isCollapsed: saved.isCollapsed, fullWidth: clampWidth(saved.fullWidth) };
    }
  } catch {
    // Blocked storage or a damaged value: start with the default.
  }
  return { isCollapsed: false, fullWidth: DEFAULT_WIDTH };
}
