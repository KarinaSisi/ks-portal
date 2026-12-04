import './globals.css';
import { AppFrame } from '@/components/Shell';

export const metadata = {
  title: 'KS design — портал',
  description: 'Особистий робочий портал',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'KS portal', statusBarStyle: 'black-translucent' }
};

export const viewport = { themeColor: '#0C0C0F' };

// Poppins and Work Sans have no Cyrillic. Figma draws missing letters in Noto Sans, so the portal does the same.
// Nyght Serif is self-hosted from /public/fonts.
const FONTS =
  'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500&family=Work+Sans:wght@400;500&family=Noto+Sans:wght@400;500&display=swap';

export default function RootLayout({ children }) {
  return (
    <html lang="uk">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body><AppFrame>{children}</AppFrame></body>
    </html>
  );
}
