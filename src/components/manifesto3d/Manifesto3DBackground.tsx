import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useDeviceCapability } from '../../hooks/useDeviceCapability';

const ManifestoScene = lazy(() => import('./ManifestoScene'));

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function detectEnvironment() {
  if (typeof window === 'undefined') {
    return { isMobile: false, lowPower: false, webgl: false };
  }

  const isMobile =
    window.matchMedia('(max-width: 768px)').matches ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const lowPower = cores <= 4 || mem <= 4;

  let webgl = false;
  try {
    const canvas = document.createElement('canvas');
    webgl = Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    webgl = false;
  }

  return { isMobile, lowPower, webgl };
}

export default function Manifesto3DBackground({ accentColor = '#ff7a1c' }: { accentColor?: string }) {
  const { prefersReducedMotion } = useDeviceCapability();
  const { isMobile, lowPower, webgl } = useMemo(() => detectEnvironment(), []);

  const wrapRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setTrigger(el.parentElement);

    const io = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: '300px 0px', threshold: 0 },
    );
    io.observe(el);

    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <div ref={wrapRef} aria-hidden="true" className="manifesto-bg-wrap">
      <div className="manifesto-bg-fallback" />

      {webgl && (
        <SceneBoundary>
          <Suspense fallback={null}>
            <div className="manifesto-bg-canvas" style={{ opacity: ready ? 1 : 0 }}>
              <ManifestoScene
                active={visible && tabVisible}
                isMobile={isMobile}
                lowPower={lowPower}
                reducedMotion={prefersReducedMotion}
                scrollTrigger={trigger}
                accentColor={accentColor}
                onReady={() => setReady(true)}
              />
            </div>
          </Suspense>
        </SceneBoundary>
      )}

      <div className="manifesto-bg-vignette" />
      <div className="manifesto-bg-seam-top" />
      <div className="manifesto-bg-seam-bottom" />
    </div>
  );
}

