import { useEffect, lazy, Suspense } from 'react';
import { useRoute } from './hooks/useRoute';
import { Nav } from './components/Nav';
import { MeridianSpine } from './components/MeridianSpine';
import { SlideRail } from './components/SlideRail';
import { Cursor } from './components/Cursor';
import { Hero } from './sections/Hero';
import { Manifesto } from './sections/Manifesto';
import { Skills } from './sections/Skills';
import { Projects } from './sections/Projects';
import { About } from './sections/About';
import { Journey } from './sections/Journey';
import { Contact } from './sections/Contact';
import { useDeviceCapability } from './hooks/useDeviceCapability';
import { useTouchSwipe } from './hooks/useTouchSwipe';
import { CommandPalette } from './components/CommandPalette';
import { CyberTerminal } from './components/CyberTerminal';
import { Toast } from './components/Toast';
import { applyTheme, getSavedTheme } from './utils/theme';
import { GalaxyScene } from './components/GalaxyScene';
import { useSectionFit } from './hooks/useSectionFit';

const ProjectsPage = lazy(() =>
  import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);

function App() {
  const { prefersReducedMotion } = useDeviceCapability();
  const { isProjectsArchive, navigate } = useRoute();
  useTouchSwipe(!isProjectsArchive);
  useSectionFit(!isProjectsArchive);

  // Initialize saved theme on mount
  useEffect(() => {
    applyTheme(getSavedTheme(), { notify: false });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', prefersReducedMotion);
  }, [prefersReducedMotion]);

  // Toggle smooth scrolling & remove scroll snap on /projects archive
  useEffect(() => {
    document.documentElement.classList.toggle('no-snap', isProjectsArchive);
    document.body.classList.toggle('no-snap', isProjectsArchive);
    return () => {
      document.documentElement.classList.remove('no-snap');
      document.body.classList.remove('no-snap');
    };
  }, [isProjectsArchive]);

  // Tell CSS which section is on screen so the ambient glow can drift
  // (sets <html data-section="s0"> ... "s6").
  useEffect(() => {
    if (isProjectsArchive) {
      document.documentElement.dataset.section = 's3';
      return;
    }

    const sections = Array.from(document.querySelectorAll('main > section'));

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const i = sections.indexOf(e.target);
            if (i >= 0) document.documentElement.dataset.section = 's' + i;
          }
        });
      },
      { rootMargin: '-50% 0px -50% 0px', threshold: 0 }
    );

    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [isProjectsArchive]);

  return (
    <>
      <div className="ambient-glow" aria-hidden="true" />
      {/* One persistent galaxy behind About -> Journey -> Contact (home route only) */}
      {!isProjectsArchive && <GalaxyScene />}
      <div className="ambient-grain" aria-hidden="true" />
      <Cursor />
      <a
        href="#hero"
        className="fixed left-4 top-4 z-60 -translate-y-24 focus:translate-y-0 transition-transform bg-accent text-ink font-medium px-4 py-2 rounded-full"
      >
        Skip to content
      </a>

      {/* Global Navigation Header is always available */}
      <Nav />

      {isProjectsArchive ? (
        <Suspense fallback={<div className="min-h-screen bg-ink flex items-center justify-center font-mono text-xs text-accent">LOADING DIRECTORY...</div>}>
          <ProjectsPage onNavigateHome={() => navigate('/', { scrollId: 'projects' })} />
        </Suspense>
      ) : (
        <>
          <MeridianSpine />
          <SlideRail />
          <main>
            <Hero />
            <Manifesto />
            <Skills />
            <Projects onNavigateProjects={() => navigate('/projects')} />
            <About />
            <Journey />
            <Contact />
          </main>
        </>
      )}

      <CommandPalette />
      <CyberTerminal />
      <Toast />
    </>
  );
}

export default App;