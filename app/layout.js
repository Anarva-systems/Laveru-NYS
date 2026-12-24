import '@fontsource/eczar/500.css';
import '@fontsource/karla/400.css';
import './globals.css';
import FounderEasterEgg from '../components/FounderEasterEgg';

export const metadata = { title: 'Laveru NYS', description: 'Netaji Yuvajanasangam Laveru cricket tournament and live player auction' };
export const viewport = { themeColor: '#e4e2de' };

export default function RootLayout({ children }) {
  return (<html lang="en"><body>{children}<FounderEasterEgg /></body></html>);
}
