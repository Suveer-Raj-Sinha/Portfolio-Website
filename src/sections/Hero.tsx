import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useDeviceCapability } from '../hooks/useDeviceCapability';
import { Magnetic } from '../components/Magnetic';
import { SplitText } from '../components/SplitText';

const SUPPORTING_LINES = [
  'Turning ideas into intuitive, immersive digital experiences.',
  'I craft digital experiences through thoughtful interfaces, intuitive interactions, and purposeful design.',
  'Where thoughtful design meets interactive technology.',
];

const HEADLINE_LINES = ['EXPERIENCES', 'WORTH FALLING', 'FOR.'];

export function Hero() {
  const { prefersReducedMotion, ready } = useDeviceCapability();
  const subRef = useRef<HTMLDivElement | null>(null);
  const [activeLine, setActiveLine] = useState(0);

  useEffect(() => {
    if (!ready || prefersReducedMotion) return;

    const interval = window.setInterval(() => {
      setActiveLine((current) => (current + 1) % SUPPORTING_LINES.length);
    }, 4000);

    return () => window.clearInterval(interval);
  }, [ready, prefersReducedMotion]);

  useEffect(() => {
    if (!ready || prefersReducedMotion || !subRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        subRef.current,
        { autoAlpha: 0, y: 20 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 1,
          delay: 0.8,
          ease: 'power3.out',
        },
      );
    });

    return () => ctx.revert();
  }, [ready, prefersReducedMotion]);

  return (
    <section id="hero" className="monolith-hero">
      <div className="monolith-hero__background" aria-hidden="true">
        <img
          src="/images/monolith-hero.png"
          alt=""
          fetchPriority="high"
        />
      </div>

      <div className="monolith-hero__overlay" aria-hidden="true" />

      <div className="monolith-hero__content">
        {/* Top header removed: the fixed Nav already carries the name,
            and the discipline label now lives in the bottom strip. */}

        <div className="monolith-hero__main">
          <div className="monolith-hero__copy">
            <p className="monolith-hero__eyebrow" data-extra="2">
              DESIGNING DIGITAL EXPERIENCES
            </p>

            <h1
              className="monolith-hero__headline"
              aria-label="Experiences worth falling for."
            >
              {HEADLINE_LINES.map((line, index) => (
                <span className="monolith-hero__line" key={line}>
                  <SplitText
                    as="span"
                    trigger="load"
                    delay={0.25 + index * 0.16}
                    stagger={0.045}
                    duration={0.9}
                    clip
                  >
                    {line}
                  </SplitText>
                </span>
              ))}
            </h1>

            <div ref={subRef} className="monolith-hero__details">
              <div className="monolith-hero__description" data-extra="1">
                <p key={activeLine}>
                  {SUPPORTING_LINES[activeLine]}
                </p>
              </div>

              <div className="monolith-hero__actions">
                <Magnetic
                  href="#projects"
                  className="monolith-hero__button monolith-hero__button--primary"
                >
                  Explore my work <span>↗</span>
                </Magnetic>

                <Magnetic
                  href="#contact"
                  className="monolith-hero__button monolith-hero__button--secondary"
                >
                  Get in touch
                </Magnetic>
              </div>
            </div>
          </div>
        </div>

        <footer className="monolith-hero__bottom">
          <span>
            BASED IN INDIA <i style={{ fontStyle: 'normal', color: 'var(--hero-orange)', padding: '0 5px' }}>·</i> FRONTEND / UI·UX
          </span>

          <a href="#about">
            SCROLL TO EXPLORE <span>↓</span>
          </a>

          <span>01 — THE BEGINNING</span>
        </footer>
      </div>

      <span className="monolith-hero__index" aria-hidden="true" data-extra="2">
        01 / 07
      </span>
    </section>
  );
}