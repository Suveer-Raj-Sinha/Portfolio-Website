import { useState, useMemo, useRef, useEffect, memo } from 'react';
import gsap from 'gsap';
import {
  TECH_BRANCHES,
  CENTER_NODE,
  ALL_TECHNOLOGIES,
  type TechnologyItem,
  type TechCategoryId,
} from '../data/technologies';
import { useDeviceCapability } from '../hooks/useDeviceCapability';
import { triggerOpenProject } from '../utils/events';
import { playHoverSound, playSelectSound } from '../utils/audio';
import { TechIcon } from './TechIcons';

const VIEWBOX = 600;
const ORBIT_CENTER = 300;
const ORBIT_RADIUS = 160;
const OUTER_ARC_RADIUS = 294;
const DIAL_RADIUS = 276;
const HUB_ANGLES_DEG = [-125, -55, 0, 55, 125, 180];

const MemoTechIcon = memo(TechIcon);

const DIAL_TICKS = Array.from({ length: 72 }, (_, i) => {
  const deg = i * 5;
  const rad = (deg * Math.PI) / 180;
  const isMajor = deg % 30 === 0;
  const isCardinal = deg % 90 === 0;
  const r1 = isCardinal ? 263 : isMajor ? 268 : 271;
  const r2 = DIAL_RADIUS;

  return {
    deg,
    isMajor,
    isCardinal,
    x1: ORBIT_CENTER + r1 * Math.cos(rad),
    y1: ORBIT_CENTER + r1 * Math.sin(rad),
    x2: ORBIT_CENTER + r2 * Math.cos(rad),
    y2: ORBIT_CENTER + r2 * Math.sin(rad),
    labelX: ORBIT_CENTER + 289 * Math.cos(rad),
    labelY: ORBIT_CENTER + 289 * Math.sin(rad),
  };
});

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number,
) {
  const rad = (angleDeg * Math.PI) / 180;

  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function getCurvedTether(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = mx - dy * 0.12;
  const cy = my + dx * 0.12;

  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

export function SkillGraph() {
  const { ready, prefersReducedMotion } = useDeviceCapability();

  const [selectedBranchId, setSelectedBranchId] =
    useState<TechCategoryId>(TECH_BRANCHES[0].id);

  const [selectedTechId, setSelectedTechId] =
    useState<string>(TECH_BRANCHES[0].technologies[0].id);

  const stage3DRef = useRef<HTMLDivElement | null>(null);
  const world3DRef = useRef<HTMLDivElement | null>(null);
  const lastHoverSoundRef = useRef<number>(0);

  const triggerSafeHoverSound = () => {
    const now = performance.now();

    if (now - lastHoverSoundRef.current < 85) return;

    lastHoverSoundRef.current = now;
    playHoverSound();
  };

  const activeBranch = useMemo(
    () =>
      TECH_BRANCHES.find((b) => b.id === selectedBranchId) ??
      TECH_BRANCHES[0],
    [selectedBranchId],
  );

  const activeTech: TechnologyItem = useMemo(
    () =>
      activeBranch.technologies.find(
        (t) => t.id === selectedTechId,
      ) ?? activeBranch.technologies[0],
    [activeBranch, selectedTechId],
  );

  const activeBranchIdx = useMemo(
    () =>
      Math.max(
        0,
        TECH_BRANCHES.findIndex((b) => b.id === activeBranch.id),
      ),
    [activeBranch.id],
  );

  const activeHubAngle = HUB_ANGLES_DEG[activeBranchIdx];

  const activeHubPos = useMemo(
    () =>
      polarToCartesian(
        ORBIT_CENTER,
        ORBIT_CENTER,
        ORBIT_RADIUS,
        activeHubAngle,
      ),
    [activeHubAngle],
  );

  // Satellites use a wider angular spread to reduce overlapping hit areas.
  const activeSatellites = useMemo(() => {
    const techs = activeBranch.technologies;
    const count = techs.length;

    const baseStepDeg = count >= 7 ? 24 : count >= 5 ? 27 : 30;
    const totalSpan = Math.min(165, (count - 1) * baseStepDeg);
    const startAngle = activeHubAngle - totalSpan / 2;

    return techs.map((tech, idx) => {
      const rawAngle =
        count === 1
          ? activeHubAngle
          : startAngle + (totalSpan / (count - 1)) * idx;

      // Extra spread near bottom (90 deg) where pills sit side-by-side horizontally
      const rad = (rawAngle * Math.PI) / 180;
      const bottomProximity = Math.max(0, Math.sin(rad));
      const offsetFromHub = rawAngle - activeHubAngle;
      const angle = activeHubAngle + offsetFromHub * (1 + bottomProximity * 0.22);

      const pos = polarToCartesian(
        ORBIT_CENTER,
        ORBIT_CENTER,
        OUTER_ARC_RADIUS,
        angle,
      );

      return {
        tech,
        x: pos.x,
        y: pos.y,
        angle: Math.round(((angle % 360) + 360) % 360),
        hubX: activeHubPos.x,
        hubY: activeHubPos.y,
        pathD: getCurvedTether(
          activeHubPos.x,
          activeHubPos.y,
          pos.x,
          pos.y,
        ),
      };
    });
  }, [activeBranch, activeHubAngle, activeHubPos]);

  // Ambient constellation micro-stars for inactive branches.
  const inactiveConstellations = useMemo(() => {
    return TECH_BRANCHES.map((branch, bIdx) => {
      if (branch.id === activeBranch.id) return null;

      const hubAngle = HUB_ANGLES_DEG[bIdx];

      const hubPos = polarToCartesian(
        ORBIT_CENTER,
        ORBIT_CENTER,
        ORBIT_RADIUS,
        hubAngle,
      );

      const count = branch.technologies.length;
      const spread = Math.min(110, (count - 1) * 22);
      const start = hubAngle - spread / 2;

      const moons = branch.technologies.map((tech, tIdx) => {
        const angle =
          count === 1
            ? hubAngle
            : start + (spread / (count - 1)) * tIdx;

        const pos = polarToCartesian(
          hubPos.x,
          hubPos.y,
          35,
          angle,
        );

        return {
          id: tech.id,
          x: pos.x,
          y: pos.y,
        };
      });

      return {
        branchId: branch.id,
        hubPos,
        moons,
      };
    }).filter(Boolean);
  }, [activeBranch.id]);

  const activeSatelliteEntry = useMemo(
    () =>
      activeSatellites.find(
        (s) => s.tech.id === activeTech.id,
      ) ?? activeSatellites[0],
    [activeSatellites, activeTech.id],
  );

  const activateBranch = (
    branchId: TechCategoryId,
    isClick = false,
  ) => {
    if (branchId === selectedBranchId) {
      if (isClick) playSelectSound();
      return;
    }

    if (isClick) playSelectSound();
    else triggerSafeHoverSound();

    setSelectedBranchId(branchId);

    const nextBranch = TECH_BRANCHES.find(
      (b) => b.id === branchId,
    );

    if (nextBranch && nextBranch.technologies.length > 0) {
      setSelectedTechId(nextBranch.technologies[0].id);
    }
  };

  const activateTech = (
    tech: TechnologyItem,
    isClick = false,
  ) => {
    if (
      tech.id === selectedTechId &&
      tech.category === selectedBranchId
    ) {
      if (isClick) playSelectSound();
      return;
    }

    if (isClick) playSelectSound();
    else triggerSafeHoverSound();

    setSelectedBranchId(tech.category);
    setSelectedTechId(tech.id);
  };

  // Unified 3D world tilt with reduced movement for stable pointer targeting.
  useEffect(() => {
    if (
      !ready ||
      prefersReducedMotion ||
      !stage3DRef.current ||
      !world3DRef.current
    ) {
      return;
    }

    const stage = stage3DRef.current;
    const world = world3DRef.current;

    const rotXTo = gsap.quickTo(world, 'rotationX', {
      duration: 0.75,
      ease: 'power3.out',
    });

    const rotYTo = gsap.quickTo(world, 'rotationY', {
      duration: 0.75,
      ease: 'power3.out',
    });

    gsap.set(world, {
      rotationX: 0,
      rotationY: 0,
      force3D: true,
    });

    let rafId: number | null = null;

    const onPointerMove = (e: PointerEvent) => {
      if (
        (e.pointerType !== 'mouse' && e.pointerType !== 'pen') ||
        rafId !== null
      ) {
        return;
      }

      const clientX = e.clientX;
      const clientY = e.clientY;

      rafId = window.requestAnimationFrame(() => {
        rafId = null;

        const rect = stage.getBoundingClientRect();

        if (!rect.width || !rect.height) return;

        const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((clientY - rect.top) / rect.height) * 2 - 1;

        rotXTo(-ny * 2);
        rotYTo(nx * 2);
      });
    };

    const onPointerLeave = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      rotXTo(12);
      rotYTo(-6);
    };

    stage.addEventListener('pointermove', onPointerMove, {
      passive: true,
    });

    stage.addEventListener('pointerleave', onPointerLeave);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }

      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerleave', onPointerLeave);

      gsap.killTweensOf(world);
      gsap.set(world, { clearProps: 'transform' });
    };
  }, [ready, prefersReducedMotion]);

  if (!ready) return null;

  return (
    <div className="w-full max-w-[1340px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-center min-h-0">

      {/* LEFT COLUMN: DOMAIN TABS, SKILL MATRIX & SPEC HUD */}

      <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col justify-between gap-3 min-w-0 lg:h-[436px]">

        {/* Domain Selector */}

        <div
          role="tablist"
          aria-label="Technology architecture domains"
          className="max-lg:hidden grid grid-cols-2 sm:grid-cols-3 gap-2 shrink-0 lg:h-[82px]"
        >
          {TECH_BRANCHES.map((branch, idx) => {
            const isSelected = branch.id === activeBranch.id;

            return (
              <button
                key={branch.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onPointerEnter={(e) => {
                  if (
                    e.pointerType === 'mouse' ||
                    e.pointerType === 'pen'
                  ) {
                    activateBranch(branch.id, false);
                  }
                }}
                onClick={() => activateBranch(branch.id, true)}
                className={`skill-domain-tab px-2.5 py-2 rounded-lg text-left transition-colors duration-150 cursor-pointer flex items-center justify-between gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${isSelected ? 'is-selected' : ''
                  }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-ink' : 'bg-accent'
                      }`}
                  />

                  <span className="text-[11px] font-semibold truncate">
                    {branch.shortLabel}
                  </span>
                </div>

                <span
                  className={`mono-label text-[10px] shrink-0 ${isSelected
                    ? 'text-ink/80 font-bold'
                    : 'text-text-muted/65'
                    }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Domain Matrix */}

        <div className="skill-hud-panel rounded-xl p-3 lg:p-3.5 flex flex-col gap-2 lg:gap-2.5 shrink-0 lg:h-[154px] overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 shrink-0">
            <div className="min-w-0">
              <span className="mono-label text-[10px] uppercase tracking-[0.22em] text-accent block truncate">
                ACTIVE ORBIT // {activeBranch.label}
              </span>

              <p data-extra="2" className="max-lg:hidden text-xs text-text-muted truncate mt-0.5">
                {activeBranch.description}
              </p>
            </div>

            <span className="mono-label text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-text-muted shrink-0">
              {String(activeBranch.technologies.length).padStart(2, '0')} NODES
            </span>
          </div>

          {/* All domains' chips are stacked in the same grid cell; only the active one is visible.
              The panel is therefore always as tall as the tallest domain, so the section
              never changes size when you switch domains. */}
          <div className="grid flex-1 min-h-0 overflow-y-auto pr-0.5 max-lg:overflow-visible">
            {TECH_BRANCHES.map((branch) => {
              const isBranchActive = branch.id === activeBranch.id;

              return (
                <div
                  key={`chips-${branch.id}`}
                  aria-hidden={!isBranchActive}
                  className={`col-start-1 row-start-1 flex flex-wrap content-start gap-1.5 ${isBranchActive ? '' : 'invisible pointer-events-none'
                    }`}
                >
                  {branch.technologies.map((tech) => {
                    const isTechActive =
                      isBranchActive && tech.id === activeTech.id;

                    return (
                      <button
                        key={tech.id}
                        type="button"
                        tabIndex={isBranchActive ? 0 : -1}
                        onPointerEnter={(e) => {
                          if (
                            e.pointerType === 'mouse' ||
                            e.pointerType === 'pen'
                          ) {
                            activateTech(tech, false);
                          }
                        }}
                        onClick={() => activateTech(tech, true)}
                        className={`skill-matrix-pill max-lg:shrink-0 max-lg:whitespace-nowrap px-2.5 py-1.5 max-lg:py-2 rounded-lg text-xs font-mono transition-colors duration-150 flex items-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${isTechActive ? 'is-active' : ''
                          }`}
                      >
                        <MemoTechIcon
                          id={tech.iconId}
                          size={13}
                          className="shrink-0"
                        />

                        <span className="text-[11px]">{tech.name}</span>

                        {tech.status === 'learning' && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-accent"
                            title="Currently learning"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Architectural Spec Readout */}

        <div className="skill-spec-card rounded-xl p-3 lg:p-3.5 flex flex-col justify-between max-lg:gap-2 shrink-0 max-lg:h-[9.75rem] lg:h-[176px] overflow-hidden">
          <div className="flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-ink border border-accent/45 flex items-center justify-center shrink-0">
                <MemoTechIcon
                  id={activeTech.iconId}
                  size={17}
                />
              </div>

              <div className="min-w-0">
                <h3 className="font-semibold text-text text-sm leading-tight truncate" title={activeTech.name}>
                  {activeTech.name}
                </h3>

                <span className="mono-label text-[9px] text-accent uppercase tracking-[0.2em] block mt-0.5">
                  SPEC // {activeBranch.shortLabel} ({ALL_TECHNOLOGIES.length} TOTAL)
                </span>
              </div>
            </div>

            {activeTech.statusLabel && (
              <span
                className={`text-[9px] font-mono px-2 py-0.5 rounded border uppercase tracking-wider shrink-0 ${activeTech.status === 'learning'
                  ? 'bg-accent/20 border-accent text-accent font-semibold'
                  : activeTech.status === 'dsa'
                    ? 'bg-cyan-950/50 border-cyan-500/50 text-cyan-400 font-medium'
                    : 'bg-ink border-white/10 text-text-muted'
                  }`}
              >
                {activeTech.statusLabel}
              </span>
            )}
          </div>

          <p data-extra="1" className="text-xs text-text-muted leading-relaxed line-clamp-3 max-lg:line-clamp-2 max-lg:min-h-[2.5rem] my-auto">
            {activeTech.description}
          </p>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 h-[30px] shrink-0 overflow-hidden">
            <span className="mono-label text-[9px] text-text-muted/70 uppercase tracking-[0.2em] shrink-0">
              {activeTech.relatedProjects &&
                activeTech.relatedProjects.length > 0
                ? 'VERIFIED WORK:'
                : 'ARCHITECTURE ROLE:'}
            </span>

            {activeTech.relatedProjects &&
              activeTech.relatedProjects.length > 0 ? (
              <div className="flex items-center justify-end gap-1.5 overflow-x-auto no-scrollbar">
                {activeTech.relatedProjects.map((proj) => (
                  <button
                    key={proj.name}
                    type="button"
                    onClick={() => {
                      playSelectSound();

                      document
                        .getElementById('projects')
                        ?.scrollIntoView({ behavior: 'smooth' });

                      window.setTimeout(
                        () => triggerOpenProject(proj.name),
                        350,
                      );
                    }}
                    className="text-[10px] font-mono bg-accent/15 hover:bg-accent hover:text-ink text-accent px-2 py-0.5 rounded border border-accent/40 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{proj.name}</span>
                    <span className="opacity-75">[{proj.tag}]</span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                ))}
              </div>
            ) : (
              <span className="mono-label text-[10px] text-text-muted/80 truncate">
                CORE STACK PRODUCTION TOOLING
              </span>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: 3D ORBITAL ASTROLABE */}

      <div
        ref={stage3DRef}
        className="order-1 lg:order-2 lg:col-span-7 flex flex-col lg:flex-row items-center justify-center skill-3d-viewport relative"
      >
        {/* Instrument Telemetry */}

        <div
          aria-hidden="true"
          className="hidden xl:flex flex-col items-end gap-0.5 absolute top-0 right-2 mono-label text-[9px] tracking-[0.2em] text-text-muted/70 pointer-events-none"
        >
          <span>
            SECTOR <span className="text-accent">0{activeBranchIdx + 1}/06</span>
          </span>

          <span>
            AZIMUTH{' '}
            <span className="text-text">
              {String(activeSatelliteEntry?.angle ?? 0).padStart(3, '0')}°
            </span>
          </span>

          <span>
            ACTIVE{' '}
            <span className="text-accent uppercase">
              {activeTech.name}
            </span>
          </span>
        </div>

        {/* Astrolabe Container */}

        <div className="relative w-full max-w-[min(560px,calc(100svh-290px))] max-lg:max-w-[min(100%,44svh)] aspect-square select-none flex items-center justify-center">

          {/* Unified 3D World */}

          <div
            ref={world3DRef}
            className="skill-3d-world absolute inset-0"
          >

            {/* 3D Armillary Layer */}

            <div
              aria-hidden="true"
              className="skill-3d-plane absolute inset-0 pointer-events-none"
            >
              <div className="skill-astrolabe-aura" />

              <div className="skill-armillary-ring skill-armillary-ring--1" />
              <div className="skill-armillary-ring skill-armillary-ring--2" />
              <div className="skill-armillary-ring skill-armillary-ring--3" />

              <div className="skill-armillary-axis" />
            </div>

            {/* Precision Astrolabe SVG */}

            <svg
              viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
              className="skill-3d-svg absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              aria-label="Interactive 3D orbital astrolabe of technical domains"
            >
              <defs>
                <path
                  id="activeCoreToHubPath"
                  d={`M ${ORBIT_CENTER} ${ORBIT_CENTER} L ${activeHubPos.x} ${activeHubPos.y}`}
                />

                {activeSatelliteEntry && (
                  <path
                    id="activeHubToSatPath"
                    d={activeSatelliteEntry.pathD}
                  />
                )}
              </defs>

              <circle
                cx={ORBIT_CENTER}
                cy={ORBIT_CENTER}
                r={DIAL_RADIUS}
                fill="none"
                stroke="color-mix(in srgb, var(--color-text) 10%, transparent)"
                strokeWidth="0.9"
              />

              {DIAL_TICKS.map((t) => (
                <g key={`tick-${t.deg}`}>
                  <line
                    x1={t.x1}
                    y1={t.y1}
                    x2={t.x2}
                    y2={t.y2}
                    stroke={
                      t.isCardinal
                        ? 'color-mix(in srgb, var(--color-accent) 65%, transparent)'
                        : t.isMajor
                          ? 'color-mix(in srgb, var(--color-text) 28%, transparent)'
                          : 'color-mix(in srgb, var(--color-text) 12%, transparent)'
                    }
                    strokeWidth={t.isCardinal ? 1.4 : 0.85}
                  />

                  {t.isCardinal && (
                    <text
                      x={t.labelX}
                      y={t.labelY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="color-mix(in srgb, var(--color-text) 42%, transparent)"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      {String(t.deg).padStart(3, '0')}°
                    </text>
                  )}
                </g>
              ))}

              <circle
                cx={ORBIT_CENTER}
                cy={ORBIT_CENTER}
                r={OUTER_ARC_RADIUS}
                fill="none"
                stroke="color-mix(in srgb, var(--color-accent) 20%, transparent)"
                strokeWidth="1"
                strokeDasharray="2 7"
              />

              <circle
                cx={ORBIT_CENTER}
                cy={ORBIT_CENTER}
                r={ORBIT_RADIUS}
                fill="none"
                stroke="color-mix(in srgb, var(--color-text) 24%, transparent)"
                strokeWidth="1.15"
              />

              <circle
                cx={ORBIT_CENTER}
                cy={ORBIT_CENTER}
                r={88}
                fill="none"
                stroke="color-mix(in srgb, var(--color-accent) 42%, transparent)"
                strokeWidth="1.1"
                strokeDasharray="4 6"
                className="skill-astrolabe-spin"
              />

              <circle
                cx={ORBIT_CENTER}
                cy={ORBIT_CENTER}
                r={70}
                fill="none"
                stroke="color-mix(in srgb, var(--color-text) 22%, transparent)"
                strokeWidth="1"
                strokeDasharray="16 6 2 6"
                className="skill-astrolabe-spin-reverse"
              />

              <circle
                cx={ORBIT_CENTER}
                cy={ORBIT_CENTER}
                r={54}
                fill="none"
                stroke="color-mix(in srgb, var(--color-accent) 50%, transparent)"
                strokeWidth="1.2"
                strokeDasharray="28 12"
                className="skill-astrolabe-spin"
              />

              {inactiveConstellations.map(
                (group) =>
                  group && (
                    <g
                      key={`constellation-${group.branchId}`}
                      opacity="0.65"
                    >
                      <circle
                        cx={group.hubPos.x}
                        cy={group.hubPos.y}
                        r={35}
                        fill="none"
                        stroke="color-mix(in srgb, var(--color-text) 10%, transparent)"
                        strokeWidth="0.75"
                        strokeDasharray="2 4"
                      />

                      {group.moons.map((m) => (
                        <g key={`micro-${m.id}`}>
                          <line
                            x1={group.hubPos.x}
                            y1={group.hubPos.y}
                            x2={m.x}
                            y2={m.y}
                            stroke="color-mix(in srgb, var(--color-text) 13%, transparent)"
                            strokeWidth="0.75"
                          />

                          <circle
                            cx={m.x}
                            cy={m.y}
                            r={2.2}
                            fill="color-mix(in srgb, var(--color-accent) 65%, transparent)"
                          />
                        </g>
                      ))}
                    </g>
                  ),
              )}

              {TECH_BRANCHES.map((branch, idx) => {
                const angle = HUB_ANGLES_DEG[idx];

                const hubPos = polarToCartesian(
                  ORBIT_CENTER,
                  ORBIT_CENTER,
                  ORBIT_RADIUS,
                  angle,
                );

                const isSelected = branch.id === activeBranch.id;

                return (
                  <line
                    key={`orbit-branch-${branch.id}`}
                    x1={ORBIT_CENTER}
                    y1={ORBIT_CENTER}
                    x2={hubPos.x}
                    y2={hubPos.y}
                    stroke={
                      isSelected
                        ? 'var(--color-accent)'
                        : 'color-mix(in srgb, var(--color-text) 16%, transparent)'
                    }
                    strokeWidth={isSelected ? 2.1 : 1}
                    strokeDasharray={isSelected ? 'none' : '3 5'}
                  />
                );
              })}

              {activeSatellites.map(({ tech, pathD }) => {
                const isTechSelected = tech.id === activeTech.id;

                return (
                  <path
                    key={`sat-tether-${tech.id}`}
                    className="max-lg:hidden"
                    d={pathD}
                    fill="none"
                    stroke={
                      isTechSelected
                        ? 'var(--color-hot)'
                        : 'color-mix(in srgb, var(--color-accent) 48%, transparent)'
                    }
                    strokeWidth={isTechSelected ? 1.9 : 1.15}
                  />
                );
              })}

              {!prefersReducedMotion && (
                <>
                  <g>
                    <circle
                      r="7"
                      fill="color-mix(in srgb, var(--color-accent) 35%, transparent)"
                    />
                    <circle r="2.8" fill="var(--color-hot)" />

                    <animateMotion
                      dur="2.1s"
                      repeatCount="indefinite"
                    >
                      <mpath href="#activeCoreToHubPath" />
                    </animateMotion>
                  </g>

                  {activeSatelliteEntry && (
                    <g className="max-lg:hidden">
                      <circle
                        r="7"
                        fill="color-mix(in srgb, var(--color-hot) 32%, transparent)"
                      />
                      <circle r="2.6" fill="var(--color-hot)" />

                      <animateMotion
                        dur="2.5s"
                        repeatCount="indefinite"
                      >
                        <mpath href="#activeHubToSatPath" />
                      </animateMotion>
                    </g>
                  )}
                </>
              )}
            </svg>

            {/* CORE STACK Sphere */}

            <div className="skill-astrolabe-sun skill-astrolabe-sun--sculpted skill-3d-sun absolute flex flex-col items-center justify-center w-22 h-22 rounded-full pointer-events-none">
              <span className="w-2 h-2 rounded-full bg-[var(--color-hot)] shadow-[0_0_12px_var(--color-accent)] mb-1" />

              <span className="mono-label text-[9px] font-bold text-text tracking-widest">
                {CENTER_NODE.label}
              </span>

              <span className="text-[8px] text-text-muted/75">
                {CENTER_NODE.sublabel}
              </span>
            </div>

            {/* Six Planetary Domain Hubs */}

            {TECH_BRANCHES.map((branch, idx) => {
              const angle = HUB_ANGLES_DEG[idx];

              const pos = polarToCartesian(
                ORBIT_CENTER,
                ORBIT_CENTER,
                ORBIT_RADIUS,
                angle,
              );

              const isSelected = branch.id === activeBranch.id;

              return (
                <button
                  key={`planet-${branch.id}`}
                  type="button"
                  onPointerEnter={(e) => {
                    if (
                      e.pointerType === 'mouse' ||
                      e.pointerType === 'pen'
                    ) {
                      activateBranch(branch.id, false);
                    }
                  }}
                  onClick={() => activateBranch(branch.id, true)}
                  className={`skill-planet-node skill-3d-planet absolute px-2.5 py-1 max-lg:py-2 rounded-full text-[11px] font-semibold tracking-wide flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${isSelected
                    ? 'is-selected z-30'
                    : 'opacity-85 hover:opacity-100 z-20'
                    }`}
                  style={{
                    left: `${(pos.x / VIEWBOX) * 100}%`,
                    top: `${(pos.y / VIEWBOX) * 100}%`,
                  }}
                  aria-label={`Inspect ${branch.label} orbit`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-ink' : 'bg-accent'
                      }`}
                  />

                  <span>{branch.shortLabel}</span>
                </button>
              );
            })}

            {/* Outer-Arc Technology Satellites */}


            {activeSatellites.map(({ tech, x, y }) => {
              const isTechSelected = tech.id === activeTech.id;

              return (
                <button
                  key={`sat-pill-${tech.id}`}
                  type="button"
                  onMouseEnter={() => activateTech(tech, false)}
                  onFocus={() => activateTech(tech, false)}
                  onClick={() => activateTech(tech, true)}
                  className={`skill-satellite-pill skill-3d-satellite max-lg:hidden absolute px-2.5 py-1 rounded-full text-[10px] font-mono flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${isTechSelected ? 'is-selected z-40' : 'z-30'
                    }`}
                  style={{
                    left: `${(x / VIEWBOX) * 100}%`,
                    top: `${(y / VIEWBOX) * 100}%`,
                  }}
                  aria-label={`Inspect ${tech.name}`}
                >
                  <MemoTechIcon
                    id={tech.iconId}
                    size={12}
                    className="shrink-0"
                  />
                  <span>{tech.name}</span>
                </button>
              );
            })}

          </div>
        </div>

        {/* Phones: the six domains are the controls; technologies show in the panel below */}
        <p data-extra="2" className="lg:hidden mono-label text-[10px] tracking-[0.22em] uppercase text-text-muted/70 text-center mt-2">
          TAP A DOMAIN TO EXPLORE ITS STACK
        </p>
      </div>
    </div>
  );
}