'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createLongPressDetector } from '../lib/longPress';
import styles from './FounderEasterEgg.module.css';

const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, [role="button"], [role="link"], [contenteditable="true"], .intro';

const ICON_PROPS = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

const CommandIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
  </svg>
);

const SOCIAL_LINKS = [
  {
    name: 'GitHub',
    href: 'https://github.com/AshapuMohan',
    label: 'View open source projects',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
        <path d="M9 18c-4.51 2-5-2-7-2" />
      </svg>
    ),
  },
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/in/mohan-ashapu-724aba258/',
    label: 'Connect on LinkedIn',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect width="4" height="12" x="2" y="9" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
  {
    name: 'Twitter',
    href: 'https://x.com/MohanAshapu',
    label: 'Follow for updates',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
      </svg>
    ),
  },
  {
    name: 'Website',
    href: 'https://mohanashapu.onrender.com/',
    label: 'Visit official site',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
        <path d="M2 12h20" />
      </svg>
    ),
  },
];

// Long-press (700ms) on non-interactive space opens the developer card.
export default function FounderEasterEgg() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (isOpen) return;

    const detector = createLongPressDetector(() => setIsOpen(true));
    const isIgnored = (target) => target instanceof Element && Boolean(target.closest(INTERACTIVE_SELECTOR));

    const handleDown = (e) => detector.onPointerDown({
      pointerId: e.pointerId,
      isPrimary: e.isPrimary,
      pointerType: e.pointerType,
      button: e.button,
      x: e.clientX,
      y: e.clientY,
      ignored: isIgnored(e.target),
    });
    const handleMove = (e) => detector.onPointerMove({ pointerId: e.pointerId, x: e.clientX, y: e.clientY });
    const handleUp = (e) => detector.onPointerUp({ pointerId: e.pointerId });
    const handleCancel = () => detector.onPointerCancel();
    const handleReset = () => detector.reset();

    window.addEventListener('pointerdown', handleDown, { passive: true });
    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp, { passive: true });
    window.addEventListener('pointercancel', handleCancel, { passive: true });
    window.addEventListener('scroll', handleReset, { passive: true, capture: true });
    window.addEventListener('blur', handleReset);
    document.addEventListener('visibilitychange', handleReset);

    return () => {
      detector.reset();
      window.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      window.removeEventListener('scroll', handleReset, { capture: true });
      window.removeEventListener('blur', handleReset);
      document.removeEventListener('visibilitychange', handleReset);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e) => { if (e.key === 'Escape') setIsOpen(false); };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="fm-title">
      <div className={styles.backdrop} onClick={() => setIsOpen(false)} />
      <div className={styles.wrap} onClick={(e) => e.stopPropagation()}>
        <div className={styles.card}>
          <div className={styles.gridBg} aria-hidden="true" />
          <div className={styles.glow} aria-hidden="true" />

          <div className={styles.inner}>
            <div className={styles.topbar}>
              <div className={styles.statusCol}>
                <span className={styles.metaLabel}>Status</span>
                <span className={styles.verified}>
                  <span className={styles.dot} aria-hidden="true" /> Verified
                </span>
              </div>
              <span className={styles.cmd}><CommandIcon /></span>
            </div>

            <div className={styles.identity}>
              <div className={styles.avatarWrap}>
                <div className={styles.avatar}>
                  <img src="/Mohan.png" alt="Developer" width="100" height="100" />
                </div>
                <span className={styles.badge}>Developer</span>
              </div>
              <div>
                <h2 id="fm-title" className={styles.name}>Mohan</h2>
                <p className={styles.role}>Developer / Architect</p>
              </div>
            </div>

            <p className={styles.bio}>
              Building high-velocity infrastructure for the next generation of web experiences.
            </p>

            <div className={styles.socials}>
              {SOCIAL_LINKS.map(({ name, href, label, icon }) => (
                <a key={name} className={styles.social} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                  {icon}
                </a>
              ))}
            </div>

            <Link href="/admin" className={styles.adminLink} onClick={() => setIsOpen(false)}>
              <span>Admin access</span>
              <span aria-hidden="true">→</span>
            </Link>

            <div className={styles.footer}>
              <a className={styles.id} href="tel:7989909756">Ph no: 7989-9097-56</a>
              <button type="button" className={styles.close} onClick={() => setIsOpen(false)}>[ ESC ]</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
