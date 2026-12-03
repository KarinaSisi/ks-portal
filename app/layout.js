import './globals.css';

export const metadata = {
  title: 'KS design — портал',
  description: 'Особистий робочий портал',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'KS portal', statusBarStyle: 'black-translucent' }
};

export const viewport = { themeColor: '#0C0C0F' };

// Poppins and Work Sans have no Cyrillic, so Manrope and Inter fill in the Ukrainian letters.
// Cormorant Garamond italic stands in for Nyght Serif until its file is added.
const FONTS =
  'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500&family=Work+Sans:wght@400;500&family=Manrope:wght@400;500&family=Inter:wght@400;500&family=Cormorant+Garamond:ital,wght@1,500&display=swap';

export default function RootLayout({ children }) {
  return (
    <html lang="uk">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body>{children}</body>
    </html>
  );
}
