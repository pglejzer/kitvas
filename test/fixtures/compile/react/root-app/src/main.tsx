import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PaintProvider } from 'shapes-ui';
import 'shapes-ui/styles.css';
import './index.css';
import { App } from './App';
import { palette } from './theme';

const el = document.getElementById('root');
if (el === null) throw new Error('no root element');

createRoot(el).render(
  <StrictMode>
    <PaintProvider palette={palette} mode="dark">
      <App />
    </PaintProvider>
  </StrictMode>,
);
