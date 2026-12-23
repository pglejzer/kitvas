import type { ReactNode } from 'react';
import { PaintProvider } from 'shapes-ui';
import 'shapes-ui/styles.css';
import '../index.css';
import { palette } from '../theme';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PaintProvider mode="dark" palette={palette}>
          {children}
        </PaintProvider>
      </body>
    </html>
  );
}
