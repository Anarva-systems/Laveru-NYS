'use client';
import useAuction from '../../components/useAuction';
import { Header, Stage, Teams } from '../../components/Auction';

export default function Live() {
  const { data, message } = useAuction();
  const names = (status) => data.players.filter((p) => p.status === status).map((p) => p.name).join(', ');
  return (
    <>
      <Header />
      <main>
        {message && <p className="msg" role="alert">{message}</p>}
        {!data ? <p>Loading…</p> : (
          <>
            <Stage data={data} />
            <Teams data={data} />
            <p style={{ marginTop: 28 }}><b>Waiting:</b> {names('waiting') || 'none'}</p>
            <p><b>Unsold:</b> {names('unsold') || 'none'}</p>
          </>
        )}
      </main>
    </>
  );
}
