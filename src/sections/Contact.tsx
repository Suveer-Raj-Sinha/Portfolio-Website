import { useState, useEffect } from 'react';
import { Reveal } from '../components/Reveal';
import { SplitText } from '../components/SplitText';
import { Footer } from '../components/Footer';
import { profile } from '../data/profile';
import { playHoverSound, playSelectSound, playSuccessSound } from '../utils/audio';
import { showToast } from '../hooks/useToast';
import { ContactBackdrop } from '../components/ContactBackdrop';

type DispatchIntent = 'hiring' | 'project' | 'collab';
type SendState = 'idle' | 'sending' | 'sent' | 'error';

// Free key from https://web3forms.com (enter your email, they mail you the key).
// Put it in .env as VITE_WEB3FORMS_KEY=xxxxxxxx. Without it the form falls back to mailto.
const WEB3FORMS_KEY = import.meta.env.VITE_WEB3FORMS_KEY as string | undefined;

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
  const [sendState, setSendState] = useState<SendState>('idle');
  const [botField, setBotField] = useState('');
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

  const openMailClient = (preset: (typeof DISPATCH_PRESETS)[DispatchIntent], body: string) => {
    const mailtoUrl = `mailto:${profile.email}?subject=${encodeURIComponent(
      preset.subject,
    )}&body=${encodeURIComponent(body)}`;
    showToast('DISPATCH READY // OPENING MAIL CLIENT', 'accent');
    window.location.href = mailtoUrl;
  };

  const handleTransmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (botField || sendState === 'sending') return; // honeypot / double submit
    const preset = DISPATCH_PRESETS[intent];
    const text = message.trim() || preset.placeholder;
    const bodyLines = [
      senderName.trim() ? `From: ${senderName.trim()}` : '',
      `Intent: ${preset.label}`,
      '',
      text,
    ]
      .filter(Boolean)
      .join('\n');

    if (!WEB3FORMS_KEY) {
      playSuccessSound();
      openMailClient(preset, bodyLines);
      return;
    }

    setSendState('sending');
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: WEB3FORMS_KEY,
          subject: preset.subject,
          from_name: senderName.trim() || 'Portfolio visitor',
          intent: preset.label,
          message: text,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'failed');
      playSuccessSound();
      showToast('TRANSMISSION SENT // I WILL REPLY SOON', 'success');
      setSendState('sent');
      setMessage('');
      setSenderName('');
      window.setTimeout(() => setSendState('idle'), 4000);
    } catch {
      setSendState('error');
      showToast('SEND FAILED // OPENING MAIL CLIENT', 'accent');
      openMailClient(preset, bodyLines);
      window.setTimeout(() => setSendState('idle'), 4000);
    }
  };

  const activePreset = DISPATCH_PRESETS[intent];

  return (
    <section
      id="contact"
      className="contact-section relative w-full min-h-screen min-h-svh flex flex-col justify-between px-5 sm:px-10 lg:pl-36 lg:pr-20 pt-20 pb-4 md:pt-24 lg:pb-6 overflow-x-clip"
    >
      <ContactBackdrop activeIntent={intent} />
      {/* <div aria-hidden="true" className="contact-seam-top" /> */}

      {/* Concentric orbital beacon arcs behind the Dispatch Console */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="contact-orbital-backdrop"
      >
        <defs>
          <radialGradient id="contactBeaconFade" cx="74%" cy="52%" r="48%">
            <stop offset="0%" stopColor="rgba(255, 122, 28, 0.28)" />
            <stop offset="55%" stopColor="rgba(255, 122, 28, 0.08)" />
            <stop offset="100%" stopColor="rgba(255, 122, 28, 0)" />
          </radialGradient>
        </defs>

        {/* Orbital rings centered behind the right-side console */}
        <circle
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
        <line
          x1="144"
          y1="760"
          x2="1360"
          y2="120"
          stroke="rgba(255, 122, 28, 0.06)"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
      </svg>

      {/* <div aria-hidden="true" className="contact-seam-top" /> */}

      {/* Main Split Stage */}
      <div className="relative z-10 my-auto max-w-[1340px] mx-auto w-full py-2 lg:py-6 min-w-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-12 items-center">
          {/* ===============================================================
              LEFT COLUMN (6 cols): Monumental Display Headline + Email Dock
             =============================================================== */}
          <div className="lg:col-span-6 min-w-0">
            <Reveal>
              <div className="flex items-center gap-3 mb-2">
                <span className="mono-label text-[10px] sm:text-[11px] tracking-[0.3em] uppercase text-text-muted">
                  <span className="text-accent">07</span> — INITIATE TRANSMISSION
                </span>
                <span className="contact-accent-line" />
              </div>

              <h2 className="contact-display uppercase leading-[0.88] tracking-tight text-[clamp(2.2rem,min(11vw,6.4svh),3.6rem)] sm:text-[clamp(2.8rem,min(9vw,7svh),4.5rem)] lg:text-[clamp(2.8rem,5.6vw,5.25rem)] mb-3 lg:mb-5">
                <SplitText as="span" trigger="scroll" stagger={0.025} duration={0.65}>
                  {"LET'S BUILD"}
                </SplitText>
                <br />
                <span className="text-accent">SOMETHING REAL.</span>
              </h2>

              <p data-extra="1" className="text-text-muted text-sm sm:text-base max-w-lg mb-4 lg:mb-7 leading-relaxed">
                Open to high-impact software engineering roles, real-time systems, and interactive
                3D web builds. Copy my direct address or configure a quick dispatch on the right.
              </p>

              {/* Unified Obsidian Email Command Dock */}
              <div className="flex sm:inline-flex flex-nowrap items-stretch rounded-xl border border-white/14 bg-[#0b0806] shadow-[0_14px_34px_rgba(0,0,0,0.8)] overflow-hidden max-w-full mb-3 lg:mb-6">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  onMouseEnter={playHoverSound}
                  className="px-3 sm:px-4 py-3 flex items-center gap-2 sm:gap-3 text-left flex-1 hover:bg-white/[0.03] transition-colors cursor-pointer group min-w-0"
                  aria-label="Copy email address to clipboard"
                >
                  <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                  <span className="font-mono text-[11px] min-[400px]:text-xs sm:text-sm text-[#ebe4d8] group-hover:text-accent transition-colors truncate">
                    {profile.email}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  onMouseEnter={playHoverSound}
                  className="px-3 py-3 min-h-11 border-l border-white/10 mono-label text-[10px] font-semibold tracking-wider uppercase text-text-muted hover:text-accent hover:bg-white/[0.04] transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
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
                  className="px-3 sm:px-4 py-3 border-l border-accent/40 bg-accent text-[#050302] mono-label text-[11px] font-bold tracking-wider uppercase hover:bg-[#ff9242] transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <span>DIRECT MAIL</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>

              {/* Profiles & Quick Telemetry Bar */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-3 lg:pt-5 border-t border-white/10">
                <span className="mono-label text-[10px] tracking-[0.24em] text-text-muted/65 uppercase">
                  NETWORK //
                </span>
                <a
                  href={profile.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={playHoverSound}
                  className="mono-label text-xs text-[#ebe4d8]/85 hover:text-accent transition-colors flex items-center gap-1"
                >
                  <span>LinkedIn</span>
                  <span className="text-accent text-[10px]">↗</span>
                </a>
                <a
                  href={profile.github}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={playHoverSound}
                  className="mono-label text-xs text-[#ebe4d8]/85 hover:text-accent transition-colors flex items-center gap-1"
                >
                  <span>GitHub</span>
                  <span className="text-accent text-[10px]">↗</span>
                </a>
                <a
                  href={profile.resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={playHoverSound}
                  className="mono-label text-xs text-[#ebe4d8]/85 hover:text-accent transition-colors flex items-center gap-1"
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
          <div className="lg:col-span-6 min-w-0">
            <Reveal delay={0.12}>
              <form
                onSubmit={handleTransmit}
                className="contact-console rounded-2xl p-4 sm:p-6 flex flex-col gap-3 sm:gap-4 w-full min-w-0"
              >
                {/* Console Top Bar: Live Status + Ticking IST Clock */}
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 sm:pb-3">
                  <span className="mono-label text-[10px] text-accent font-semibold tracking-[0.18em] sm:tracking-[0.22em] flex items-center gap-2 min-w-0 truncate">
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
                <div data-extra="2" className="grid grid-cols-3 gap-1.5 sm:gap-2 text-[10px] font-mono bg-[#070504] border border-white/[0.07] rounded-lg p-2.5">
                  <div>
                    <span className="text-text-dim block text-[9px]">SLA</span>
                    <span className="text-[#ebe4d8] font-medium">&lt; 24 HRS</span>
                  </div>
                  <div className="border-x border-white/[0.07] px-1.5 sm:px-2 min-w-0">
                    <span className="text-text-dim block text-[9px]">MODE</span>
                    <span className="text-accent font-medium block truncate">REMOTE / HYBRID</span>
                  </div>
                  <div className="pl-1 min-w-0">
                    <span className="text-text-dim block text-[9px]">STACK</span>
                    <span className="text-[#ebe4d8] font-medium truncate block">
                      3D • FULL-STACK
                    </span>
                  </div>
                </div>

                {/* Intent Selector Tabs */}
                <div>
                  <label className="mono-label text-[9px] uppercase tracking-[0.22em] text-text-muted/75 block mb-2">
                    01 // SELECT TRANSMISSION INTENT
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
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
                          className={`px-2 py-2.5 sm:px-2.5 sm:py-2 min-w-0 rounded-lg font-mono text-[11px] border transition-colors flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-accent border-[#fff1d6] text-[#050302] font-bold shadow-[0_0_16px_rgba(255,122,28,0.32)]'
                              : 'bg-[#090605] border-white/10 text-text-muted hover:border-accent/50 hover:text-[#ebe4d8]'
                          }`}
                        >
                          <span>{item.label}</span>
                          <span
                            className={`text-[9px] ${
                              active ? 'text-[#050302]/75' : 'text-text-dim'
                            }`}
                          >
                            {item.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Honeypot: hidden from people, bots fill it */}
                <input
                  type="text"
                  name="company"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={botField}
                  onChange={(e) => setBotField(e.target.value)}
                  className="absolute -left-[9999px] h-0 w-0 opacity-0"
                />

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
                    className="w-full rounded-lg bg-[#080604] border border-white/12 focus:border-accent px-3 py-2 text-base sm:text-xs font-mono text-[#ebe4d8] placeholder:text-text-dim/55 focus:outline-none transition-colors"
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
                    className="w-full rounded-lg bg-[#080604] border border-white/12 focus:border-accent px-3 py-2 text-base sm:text-xs font-mono text-[#ebe4d8] placeholder:text-text-dim/55 focus:outline-none transition-colors resize-none leading-relaxed h-[4.25rem] sm:h-auto"
                  />
                </div>

                {/* Transmit Action Bar */}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3 min-w-0">
                  <span data-extra="2" className="mono-label text-[9px] text-text-muted/65 truncate min-w-0">
                    SUBJECT: {activePreset.subject}
                  </span>

                  <button
                    type="submit"
                    disabled={sendState === 'sending'}
                    onMouseEnter={playHoverSound}
                    className="min-w-[7.5rem] justify-center disabled:opacity-70 px-5 py-2.5 sm:px-4 sm:py-2 max-sm:ml-auto rounded-lg bg-accent hover:bg-[#ff9242] text-[#050302] mono-label text-[11px] font-bold tracking-wider uppercase transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer shadow-[0_8px_22px_rgba(255,122,28,0.28)]"
                  >
                    <span>
                      {sendState === 'sending'
                        ? 'SENDING…'
                        : sendState === 'sent'
                          ? 'SENT ✓'
                          : sendState === 'error'
                            ? 'RETRY'
                            : 'TRANSMIT'}
                    </span>
                    {sendState === 'idle' && <span aria-hidden="true">↗</span>}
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