import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App.tsx';
import { ErrorBoundary } from './app/components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.querySelector('#root')!).render(
  <StrictMode>
    <ErrorBoundary kind="root">
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
