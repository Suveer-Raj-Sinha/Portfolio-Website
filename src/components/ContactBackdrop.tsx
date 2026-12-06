import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useDeviceCapability } from '../hooks/useDeviceCapability';

interface ContactBackdropProps {
  activeIntent: string;
}

export function ContactBackdrop({ activeIntent }: ContactBackdropProps) {
  const { prefersReducedMotion } = useDeviceCapability();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cageRef = useRef<HTMLDivElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const pulseRingRef = useRef<HTMLDivElement | null>(null);

  // Pulse the orbital beacon whenever the user switches intent (HIRING / PROJECT / COLLAB)
  useEffect(() => {
    if (prefersReducedMotion || !pulseRingRef.current) return;
    gsap.fromTo(
      pulseRingRef.current,
      { scale: 0.72, opacity: 0.9 },
      { scale: 1.45, opacity: 0, duration: 0.95, ease: 'power2.out', overwrite: true },
    );
  }, [activeIntent, prefersReducedMotion]);

  // Smooth rAF-throttled 3D parallax + cursor spotlight
  useEffect(() => {
    if (prefersReducedMotion || !rootRef.current) return;
    const section = rootRef.current.parentElement;
    if (!section) return;

    const rotXTo = cageRef.current
      ? gsap.quickTo(cageRef.current, 'rotationX', { duration: 0.85, ease: 'power3.out' })
      : null;
    const rotYTo = cageRef.current
      ? gsap.quickTo(cageRef.current, 'rotationY', { duration: 0.85, ease: 'power3.out' })
      : null;

    if (cageRef.current) {
      gsap.set(cageRef.current, { rotationX: 14, rotationY: -10, force3D: true });
    }

    let rafId: number | null = null;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || rafId !== null) return;
      const clientX = e.clientX;
      const clientY = e.clientY;

      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const rect = section.getBoundingClientRect();
        const relX = clientX - rect.left;
        const relY = clientY - rect.top;
        const nx = (relX / rect.width) * 2 - 1;
        const ny = (relY / rect.height) * 2 - 1;

        rotXTo?.(14 - ny * 8);
        rotYTo?.(-10 + nx * 10);

        if (spotlightRef.current) {
          spotlightRef.current.style.transform = `translate3d(${relX}px, ${relY}px, 0) translate(-50%, -50%)`;
        }
      });
    };

    const onPointerLeave = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      rotXTo?.(14);
      rotYTo?.(-10);
    };

    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="contact-live-backdrop absolute inset-0 pointer-events-none overflow-hidden z-0"
    >
      {/* 1. Deep obsidian void + dual ember nebula */}
      <div className="contact-atmosphere" />

      {/* 2. Interactive cursor-following ember spotlight */}
      <div ref={spotlightRef} className="contact-cursor-spotlight" />

      {/* 3. Architectural coordinate dot matrix */}
      <div className="contact-dot-matrix" />

      {/* 4. Monumental ghosted Bebas Neue watermark */}
      <div className="contact-watermark select-none">TRANSMIT</div>

      {/* 5. 3D Perspective Orbital Signal Cage */}
      <div className="contact-3d-stage">
        <div ref={cageRef} className="contact-3d-cage">
          {/* Inclined 3D gyroscope rings */}
          <div className="contact-gyro-ring contact-gyro-ring--1" />
          <div className="contact-gyro-ring contact-gyro-ring--2" />
          <div className="contact-gyro-ring contact-gyro-ring--3" />

          {/* Intent-triggered shockwave pulse ring */}
          <div ref={pulseRingRef} className="contact-intent-pulse" />
        </div>
      </div>

      {/* 6. Animated SVG Signal Packets & Orbital Streams */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="contact-orbital-backdrop"
      >
        <defs>
          <radialGradient id="contactBeaconFade" cx="73%" cy="50%" r="52%">
            <stop offset="0%" stopColor="color-mix(in srgb, var(--color-accent) 65%, transparent)" />
            <stop offset="55%" stopColor="color-mix(in srgb, var(--color-accent) 24%, transparent)" />
            <stop offset="100%" stopColor="color-mix(in srgb, var(--color-accent) 4%, transparent)" />
          </radialGradient>

          <linearGradient id="contactBeamGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="color-mix(in srgb, var(--color-accent) 8%, transparent)" />
            <stop offset="45%" stopColor="color-mix(in srgb, var(--color-accent) 45%, transparent)" />
            <stop offset="75%" stopColor="color-mix(in srgb, var(--color-hot) 60%, transparent)" />
            <stop offset="100%" stopColor="color-mix(in srgb, var(--color-accent) 10%, transparent)" />
          </linearGradient>

          {/* Elliptical orbit path for traveling data packet 1 */}
          <path
            id="contactOrbitPathA"
            d="M 760,450 A 295,155 -18 1,1 1350,450 A 295,155 -18 1,1 760,450"
          />

          {/* Elliptical orbit path for traveling data packet 2 */}
          <path
            id="contactOrbitPathB"
            d="M 835,450 A 220,290 26 1,0 1275,450 A 220,290 26 1,0 835,450"
          />

          {/* Diagonal conduit from Left Headline to Right Dispatch Console */}
          <path id="contactConduitPath" d="M 160,720 Q 620,560 1055,450" />
        </defs>

        {/* Concentric radar rings */}
        <circle
          cx="1055"
          cy="450"
          r="205"
          fill="none"
          stroke="url(#contactBeaconFade)"
          strokeWidth="1.35"
        />
        <circle
          cx="1055"
          cy="450"
          r="315"
          fill="none"
          stroke="url(#contactBeaconFade)"
          strokeWidth="1.35"
          strokeDasharray="4 8"
          className="contact-ring-spin"
        />
        <circle
          cx="1055"
          cy="450"
          r="430"
          fill="none"
          stroke="url(#contactBeaconFade)"
          strokeWidth="1.15"
          strokeDasharray="2 9"
        />

        {/* Elliptical orbital tracks */}
        <use
          href="#contactOrbitPathA"
          fill="none"
          stroke="color-mix(in srgb, var(--color-accent) 45%, transparent)"
          strokeWidth="1.25"
        />
        <use
          href="#contactOrbitPathB"
          fill="none"
          stroke="color-mix(in srgb, var(--color-text) 24%, transparent)"
          strokeWidth="1.15"
          strokeDasharray="5 7"
        />

        {/* Curved telemetry conduit linking left CTA to right Console */}
        <use
          href="#contactConduitPath"
          fill="none"
          stroke="url(#contactBeamGrad)"
          strokeWidth="1.4"
          strokeDasharray="5 6"
        />

        {/* Live traveling light packets with soft glow halos */}
        {!prefersReducedMotion && (
          <>
            <g>
              <circle r="9" fill="color-mix(in srgb, var(--color-accent) 28%, transparent)" />
              <circle r="3.6" fill="var(--color-hot)" />
              <animateMotion dur="9s" repeatCount="indefinite">
                <mpath href="#contactOrbitPathA" />
              </animateMotion>
            </g>

            <g>
              <circle r="8" fill="color-mix(in srgb, var(--color-accent) 25%, transparent)" />
              <circle r="3.2" fill="var(--color-accent)" />
              <animateMotion dur="13s" repeatCount="indefinite">
                <mpath href="#contactOrbitPathB" />
              </animateMotion>
            </g>

            <g>
              <circle r="8" fill="color-mix(in srgb, var(--color-hot) 24%, transparent)" />
              <circle r="3.2" fill="var(--color-hot)" />
              <animateMotion dur="4.2s" repeatCount="indefinite">
                <mpath href="#contactConduitPath" />
              </animateMotion>
            </g>
          </>
        )}
      </svg>
    </div>
  );
}