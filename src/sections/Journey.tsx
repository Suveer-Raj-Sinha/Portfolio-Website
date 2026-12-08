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
  label?: 'right' | 'left' | 'none';
}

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
  compact = false,
}: {
  bayCode: string;
  label: string;
  entries: JourneyEntry[];
  activeEntryTitle: string;
  expandedEntryTitle: string;
  onInspectEntry: (entry: JourneyEntry, isClick: boolean) => void;
  compact?: boolean;
}) {
  return (
    <div className={`journey-bay ${compact ? 'journey-bay-compact' : ''}`}>
      <div data-extra="2" className="journey-bay-heading !mb-2 !pb-2 sm:!mb-5 sm:!pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="journey-bay-indicator" />
          <span className="mono-label text-accent tracking-[0.18em] !text-[11px]">
            {bayCode} // {label}
          </span>
        </div>
        <span className="mono-label text-text-muted/60 !text-[11px]">
          {String(entries.length).padStart(2, '0')} LOGS
        </span>
      </div>

      <div className="journey-entry-list !gap-2 sm:!gap-3">
        {entries.map((entry, idx) => {
          const isTargeted = activeEntryTitle === entry.title;
          const isExpanded = expandedEntryTitle === entry.title;

          return (
            <article
              key={entry.title + entry.org}
              className={`journey-entry ${isTargeted ? 'is-targeted' : ''} ${isExpanded ? 'is-expanded' : ''}`}
              onMouseEnter={() => onInspectEntry(entry, false)}
            >
              <button
                type="button"
                className="journey-entry-trigger !py-2.5 !px-3 !gap-3 sm:!py-4 sm:!px-4 sm:!gap-4"
                aria-expanded={isExpanded}
                onClick={() => onInspectEntry(entry, true)}
              >
                <span
                  className={`journey-entry-node ${
                    isTargeted || isExpanded ? 'is-active' : ''
                  } ${idx === 0 ? 'is-latest' : ''}`}
                />

                <span className="journey-entry-main">
                  <span className="journey-entry-meta !text-[10px] sm:!text-[11px] !mb-1 sm:!mb-2">
                    <span>{entry.period}</span>
                    {entry.badge && (
                      <span className="journey-entry-badge">
                        {entry.badge}
                      </span>
                    )}
                  </span>

                  <span className="journey-entry-title !text-[13px] sm:!text-[15px] !leading-snug">
                    {entry.title}
                  </span>

                  <span className="journey-entry-org !text-[11px] sm:!text-[12px] !mt-1 sm:!mt-1.5">
                    {entry.org}
                  </span>
                </span>

                <span className="journey-entry-toggle !text-[18px]">
                  {isExpanded ? '−' : '+'}
                </span>
              </button>

              {isExpanded && (
                <div className="journey-entry-details">
                  {entry.bullets && entry.bullets.length > 0 && (
                    <ul className="journey-entry-bullets">
                      {entry.bullets.slice(0, compact ? 1 : 2).map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  )}

                  {entry.tech && entry.tech.length > 0 && (
                    <div className="journey-entry-tech">
                      {entry.tech.slice(0, compact ? 4 : entry.tech.length).map((tech) => (
                        <span key={tech}>{tech}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function Journey() {
  const [filter, setFilter] = useState<JourneyFilter>('all');
  const [activeWaypoint, setActiveWaypoint] = useState<WaypointNode>(WAYPOINTS[4]);
  const [expandedEntryTitle, setExpandedEntryTitle] = useState('');
  const [waypointCoords, setWaypointCoords] = useState<
    Record<string, { x: number; y: number }>
  >({});

  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  const { prefersReducedMotion } = useDeviceCapability();

  const isMobile = viewport.width <= 640;
  const isTablet = viewport.width > 640 && viewport.width <= 1024;
  const isShortScreen = viewport.height <= 760;

  const sectionRef = useRef<HTMLElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const shipGroupRef = useRef<SVGGElement | null>(null);
  const trailGroupRef = useRef<SVGGElement | null>(null);
  const pulseCircleRef = useRef<SVGCircleElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const progressProxyRef = useRef({ value: WAYPOINTS[4].progress });
  const lastHoverSoundRef = useRef(0);

  useEffect(() => {
    const updateViewport = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  const renderShipAt = useCallback((progress: number) => {
    const path = pathRef.current;
    const ship = shipGroupRef.current;
    const trail = trailGroupRef.current;

    if (!path || !ship) return;

    const totalLength = path.getTotalLength();
    const clamped = Math.max(0.02, Math.min(0.99, progress));
    const dist = clamped * totalLength;

    const point = path.getPointAtLength(dist);
    const ahead = path.getPointAtLength(Math.min(totalLength, dist + 6));

    const angle =
      (Math.atan2(ahead.y - point.y, ahead.x - point.x) * 180) / Math.PI;

    ship.setAttribute(
      'transform',
      `translate(${point.x.toFixed(1)}, ${point.y.toFixed(1)}) rotate(${angle.toFixed(1)})`,
    );

    path.style.strokeDasharray = `${totalLength}`;
    path.style.strokeDashoffset = `${(totalLength * (1 - clamped)).toFixed(1)}`;

    if (!trail) return;

    const particles = Array.from(trail.children) as SVGCircleElement[];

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
      particle.setAttribute('r', (0.8 + fade * 1.8).toFixed(2));
      particle.style.opacity = (
        fade * (0.22 + Math.sin(index * 0.7) * 0.12)
      ).toFixed(2);
    });
  }, []);

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;

    const totalLength = path.getTotalLength();
    const coords: Record<string, { x: number; y: number }> = {};

    WAYPOINTS.forEach((waypoint) => {
      const point = path.getPointAtLength(waypoint.progress * totalLength);
      coords[waypoint.id] = { x: point.x, y: point.y };
    });

    setWaypointCoords(coords);
    renderShipAt(WAYPOINTS[4].progress);
  }, [renderShipAt]);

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
      onUpdate: () => renderShipAt(progressProxyRef.current.value),
    });

    if (pulseCircleRef.current) {
      gsap.fromTo(
        pulseCircleRef.current,
        { attr: { r: 6 }, opacity: 0.9 },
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

    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [prefersReducedMotion]);

  const handleInspectEntry = (entry: JourneyEntry, isClick: boolean) => {
    const waypoint = WAYPOINTS.find((item) => item.id === entry.title);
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
        (waypoint) => waypoint.id === experienceEntries[0]?.title,
      );
      if (lead) setActiveWaypoint(lead);
    } else if (nextFilter === 'education') {
      const lead = WAYPOINTS.find(
        (waypoint) => waypoint.id === educationEntries[0]?.title,
      );
      if (lead) setActiveWaypoint(lead);
    } else {
      setActiveWaypoint(WAYPOINTS[4]);
    }
  };

  const activeCoord = waypointCoords[activeWaypoint.id] ?? END_POINT;

  const renderFilters = (compact = false) => (
    <div className={`journey-filters ${compact ? 'journey-filters-compact' : ''}`}>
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
          className={`journey-filter ${filter === tab.id ? 'is-active' : ''} !py-2 !px-3 sm:!py-3 sm:!px-5 !text-[10px] sm:!text-[11px]`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );

  const renderBays = (compact = false) => (
    <>
      {filter === 'all' && (
        <div className="journey-bays-grid">
          <FlightBayGroup
            bayCode="BAY-01"
            label="FLIGHT MISSIONS"
            entries={experienceEntries}
            activeEntryTitle={activeWaypoint.id}
            expandedEntryTitle={expandedEntryTitle}
            onInspectEntry={handleInspectEntry}
            compact={compact}
          />
          <FlightBayGroup
            bayCode="BAY-02"
            label="PROPULSION STAGES"
            entries={educationEntries}
            activeEntryTitle={activeWaypoint.id}
            expandedEntryTitle={expandedEntryTitle}
            onInspectEntry={handleInspectEntry}
            compact={compact}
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
            compact={compact}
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
            compact={compact}
          />
        </div>
      )}
    </>
  );

  return (
    <section
      ref={sectionRef}
      id="journey"
      className={`journey-section relative w-full ${
        isMobile ? 'journey-layout-mobile' : isTablet ? 'journey-layout-tablet' : 'journey-layout-desktop'
      }`}
    >
      <div
        aria-hidden="true"
        ref={spotlightRef}
        className="journey-cursor-spotlight"
      />

      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className={`journey-flight-svg ${isMobile ? 'journey-flight-mobile' : ''}`}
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

        <path
          d={FLIGHT_PATH_D}
          fill="none"
          stroke="color-mix(in srgb, var(--color-text) 18%, transparent)"
          strokeWidth="1.3"
          strokeDasharray="5 8"
        />

        <path
          ref={pathRef}
          d={FLIGHT_PATH_D}
          fill="none"
          stroke="url(#journeyThrustGrad)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        <g ref={trailGroupRef} className="journey-particle-trail">
          {Array.from({ length: 25 }, (_, index) => (
            <circle
              key={index}
              r="1.5"
              fill={index % 4 === 0 ? 'var(--color-hot)' : 'var(--color-accent)'}
              opacity="0"
            />
          ))}
        </g>

        {WAYPOINTS.map((waypoint) => {
          const point = waypointCoords[waypoint.id];
          if (!point) return null;

          const isCurrent = activeWaypoint.id === waypoint.id;
          const isDimmed =
            filter !== 'all' && waypoint.category !== filter;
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

        <g
          ref={shipGroupRef}
          transform={`translate(${END_POINT.x},${END_POINT.y})`}
          className="journey-interceptor"
        >
          <g className="journey-engine-glow">
            <ellipse cx="-15" cy="-6" rx="19" ry="5" fill="url(#journeyEngineCore)" />
            <ellipse cx="-15" cy="6" rx="19" ry="5" fill="url(#journeyEngineCore)" />
          </g>

          <g className="journey-engine-flames">
            <path d="M -10 -6 L -40 -9 L -23 -6 L -40 -3 Z" fill="var(--color-accent)" className="journey-plasma-flame" />
            <path d="M -10 6 L -40 9 L -23 6 L -40 3 Z" fill="var(--color-accent)" className="journey-plasma-flame journey-plasma-flame--secondary" />
            <path d="M -11 -6 L -28 -6 L -17 -6 Z" fill="var(--color-hot)" opacity="0.95" />
            <path d="M -11 6 L -28 6 L -17 6 Z" fill="var(--color-hot)" opacity="0.95" />
          </g>

          <path d="M -9 -10 L -18 -8 L -18 8 L -9 10 Z" fill="#29201a" stroke="#ffb16b" strokeWidth="0.8" />
          <path d="M 30 0 L -7 -17 L -17 -15 L -10 0 L -17 15 L -7 17 Z" fill="#17110d" stroke="var(--color-hot)" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M 10 -5 L -9 -14 L -4 -4 Z" fill="#382317" stroke="var(--color-accent)" strokeWidth="0.7" />
          <path d="M 10 5 L -9 14 L -4 4 Z" fill="#382317" stroke="var(--color-accent)" strokeWidth="0.7" />
          <path d="M 32 0 L 13 -5 L -11 -4 L -15 0 L -11 4 L 13 5 Z" fill="#d7c9b4" stroke="var(--color-hot)" strokeWidth="1" strokeLinejoin="round" />
          <path d="M 22 0 L 12 -3 L 1 -2 L -2 0 L 1 2 L 12 3 Z" fill="#39251a" stroke="#ff9b4a" strokeWidth="0.8" />
          <path d="M 18 0 L 10 -1.5 L 5 -1 L 12 0 Z" fill="var(--color-hot)" opacity="0.75" />
          <path d="M 8 -4 L -3 -8 M 8 4 L -3 8" fill="none" stroke="var(--color-accent)" strokeWidth="0.8" />

          <g className="journey-navigation-lights">
            <circle cx="-15" cy="-15" r="1.8" fill="var(--color-accent)" />
            <circle cx="-15" cy="15" r="1.8" fill="var(--color-hot)" />
          </g>

          <circle cx="30" cy="0" r="1.5" fill="var(--color-hot)" className="journey-nose-light" />
        </g>
      </svg>

      <div className={`journey-content ${
        isMobile
          ? 'journey-content-mobile'
          : isTablet
            ? 'journey-content-tablet'
            : 'journey-content-desktop'
      } ${isShortScreen ? 'journey-content-short' : ''}`}>
        <header className="journey-header !mb-3 sm:!mb-8">
          <div>
            <div className="flex items-center gap-3 !mb-2 sm:!mb-3">
              <span className="mono-label text-[11px] tracking-[0.25em] text-text-muted">
                <span className="text-accent">06</span> — FLIGHT LOG
              </span>
              <span className="journey-accent-line" />
            </div>

            <h2 className="journey-display journey-heading !text-[clamp(2rem,9vw,3rem)] sm:!text-[clamp(2.5rem,5vw,4.5rem)] !leading-[1.05]">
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

        <div className={`journey-toolbar !mb-3 sm:!mb-8 ${
          isMobile ? 'journey-toolbar-mobile' : ''
        }`}>
          {renderFilters(isMobile || isTablet)}
          <span data-extra="2" className="journey-instruction !text-[11px]">
            SELECT A LOG TO INSPECT
          </span>
        </div>

        <div className={`journey-bays ${
          isMobile
            ? 'journey-bays-mobile'
            : isTablet
              ? 'journey-bays-tablet'
              : 'journey-bays-desktop'
        }`}>
          {renderBays(isMobile || isTablet)}
        </div>

        <footer data-extra="2" className="journey-footer !mt-3 sm:!mt-8 !pt-2 sm:!pt-4">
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