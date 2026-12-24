import Link from 'next/link';
import Intro from '../components/Intro';

export default function Home() {
  return (
    <>
      <Intro />
      <main className="welcome">
        <img src="/logo.png" width="800" height="800" alt="Netaji Yuvajanasangam Laveru logo" />
        <h1>Welcome to Laveru NYS</h1>
        <p>Our village cricket tournament and live player auction.</p>
        <nav className="row" aria-label="Choose how to enter">
          <Link className="btn main" href="/live">Watch live auction</Link>
          <Link className="btn" href="/captain">Captain login</Link>
          <Link className="btn" href="/admin">Admin login</Link>
        </nav>
      </main>
    </>
  );
}
