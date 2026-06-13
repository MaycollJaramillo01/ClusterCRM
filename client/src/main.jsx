import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { AuthProvider } from './lib/auth.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>,
);
