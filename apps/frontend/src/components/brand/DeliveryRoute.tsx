const ROUTE =
  'M60 220H150Q170 220 170 200V120Q170 100 190 100H290Q310 100 310 120V160Q310 180 330 180H420';

const STREETS = 'M0 60H480M0 140H480M0 260H480M110 0V300M240 0V300M365 0V300';

const STOPS = [
  { name: 'Collection', x: 60, y: 220 },
  { name: 'Sorting hub', x: 240, y: 100 },
  { name: 'Delivery', x: 420, y: 180 },
];

/**
 * A parcel moving from collection, through the sorting hub, to delivery. Decorative, for ink
 * backgrounds. It is pure CSS (see style.css), so it does no work in React and makes no requests.
 */
export function DeliveryRoute({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 300" aria-hidden="true" className={className}>
      <path d={STREETS} className="stroke-ink-raised" strokeWidth="10" />
      <path d={ROUTE} fill="none" className="stroke-ink-line" strokeWidth="6" strokeLinecap="round" />
      <path
        d={ROUTE}
        pathLength="1"
        fill="none"
        className="route-progress stroke-signal"
        strokeWidth="6"
      />
      {STOPS.map(({ name, x, y }) => (
        <g key={name}>
          <circle cx={x} cy={y} r="11" className="fill-frame stroke-on-ink" strokeWidth="4" />
          <text
            x={x}
            y={y + 40}
            textAnchor="middle"
            className="fill-on-ink stroke-frame text-[15px] font-semibold"
            strokeWidth="6"
            paintOrder="stroke"
          >
            {name}
          </text>
        </g>
      ))}
      <g className="route-parcel" style={{ offsetPath: `path("${ROUTE}")` }}>
        <rect x="-17" y="-17" width="34" height="34" rx="5" className="fill-signal stroke-frame" strokeWidth="3" />
        <path d="M-5 -16V-4H5V-16" className="fill-on-ink" />
      </g>
    </svg>
  );
}
