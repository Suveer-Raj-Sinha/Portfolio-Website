import { useState, useEffect, useRef, useCallback } from 'react';
import gsap from 'gsap';
import { SplitText } from '../components/SplitText';
import {
  experienceEntries,
  educationEntries,
  type JourneyEntry,
} from '../data/journey';
import { useDeviceCapability } from '../hooks/useDeviceCapability';
import { playHoverSound, playSelectSound } from '../utils/audio';

type JourneyFilter = 'all' | 'experience' | 'education';

interface WaypointNode {
  id: string;
  progress: number;
  epoch: string;
  tag: string;
  category: 'experience' | 'education';
  // Where the SVG label sits. 'none' hides it (those beacons sit behind cards).
  label?: 'right' | 'left' | 'none';
}

// Kept inside y≈150–750 so the route is never cropped by the
// "slice" scaling on wide/short screens (the old start at y=820 got cut off).
const FLIGHT_PATH_D = 'M 110,740 C 380,690 760,500 1320,190';
const END_POINT = { x: 1320, y: 190 };

const WAYPOINTS: WaypointNode[] = [
  {
    id: 'Senior Secondary (12th Grade)',
    progress: 0.04,
    epoch: '2022',
    tag: 'IGNITION',
    category: 'education',
    label: 'right',
  },
  {
    id: 'Bachelor of Computer Application',
    progress: 0.31,
    epoch: '2023',
    tag: 'BCA STAGE',
    category: 'education',
    label: 'right',
  },
  {
    id: 'Android & Flutter Development Intern',
    progress: 0.56,
    epoch: 'FEB 25',
    tag: 'MISSION 01',
    category: 'experience',
    label: 'none',
  },
  {
    id: 'Full-Stack Development Intern',
    progress: 0.77,
    epoch: 'MAY 25',
    tag: 'MISSION 02',
    category: 'experience',
    label: 'none',
  },
  {
    id: 'Master of Computer Application',
    progress: 0.97,
    epoch: '2026+',
    tag: 'MCA ORBIT',
    category: 'education',
    label: 'left',
  },
];

function FlightBayGroup({
  bayCode,
  label,
  entries,
  activeEntryTitle,
  expandedEntryTitle,
  onInspectEntry,
}: {
  bayCode: string;
  label: string;
  entries: JourneyEntry[];
  activeEntryTitle: string;
  expandedEntryTitle: string;
  onInspectEntry: (entry: JourneyEntry, isClick: boolean) => void;
}) {
  return (
    <div className="journey-bay">
      <div className="journey-bay-heading">
        <div className="flex items-center gap-2 min-w-0">
          <span className="journey-bay-indicator" />
          <span className="mono-label text-accent tracking-[0.18em]">
            {bayCode} // {label}
          </span>
        </div>
        <span className="mono-label text-text-muted/60">
          {String(entries.length).padStart(2, '0')} LOGS
        </span>
      </div>

      <div className="journey-entry-list">
        {entries.map((entry, idx) => {
          const isTargeted = activeEntryTitle === entry.title;
          const isExpanded = expandedEntryTitle === entry.title;
          const isLatest = idx === 0;

          return (
            <article
              key={entry.title + entry.org}
              className={`journey-entry ${
                isTargeted ? 'is-targeted' : ''
              } ${isExpanded ? 'is-expanded' : ''}`}
              onMouseEnter={() => onInspectEntry(entry, false)}
            >
              <button
                type="button"
                className="journey-entry-trigger"
                aria-expanded={isExpanded}
                onClick={() => onInspectEntry(entry, true)}
              >
                <span
                  className={`journey-entry-node ${
                    isTargeted || isExpanded ? 'is-active' : ''
                  } ${isLatest ? 'is-latest' : ''}`}
                />

                <span className="journey-entry-main">
                  <span className="journey-entry-meta">
                    <span>{entry.period}</span>
                    {entry.badge && (
                      <span className="journey-entry-badge">
                        {entry.badge}
                      </span>
                    )}
                  </span>

                  <span className="journey-entry-title">
                    {entry.title}
                  </span>

                  <span className="journey-entry-org">
                    {entry.org}
                  </span>
                </span>

                <span className="journey-entry-toggle">
                  {isExpanded ? '−' : '+'}
                </span>
              </button>

              {/* NOTE: details are currently always visible, so the +/− toggle
                  does nothing. To make it work, wrap this block in
                  {isExpanded && ( ... )}. */}
              <div className="journey-entry-details">
                {entry.bullets && entry.bullets.length > 0 && (
                  <ul className="journey-entry-bullets">
                    {entry.bullets.slice(0, 2).map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}

                {entry.tech && entry.tech.length > 0 && (
                  <div className="journey-entry-tech">
                    {entry.tech.map((tech) => (
                      <span key={tech}>{tech}</span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function Journey() {
  const [filter, setFilter] = useState<JourneyFilter>('all');
  const [activeWaypoint, setActiveWaypoint] = useState<WaypointNode>(
    WAYPOINTS[4],
  );
  const [expandedEntryTitle, setExpandedEntryTitle] = useState('');
  const [waypointCoords, setWaypointCoords] = useState<
    Record<string, { x: number; y: number }>
  >({});

  const { prefersReducedMotion } = useDeviceCapability();

  const sectionRef = useRef<HTMLElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const shipGroupRef = useRef<SVGGElement | null>(null);
  const trailGroupRef = useRef<SVGGElement | null>(null);
  const pulseCircleRef = useRef<SVGCircleElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const progressProxyRef = useRef({
    value: WAYPOINTS[4].progress,
  });
  const lastHoverSoundRef = useRef(0);

  // Move spacecraft and its particle trail along the existing trajectory.
  const renderShipAt = useCallback((progress: number) => {
    const path = pathRef.current;
    const ship = shipGroupRef.current;
    const trail = trailGroupRef.current;

    if (!path || !ship) return;

    const totalLength = path.getTotalLength();
    const clamped = Math.max(0.02, Math.min(0.99, progress));
    const dist = clamped * totalLength;

    const point = path.getPointAtLength(dist);
    const ahead = path.getPointAtLength(
      Math.min(totalLength, dist + 6),
    );

    const angle =
      (Math.atan2(ahead.y - point.y, ahead.x - point.x) * 180) /
      Math.PI;

    ship.setAttribute(
      'transform',
      `translate(${point.x.toFixed(1)}, ${point.y.toFixed(1)}) rotate(${angle.toFixed(1)})`,
    );

    path.style.strokeDasharray = `${totalLength}`;
    path.style.strokeDashoffset = `${(
      totalLength * (1 - clamped)
    ).toFixed(1)}`;

    if (!trail) return;

    const particles = Array.from(
      trail.children,
    ) as SVGCircleElement[];

    particles.forEach((particle, index) => {
      const particleDistance = dist - (index + 1) * 8;

      if (particleDistance <= 0) {
        particle.style.opacity = '0';
        return;
      }

      const particlePoint = path.getPointAtLength(particleDistance);
      const fade = 1 - index / particles.length;

      particle.setAttribute('cx', particlePoint.x.toFixed(1));
      particle.setAttribute('cy', particlePoint.y.toFixed(1));
      particle.setAttribute(
        'r',
        (0.8 + fade * 1.8).toFixed(2),
      );

      particle.style.opacity = (
        fade * (0.22 + Math.sin(index * 0.7) * 0.12)
      ).toFixed(2);
    });
  }, []);

  // Calculate waypoint positions once the SVG path is available.
  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;

    const totalLength = path.getTotalLength();
    const coords: Record<string, { x: number; y: number }> = {};

    WAYPOINTS.forEach((waypoint) => {
      const point = path.getPointAtLength(
        waypoint.progress * totalLength,
      );

      coords[waypoint.id] = {
        x: point.x,
        y: point.y,
      };
    });

    setWaypointCoords(coords);
    renderShipAt(WAYPOINTS[4].progress);
  }, [renderShipAt]);

  // Animate spacecraft to the currently targeted waypoint.
  useEffect(() => {
    const targetProgress = activeWaypoint.progress;

    if (prefersReducedMotion) {
      progressProxyRef.current.value = targetProgress;
      renderShipAt(targetProgress);
      return;
    }

    const tween = gsap.to(progressProxyRef.current, {
      value: targetProgress,
      duration: 0.85,
      ease: 'power3.out',
      overwrite: true,
      onUpdate: () => {
        renderShipAt(progressProxyRef.current.value);
      },
    });

    if (pulseCircleRef.current) {
      gsap.fromTo(
        pulseCircleRef.current,
        {
          attr: { r: 6 },
          opacity: 0.9,
        },
        {
          attr: { r: 34 },
          opacity: 0,
          duration: 0.9,
          ease: 'power2.out',
          overwrite: true,
        },
      );
    }

    return () => {
      tween.kill();
    };
  }, [activeWaypoint, prefersReducedMotion, renderShipAt]);

  // Cursor-reactive background spotlight.
  // Needs the CSS fix (left:0; top:0; opacity:0) so it follows the cursor exactly.
  useEffect(() => {
    if (
      prefersReducedMotion ||
      !sectionRef.current ||
      !spotlightRef.current
    ) {
      return;
    }

    const section = sectionRef.current;
    const spotlight = spotlightRef.current;
    let rafId: number | null = null;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || rafId !== null) return;

      const clientX = event.clientX;
      const clientY = event.clientY;

      rafId = window.requestAnimationFrame(() => {
        rafId = null;

        const rect = section.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        spotlight.style.opacity = '1';
        spotlight.style.transform =
          `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      });
    };

    const onPointerLeave = () => {
      spotlight.style.opacity = '0';
    };

    section.addEventListener('pointermove', onPointerMove, {
      passive: true,
    });
    section.addEventListener('pointerleave', onPointerLeave);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }

      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [prefersReducedMotion]);

  const handleInspectEntry = (
    entry: JourneyEntry,
    isClick: boolean,
  ) => {
    const waypoint = WAYPOINTS.find(
      (item) => item.id === entry.title,
    );

    if (!waypoint) return;

    if (isClick) {
      playSelectSound();

      setExpandedEntryTitle((current) =>
        current === entry.title ? '' : entry.title,
      );
    } else {
      const now = performance.now();

      if (now - lastHoverSoundRef.current > 180) {
        lastHoverSoundRef.current = now;
        playHoverSound();
      }
    }

    setActiveWaypoint(waypoint);
  };

  const handleSelectFilter = (nextFilter: JourneyFilter) => {
    playSelectSound();
    setFilter(nextFilter);
    setExpandedEntryTitle('');

    if (nextFilter === 'experience') {
      const lead = WAYPOINTS.find(
        (waypoint) =>
          waypoint.id === experienceEntries[0]?.title,
      );

      if (lead) setActiveWaypoint(lead);
    } else if (nextFilter === 'education') {
      const lead = WAYPOINTS.find(
        (waypoint) =>
          waypoint.id === educationEntries[0]?.title,
      );

      if (lead) setActiveWaypoint(lead);
    }
  };

  const activeCoord = waypointCoords[activeWaypoint.id] ?? END_POINT;

  return (
    <section
      ref={sectionRef}
      id="journey"
      className="journey-section relative w-full"
    >
      {/* Background atmosphere + dot grid removed: shared page background handles it.
          Only the cursor spotlight stays (it is interactive). */}
      <div
        aria-hidden="true"
        ref={spotlightRef}
        className="journey-cursor-spotlight"
      />

      {/* Flight trajectory and spacecraft */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="journey-flight-svg"
      >
        <defs>
          <linearGradient
            id="journeyThrustGrad"
            x1="0%"
            y1="100%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor="color-mix(in srgb, var(--color-accent) 18%, transparent)" />
            <stop offset="55%" stopColor="color-mix(in srgb, var(--color-accent) 85%, transparent)" />
            <stop offset="100%" stopColor="var(--color-hot)" />
          </linearGradient>

          <radialGradient id="journeyEngineCore">
            <stop offset="0%" stopColor="var(--color-hot)" />
            <stop offset="40%" stopColor="#ffb16b" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Orbital horizon */}
        {/* <circle
          cx="1320"
          cy="860"
          r="680"
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
          strokeDasharray="4 8"
        />

        <circle
          cx="1320"
          cy="860"
          r="940"
          fill="none"
          stroke="color-mix(in srgb, var(--color-accent) 12%, transparent)"
          strokeWidth="1"
        /> */}

        {/* Planned route */}
        <path
          d={FLIGHT_PATH_D}
          fill="none"
          stroke="color-mix(in srgb, var(--color-text) 18%, transparent)"
          strokeWidth="1.3"
          strokeDasharray="5 8"
        />

        {/* Active route */}
        <path
          ref={pathRef}
          d={FLIGHT_PATH_D}
          fill="none"
          stroke="url(#journeyThrustGrad)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Particle trail */}
        <g
          ref={trailGroupRef}
          className="journey-particle-trail"
        >
          {Array.from({ length: 25 }, (_, index) => (
            <circle
              key={index}
              r="1.5"
              fill={index % 4 === 0 ? 'var(--color-hot)' : 'var(--color-accent)'}
              opacity="0"
            />
          ))}
        </g>

        {/* Waypoint beacons */}
        {WAYPOINTS.map((waypoint) => {
          const point = waypointCoords[waypoint.id];
          if (!point) return null;

          const isCurrent =
            activeWaypoint.id === waypoint.id;

          const isDimmed =
            filter !== 'all' &&
            waypoint.category !== filter;

          const side = waypoint.label ?? 'right';

          return (
            <g
              key={waypoint.id}
              transform={`translate(${point.x}, ${point.y})`}
              opacity={isDimmed ? 0.2 : 1}
            >
              <circle
                r={isCurrent ? 15 : 10}
                fill="none"
                stroke={
                  isCurrent
                    ? 'color-mix(in srgb, var(--color-hot) 65%, transparent)'
                    : 'color-mix(in srgb, var(--color-accent) 35%, transparent)'
                }
                strokeWidth="1.1"
              />

              <circle
                r={isCurrent ? 4.5 : 3.2}
                fill={isCurrent ? 'var(--color-hot)' : 'var(--color-ink)'}
                stroke="var(--color-accent)"
                strokeWidth="1.6"
              />

              {side !== 'none' && (
                <text
                  x={side === 'left' ? -22 : 16}
                  y={side === 'left' ? -16 : -6}
                  textAnchor={side === 'left' ? 'end' : 'start'}
                  fill={
                    isCurrent
                      ? 'var(--color-hot)'
                      : 'color-mix(in srgb, var(--color-text) 52%, transparent)'
                  }
                  fontSize={isCurrent ? '10' : '9'}
                  fontWeight={isCurrent ? '700' : '400'}
                  fontFamily="monospace"
                  letterSpacing="1.5"
                >
                  {waypoint.epoch} // {waypoint.tag}
                </text>
              )}
            </g>
          );
        })}

        {/* Arrival pulse */}
        <circle
          ref={pulseCircleRef}
          cx={activeCoord.x}
          cy={activeCoord.y}
          r="6"
          fill="none"
          stroke="var(--color-hot)"
          strokeWidth="1.5"
          opacity="0"
        />

        {/* Interceptor */}
        <g
          ref={shipGroupRef}
          transform={`translate(${END_POINT.x},${END_POINT.y})`}
          className="journey-interceptor"
        >
          {/* Twin engine glow */}
          <g className="journey-engine-glow">
            <ellipse
              cx="-15"
              cy="-6"
              rx="19"
              ry="5"
              fill="url(#journeyEngineCore)"
            />
            <ellipse
              cx="-15"
              cy="6"
              rx="19"
              ry="5"
              fill="url(#journeyEngineCore)"
            />
          </g>

          {/* Plasma flames */}
          <g className="journey-engine-flames">
            <path
              d="M -10 -6 L -40 -9 L -23 -6 L -40 -3 Z"
              fill="var(--color-accent)"
              className="journey-plasma-flame"
            />
            <path
              d="M -10 6 L -40 9 L -23 6 L -40 3 Z"
              fill="var(--color-accent)"
              className="journey-plasma-flame journey-plasma-flame--secondary"
            />
            <path
              d="M -11 -6 L -28 -6 L -17 -6 Z"
              fill="var(--color-hot)"
              opacity="0.95"
            />
            <path
              d="M -11 6 L -28 6 L -17 6 Z"
              fill="var(--color-hot)"
              opacity="0.95"
            />
          </g>

          {/* Engine housing */}
          <path
            d="M -9 -10 L -18 -8 L -18 8 L -9 10 Z"
            fill="#29201a"
            stroke="#ffb16b"
            strokeWidth="0.8"
          />

          {/* Main wings */}
          <path
            d="M 30 0 L -7 -17 L -17 -15 L -10 0 L -17 15 L -7 17 Z"
            fill="#17110d"
            stroke="var(--color-hot)"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Wing panels */}
          <path
            d="M 10 -5 L -9 -14 L -4 -4 Z"
            fill="#382317"
            stroke="var(--color-accent)"
            strokeWidth="0.7"
          />
          <path
            d="M 10 5 L -9 14 L -4 4 Z"
            fill="#382317"
            stroke="var(--color-accent)"
            strokeWidth="0.7"
          />

          {/* Fuselage */}
          <path
            d="M 32 0 L 13 -5 L -11 -4 L -15 0 L -11 4 L 13 5 Z"
            fill="#d7c9b4"
            stroke="var(--color-hot)"
            strokeWidth="1"
            strokeLinejoin="round"
          />

          {/* Cockpit */}
          <path
            d="M 22 0 L 12 -3 L 1 -2 L -2 0 L 1 2 L 12 3 Z"
            fill="#39251a"
            stroke="#ff9b4a"
            strokeWidth="0.8"
          />

          <path
            d="M 18 0 L 10 -1.5 L 5 -1 L 12 0 Z"
            fill="var(--color-hot)"
            opacity="0.75"
          />

          {/* Hull details */}
          <path
            d="M 8 -4 L -3 -8 M 8 4 L -3 8"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="0.8"
          />

          {/* Navigation lights */}
          <g className="journey-navigation-lights">
            <circle cx="-15" cy="-15" r="1.8" fill="var(--color-accent)" />
            <circle cx="-15" cy="15" r="1.8" fill="var(--color-hot)" />
          </g>

          <circle
            cx="30"
            cy="0"
            r="1.5"
            fill="var(--color-hot)"
            className="journey-nose-light"
          />
        </g>
      </svg>

      {/* Main viewport composition */}
      <div className="journey-content">
        {/* Header */}
        <header className="journey-header">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className="mono-label text-[10px] tracking-[0.25em] text-text-muted">
                <span className="text-accent">06</span> — FLIGHT LOG
              </span>
              <span className="journey-accent-line" />
            </div>

            <h2 className="journey-display journey-heading">
              <SplitText
                as="span"
                trigger="scroll"
                stagger={0.025}
                duration={0.65}
              >
                MISSION TRAJECTORY.
              </SplitText>
            </h2>
          </div>
        </header>

        {/* Compact filters */}
        <div className="journey-toolbar">
          <div className="journey-filters">
            {(
              [
                { id: 'all', label: 'ALL' },
                { id: 'experience', label: 'MISSIONS' },
                { id: 'education', label: 'EDUCATION' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectFilter(tab.id)}
                className={`journey-filter ${
                  filter === tab.id ? 'is-active' : ''
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="journey-instruction">
            SELECT A LOG TO INSPECT
          </span>
        </div>

        {/* Flight bays (div, not <main>: App.tsx already has the page <main>) */}
        <div className="journey-bays">
          {filter === 'all' && (
            <div className="journey-bays-grid">
              <FlightBayGroup
                bayCode="BAY-01"
                label="FLIGHT MISSIONS"
                entries={experienceEntries}
                activeEntryTitle={activeWaypoint.id}
                expandedEntryTitle={expandedEntryTitle}
                onInspectEntry={handleInspectEntry}
              />

              <FlightBayGroup
                bayCode="BAY-02"
                label="PROPULSION STAGES"
                entries={educationEntries}
                activeEntryTitle={activeWaypoint.id}
                expandedEntryTitle={expandedEntryTitle}
                onInspectEntry={handleInspectEntry}
              />
            </div>
          )}

          {filter === 'experience' && (
            <div className="journey-single-bay">
              <FlightBayGroup
                bayCode="BAY-01"
                label="FLIGHT MISSIONS"
                entries={experienceEntries}
                activeEntryTitle={activeWaypoint.id}
                expandedEntryTitle={expandedEntryTitle}
                onInspectEntry={handleInspectEntry}
              />
            </div>
          )}

          {filter === 'education' && (
            <div className="journey-single-bay">
              <FlightBayGroup
                bayCode="BAY-02"
                label="PROPULSION STAGES"
                entries={educationEntries}
                activeEntryTitle={activeWaypoint.id}
                expandedEntryTitle={expandedEntryTitle}
                onInspectEntry={handleInspectEntry}
              />
            </div>
          )}
        </div>

        {/* Footer telemetry */}
        <footer className="journey-footer">
          <span>
            <span className="text-accent">SYS</span> // CAREER TIMELINE
          </span>
          <span>2022 — 2026+</span>
          <span>
            <span className="text-accent">06</span> / 07
          </span>
        </footer>
      </div>
    </section>
  );
}