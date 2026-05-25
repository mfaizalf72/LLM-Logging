import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#ffffff',
            color: '#0f172a',
            border: '1px solid #dbe3ef',
            borderRadius: '14px',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.10)',
            fontSize: '13px',
            fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
          },
          success: { iconTheme: { primary: '#16a34a', secondary: '#ffffff' } },
          error: { iconTheme: { primary: '#dc2626', secondary: '#ffffff' } },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
);
