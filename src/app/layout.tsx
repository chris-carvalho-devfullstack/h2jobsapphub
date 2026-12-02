import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import './globals.css';
import { DisplayPreferencesProvider } from '@/components/providers/DisplayPreferencesProvider';

export const metadata: Metadata = {
  title: 'H2 Jobs Hub | Seasonal Workforce Intelligence',
  description:
    'Plataforma de oportunidades sazonais H-2A e H-2B nos Estados Unidos, com dados do Department of Labor, preparação de currículos e gestão de candidaturas.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Radio+Canada+Big:wght@400;500;600;700&family=Red+Hat+Mono:wght@400;500;600;700&family=Red+Hat+Text:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        <DisplayPreferencesProvider>
          {children}
          <Toaster richColors position="top-right" theme="light" />
        </DisplayPreferencesProvider>
      </body>
    </html>
  );
}
