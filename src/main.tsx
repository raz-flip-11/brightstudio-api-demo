import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import { SalesPage } from './pages/SalesPage';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {window.location.pathname.startsWith('/sales') ? <SalesPage /> : <App />}
  </React.StrictMode>,
);
