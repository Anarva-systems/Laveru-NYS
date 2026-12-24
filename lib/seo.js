// Central SEO configuration shared by metadata, JSON-LD, sitemap, robots, and manifest.
function resolveSiteUrl() {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`) ||
    'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

const rawInstagram = (process.env.NEXT_PUBLIC_INSTAGRAM_URL || '').trim();
export const INSTAGRAM_URL = /^https?:\/\/(www\.)?instagram\.com\//i.test(rawInstagram) ? rawInstagram : '';

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = 'Laveru NYS';
export const ORG_NAME = 'Netaji Yuvajanasangam Laveru';
export const DEFAULT_TITLE = 'Laveru NYS — Netaji Yuvajanasangam Laveru Cricket Tournament & Live Auction';
export const DEFAULT_DESCRIPTION =
  'Official page of Laveru NYS (Netaji Yuvajanasangam Laveru) in Laveru village, Srikakulam district, Andhra Pradesh (532407). Watch the live player auction, follow village cricket teams, and explore Laveru’s handloom heritage.';

export const KEYWORDS = [
  'Laveru NYS',
  'Laveru_NYS',
  'NYS Laveru',
  'Netaji Yuvajanasangam Laveru',
  'Netaji Yuvajana Sangam Laveru',
  'Laveru',
  'Laveru village',
  'Laveru mandal',
  'Laveru Srikakulam',
  'Laveru 532407',
  'Laveru cricket tournament',
  'Laveru live auction',
  'Laveru cricket auction',
  'Srikakulam village cricket',
  'Laveru handloom',
  'Laveru Andhra Pradesh',
];

const ADDRESS = {
  '@type': 'PostalAddress',
  addressLocality: 'Laveru',
  addressRegion: 'Andhra Pradesh',
  postalCode: '532407',
  addressCountry: 'IN',
};

export function buildStructuredData() {
  const sameAs = INSTAGRAM_URL ? [INSTAGRAM_URL] : [];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SportsOrganization',
        '@id': `${SITE_URL}/#organization`,
        name: ORG_NAME,
        alternateName: ['Laveru NYS', 'LAVERU_NYS', 'NYS Laveru', 'Netaji Yuvajana Sangam Laveru'],
        url: SITE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/logo.png`,
          width: 800,
          height: 800,
        },
        image: `${SITE_URL}/og-image.png`,
        sport: 'Cricket',
        description: DEFAULT_DESCRIPTION,
        address: ADDRESS,
        areaServed: {
          '@type': 'AdministrativeArea',
          name: 'Laveru Mandal, Srikakulam district, Andhra Pradesh',
        },
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: SITE_NAME,
        alternateName: [ORG_NAME, 'LAVERU_NYS', 'NYS Laveru'],
        url: SITE_URL,
        inLanguage: 'en-IN',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'Place',
        '@id': `${SITE_URL}/#laveru`,
        name: 'Laveru',
        description:
          'Laveru is a village and mandal headquarters in Srikakulam district, Andhra Pradesh, located in the Pedda Gedda river basin, known for its cooperative handloom weaving tradition and community cricket.',
        address: ADDRESS,
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 18.2312,
          longitude: 83.6762,
        },
      },
    ],
  };
}
