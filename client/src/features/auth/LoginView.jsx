import React, { useState } from 'react';
import { api } from '../../lib/api.js';

export function LoginView() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState(null); // {type, message}
  const [busy, setBusy] = useState(false);

  async function sendMagicLink(e) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await api.requestMagicLink(email.trim());
      setStatus({ type: 'ok', message: res.message || 'Revisa tu correo.' });
      if (res.devLink) window.open(res.devLink, '_self'); // solo en desarrollo sin SMTP
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  function googleLogin() {
    const w = 480; const h = 640;
    const left = window.screenX + (window.outerWidth - w) / 2;
    const top = window.screenY + (window.outerHeight - h) / 2;
    window.open('/api/auth/google/start?redirect=/', 'cluster-google-auth', `width=${w},height=${h},left=${left},top=${top}`);
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="card w-full max-w-md p-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-lg">C</div>
          <h1 className="text-2xl font-bold">ClusterAG</h1>
        </div>
        <p className="text-sm text-slate-400 mb-8">Sistema operativo de la agencia. Inicia sesión con tu correo autorizado.</p>

        <form onSubmit={sendMagicLink} className="space-y-4">
          <div>
            <span className="label">Correo electrónico</span>
            <input
              type="email"
              required
              className="input"
              placeholder="tu@cluster.marketing"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Enviando…' : 'Enviarme enlace mágico'}
          </button>
        </form>

        <div className="flex items-center gap-3 my-6">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="text-xs text-slate-500">o</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <button type="button" onClick={googleLogin} className="btn-secondary w-full">
          Continuar con Google
        </button>

        {status && (
          <p className={`mt-4 text-sm ${status.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
            {status.message}
          </p>
        )}
      </div>
    </div>
  );
}
