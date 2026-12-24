export const metadata = {
  title: 'Live Auction',
  description:
    'Watch the Laveru NYS (Netaji Yuvajanasangam Laveru) live cricket player auction in real time — current bids, team purses, squads, and unsold players.',
  alternates: { canonical: '/live' },
  openGraph: {
    title: 'Live Auction | Laveru NYS',
    description:
      'Follow every live bid and squad update from the Netaji Yuvajanasangam Laveru cricket player auction in Laveru, Srikakulam, AP.',
    url: '/live',
  },
};

export default function LiveLayout({ children }) {
  return children;
}
