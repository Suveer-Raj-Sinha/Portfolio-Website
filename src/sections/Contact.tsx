import { useState, useEffect } from 'react';
import { Reveal } from '../components/Reveal';
import { SplitText } from '../components/SplitText';
import { Footer } from '../components/Footer';
import { profile } from '../data/profile';
import { playHoverSound, playSelectSound, playSuccessSound } from '../utils/audio';
import { showToast } from '../hooks/useToast';
import { ContactBackdrop } from '../components/ContactBackdrop';

type DispatchIntent = 'hiring' | 'project' | 'collab';

const DISPATCH_PRESETS: Record<
  DispatchIntent,
  { code: string; label: string; subject: string; placeholder: string }
> = {
  hiring: {
    code: '01',
    label: 'HIRING',
    subject: 'Engineering Role Opportunity — Suveer Raj Sinha',
    placeholder: 'Hi Suveer, we are hiring for a Full-Stack / Frontend Engineer role and would love to chat...',
  },
  project: {
    code: '02',
    label: 'PROJECT',
    subject: '3D Web / Real-Time System Build Inquiry',
    placeholder: 'Hi Suveer, we have an interactive 3D or full-stack web application in mind...',
  },
  collab: {
    code: '03',
    label: 'COLLAB',
    subject: 'Technical Collaboration / Open Source',
    placeholder: 'Hey Suveer, saw your portfolio and wanted to connect on a build or idea...',
  },
};

function getIstTimeString() {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return 'UTC+5:30';
  }
}

export function Contact() {
  const [copied, setCopied] = useState(false);
  const [intent, setIntent] = useState<DispatchIntent>('hiring');
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [istTime, setIstTime] = useState(() => getIstTimeString());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setIstTime(getIstTimeString());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(profile.email);
    playSuccessSound();
    setCopied(true);
    showToast('EMAIL COPIED // READY TO COMPOSE', 'accent');
    setTimeout(() => setCopied(false), 3000);
  };

  const handleTransmit = (e: React.FormEvent) => {
    e.preventDefault();
    playSuccessSound();
    const preset = DISPATCH_PRESETS[intent];
    const bodyLines = [
      senderName.trim() ? `From: ${senderName.trim()}` : '',
      `Intent: ${preset.label}`,
      '',
      message.trim() || preset.placeholder,
    ]
      .filter(Boolean)
      .join('\n');

    const mailtoUrl = `mailto:${profile.email}?subject=${encodeURIComponent(
      preset.subject,
    )}&body=${encodeURIComponent(bodyLines)}`;

    showToast('DISPATCH READY // OPENING MAIL CLIENT', 'accent');
    window.location.href = mailtoUrl;
  };

  const activePreset = DISPATCH_PRESETS[intent];

  return (
    <section
      id="contact"
      className="contact-section relative w-full min-h-screen min-h-svh flex flex-col justify-between px-6 sm:px-10 lg:pl-36 lg:pr-20 pt-24 pb-6 overflow-x-clip"
    >
      <ContactBackdrop activeIntent={intent} />
      {/* <div aria-hidden="true" className="contact-seam-top" /> */}

      {/* Concentric orbital beacon arcs behind the Dispatch Console */}
      {/* <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="contact-orbital-backdrop"
      >
        <defs>
          <radialGradient id="contactBeaconFade" cx="74%" cy="52%" r="48%">
            <stop offset="0%" stopColor="color-mix(in srgb, var(--color-accent) 28%, transparent)" />
            <stop offset="55%" stopColor="color-mix(in srgb, var(--color-accent) 8%, transparent)" />
            <stop offset="100%" stopColor="color-mix(in srgb, var(--color-accent) 0%, transparent)" />
          </radialGradient>
        </defs>

        {/* Orbital rings centered behind the right-side console */}
        {/* <circle
          cx="1065"
          cy="468"
          r="190"
          fill="none"
          stroke="url(#contactBeaconFade)"
          strokeWidth="1"
        />
        <circle
          cx="1065"
          cy="468"
          r="295"
          fill="none"
          stroke="url(#contactBeaconFade)"
          strokeWidth="1"
          strokeDasharray="3 8"
          className="contact-ring-spin"
        />
        <circle
          cx="1065"
          cy="468"
          r="410"
          fill="none"
          stroke="url(#contactBeaconFade)"
          strokeWidth="0.9"
          strokeDasharray="1 10"
        />

        {/* Diagonal telemetry signal vector connecting left headline to right console */}
        {/* <line
          x1="144"
          y1="760"
          x2="1360"
          y2="120"
          stroke="color-mix(in srgb, var(--color-accent) 6%, transparent)"
          strokeWidth="1"
          strokeDasharray="4 8" */}
      {/* </svg> */} 

      {/* <div aria-hidden="true" className="contact-seam-top" /> */}

      {/* Main Split Stage */}
      <div className="relative z-10 my-auto max-w-[1340px] mx-auto w-full py-6">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* ===============================================================
              LEFT COLUMN (6 cols): Monumental Display Headline + Email Dock
             =============================================================== */}
          <div className="lg:col-span-6">
            <Reveal>
              <div className="flex items-center gap-3 mb-2">
                <span className="mono-label text-[10px] sm:text-[11px] tracking-[0.3em] uppercase text-text-muted">
                  <span className="text-accent">07</span> — INITIATE TRANSMISSION
                </span>
                <span className="contact-accent-line" />
              </div>

              <h2 className="contact-display uppercase leading-[0.88] tracking-tight text-[clamp(2.8rem,5.6vw,5.25rem)] mb-5">
                <SplitText as="span" trigger="scroll" stagger={0.025} duration={0.65}>
                  {"LET'S BUILD"}
                </SplitText>
                <br />
                <span className="text-accent">SOMETHING REAL.</span>
              </h2>

              <p className="text-text-muted text-sm sm:text-base max-w-lg mb-7 leading-relaxed">
                Open to high-impact software engineering roles, real-time systems, and interactive
                3D web builds. Copy my direct address or configure a quick dispatch on the right.
              </p>

              {/* Unified Obsidian Email Command Dock */}
              <div className="inline-flex flex-wrap sm:flex-nowrap items-stretch rounded-xl border border-white/14 bg-panel shadow-[0_14px_34px_rgba(0,0,0,0.8)] overflow-hidden max-w-full mb-6">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  onMouseEnter={playHoverSound}
                  className="px-4 py-3 flex items-center gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer group min-w-0"
                  aria-label="Copy email address to clipboard"
                >
                  <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                  <span className="font-mono text-xs sm:text-sm text-text group-hover:text-accent transition-colors truncate">
                    {profile.email}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  onMouseEnter={playHoverSound}
                  className="px-3.5 py-3 border-l border-white/10 mono-label text-[10px] font-semibold tracking-wider uppercase text-text-muted hover:text-accent hover:bg-white/[0.04] transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <span className="text-emerald-400">✓</span>
                      <span className="text-emerald-400">COPIED</span>
                    </>
                  ) : (
                    <span>COPY</span>
                  )}
                </button>

                <a
                  href={`mailto:${profile.email}`}
                  onMouseEnter={playHoverSound}
                  className="px-4 py-3 border-l border-accent/40 bg-accent text-ink mono-label text-[11px] font-bold tracking-wider uppercase hover:bg-[#ff9242] transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <span>DIRECT MAIL</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>

              {/* Profiles & Quick Telemetry Bar */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-5 border-t border-white/10">
                <span className="mono-label text-[10px] tracking-[0.24em] text-text-muted/65 uppercase">
                  NETWORK //
                </span>
                <a
                  href={profile.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={playHoverSound}
                  className="mono-label text-xs text-text/85 hover:text-accent transition-colors flex items-center gap-1"
                >
                  <span>LinkedIn</span>
                  <span className="text-accent text-[10px]">↗</span>
                </a>
                <a
                  href={profile.github}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={playHoverSound}
                  className="mono-label text-xs text-text/85 hover:text-accent transition-colors flex items-center gap-1"
                >
                  <span>GitHub</span>
                  <span className="text-accent text-[10px]">↗</span>
                </a>
                <a
                  href={profile.resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={playHoverSound}
                  className="mono-label text-xs text-text/85 hover:text-accent transition-colors flex items-center gap-1"
                >
                  <span>Resume</span>
                  <span className="text-accent text-[10px]">↗</span>
                </a>
              </div>
            </Reveal>
          </div>

          {/* ===============================================================
              RIGHT COLUMN (6 cols): Interactive Dispatch & Telemetry Console
             =============================================================== */}
          <div className="lg:col-span-6">
            <Reveal delay={0.12}>
              <form
                onSubmit={handleTransmit}
                className="contact-console rounded-2xl p-5 sm:p-6 flex flex-col gap-4"
              >
                {/* Console Top Bar: Live Status + Ticking IST Clock */}
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="mono-label text-[10px] text-accent font-semibold tracking-[0.22em] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                    DISPATCH // CONSOLE
                  </span>

                  <div className="flex items-center gap-3 mono-label text-[10px]">
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      OPEN FOR ROLES
                    </span>
                    <span className="text-text-muted/75 border-l border-white/10 pl-3">
                      IST {istTime}
                    </span>
                  </div>
                </div>

                {/* Telemetry Metadata Strip */}
                <div className="grid grid-cols-3 gap-2 text-[10px] font-mono bg-[#070504] border border-white/[0.07] rounded-lg p-2.5">
                  <div>
                    <span className="text-text-dim block text-[9px]">SLA</span>
                    <span className="text-text font-medium">&lt; 24 HRS</span>
                  </div>
                  <div className="border-x border-white/[0.07] px-2">
                    <span className="text-text-dim block text-[9px]">MODE</span>
                    <span className="text-accent font-medium">REMOTE / HYBRID</span>
                  </div>
                  <div className="pl-1">
                    <span className="text-text-dim block text-[9px]">STACK</span>
                    <span className="text-text font-medium truncate block">
                      3D • FULL-STACK
                    </span>
                  </div>
                </div>

                {/* Intent Selector Tabs */}
                <div>
                  <label className="mono-label text-[9px] uppercase tracking-[0.22em] text-text-muted/75 block mb-2">
                    01 // SELECT TRANSMISSION INTENT
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(DISPATCH_PRESETS) as DispatchIntent[]).map((key) => {
                      const item = DISPATCH_PRESETS[key];
                      const active = intent === key;

                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            playSelectSound();
                            setIntent(key);
                          }}
                          onMouseEnter={playHoverSound}
                          className={`px-2.5 py-2 rounded-lg font-mono text-[11px] border transition-colors flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-accent border-[var(--color-hot)] text-ink font-bold shadow-[0_0_16px_color-mix(in_srgb,_var(--color-accent)_32%,_transparent)]'
                              : 'bg-[#090605] border-white/10 text-text-muted hover:border-accent/50 hover:text-text'
                          }`}
                        >
                          <span>{item.label}</span>
                          <span
                            className={`text-[9px] ${
                              active ? 'text-ink/75' : 'text-text-dim'
                            }`}
                          >
                            {item.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sender Name Input */}
                <div>
                  <label
                    htmlFor="dispatch-name"
                    className="mono-label text-[9px] uppercase tracking-[0.22em] text-text-muted/75 block mb-1.5"
                  >
                    02 // YOUR NAME OR TEAM
                  </label>
                  <input
                    id="dispatch-name"
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="e.g. Alex Rivera — Engineering Lead"
                    className="w-full rounded-lg bg-[#080604] border border-white/12 focus:border-accent px-3 py-2 text-xs font-mono text-text placeholder:text-text-dim/55 focus:outline-none transition-colors"
                  />
                </div>

                {/* Message Brief Input */}
                <div>
                  <label
                    htmlFor="dispatch-brief"
                    className="mono-label text-[9px] uppercase tracking-[0.22em] text-text-muted/75 block mb-1.5"
                  >
                    03 // TRANSMISSION BRIEF
                  </label>
                  <textarea
                    id="dispatch-brief"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={activePreset.placeholder}
                    className="w-full rounded-lg bg-[#080604] border border-white/12 focus:border-accent px-3 py-2 text-xs font-mono text-text placeholder:text-text-dim/55 focus:outline-none transition-colors resize-none leading-relaxed"
                  />
                </div>

                {/* Transmit Action Bar */}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
                  <span className="mono-label text-[9px] text-text-muted/65 truncate">
                    SUBJECT: {activePreset.subject}
                  </span>

                  <button
                    type="submit"
                    onMouseEnter={playHoverSound}
                    className="px-4 py-2 rounded-lg bg-accent hover:bg-[#ff9242] text-ink mono-label text-[11px] font-bold tracking-wider uppercase transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer shadow-[0_8px_22px_color-mix(in_srgb,_var(--color-accent)_28%,_transparent)]"
                  >
                    <span>TRANSMIT</span>
                    <span aria-hidden="true">↗</span>
                  </button>
                </div>
              </form>
            </Reveal>
          </div>
        </div>
      </div>

      {/* Bottom Architectural Footer */}
      <Footer />

      {/* Right-Edge Vertical Counter */}
      <div
        aria-hidden="true"
        className="contact-vertical-index mono-label hidden md:flex items-center gap-3 text-[11px] tracking-[0.3em] text-text-muted"
      >
        <span>
          <span className="text-accent">07</span> / 07
        </span>
      </div>
    </section>
  );
}