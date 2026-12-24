import Link from 'next/link';
import Intro from '../components/Intro';
import { INSTAGRAM_URL, buildStructuredData } from '../lib/seo';

export default function Home() {
  const jsonLd = buildStructuredData();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <Intro />
      <main className="welcome">
        <img src="/logo.png" width="800" height="800" alt="Netaji Yuvajanasangam Laveru (Laveru NYS) logo" />
        <h1>Welcome to Laveru NYS</h1>
        <p>Netaji Yuvajanasangam Laveru — our village cricket tournament and live player auction.</p>
        <nav className="row" aria-label="Choose how to enter">
          <Link className="btn main" href="/live">Watch live auction</Link>
          <Link className="btn" href="/captain">Captain login</Link>
          <Link className="btn" href="/admin">Admin login</Link>
        </nav>
        <footer className="about-village">
          <p>
            Hosted by <strong>Netaji Yuvajanasangam Laveru (LAVERU_NYS)</strong> in{' '}
            <strong>Laveru</strong> village &amp; mandal headquarters, Srikakulam district, Andhra Pradesh
            (532407) — celebrating our Pedda Gedda river-basin community, cooperative handloom heritage, and
            youth cricket.
          </p>
          {INSTAGRAM_URL && (
            <p className="about-links">
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer me">
                Follow @Laveru NYS on Instagram
              </a>
            </p>
          )}
        </footer>
      </main>
    </>
  );
}
