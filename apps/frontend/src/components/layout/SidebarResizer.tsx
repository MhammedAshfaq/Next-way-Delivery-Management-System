import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import { SIDEBAR_ICONS_WIDTH, SIDEBAR_MAX_WIDTH, type Sidebar } from './useSidebar';

/** The left menu's right edge. Drag it, or focus it and use the arrow keys. Not shown on phones. */
export function SidebarResizer({ sidebar }: { sidebar: Sidebar }) {
  const widthBeforeDrag = useRef(sidebar.fullWidth);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (event.button === 0) {
      widthBeforeDrag.current = sidebar.fullWidth;
      // Keeps the drag going when the pointer leaves the edge or the window.
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>): void {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      // The menu starts at the window's left edge, so the pointer's position is the width.
      sidebar.resize(event.clientX, widthBeforeDrag.current);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const actions: Record<string, (() => void) | undefined> = {
      ArrowLeft: () => sidebar.step(-1),
      ArrowRight: () => sidebar.step(1),
      Home: () => sidebar.resize(SIDEBAR_ICONS_WIDTH),
      End: () => sidebar.resize(SIDEBAR_MAX_WIDTH),
      Enter: sidebar.toggle,
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label="Menu width"
      aria-orientation="vertical"
      aria-valuemin={SIDEBAR_ICONS_WIDTH}
      aria-valuemax={SIDEBAR_MAX_WIDTH}
      aria-valuenow={sidebar.width}
      aria-valuetext={sidebar.isCollapsed ? 'Icons only' : `${sidebar.width} pixels`}
      title="Drag to resize the menu"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onKeyDown={handleKeyDown}
      className="group/edge absolute inset-y-0 -right-1.5 hidden w-3 cursor-col-resize touch-none justify-center select-none focus-visible:outline-none md:flex"
    >
      <span className="w-1 transition-colors group-hover/edge:bg-signal group-focus-visible/edge:bg-signal group-active/edge:bg-signal" />
    </div>
  );
}
