// Cliente API tipado (reemplaza los shims firebase-*-compat de v1).

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* respuestas no-JSON */ }
  if (!res.ok) {
    throw new ApiError(data?.error || `Error ${res.status}`, res.status);
  }
  return data;
}

export const api = {
  // auth
  session: () => request('/api/auth/session'),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  requestMagicLink: (email) => request('/api/auth/magic-link/request', { method: 'POST', body: { email, redirect: '/' } }),

  // colecciones
  list: (collection, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/collections/${collection}${qs ? `?${qs}` : ''}`).then((d) => d.records);
  },
  get: (collection, id) => request(`/api/collections/${collection}/${id}`).then((d) => d.record),
  create: (collection, data) => request(`/api/collections/${collection}`, { method: 'POST', body: data }).then((d) => d.record),
  // PATCH con control de concurrencia opcional (expectedUpdatedAt → 409 si cambió)
  update: (collection, id, data, expectedUpdatedAt) => request(`/api/collections/${collection}/${id}`, {
    method: 'PATCH',
    body: data,
    headers: expectedUpdatedAt ? { 'x-expected-updated-at': expectedUpdatedAt } : {},
  }).then((d) => d.record),
  remove: (collection, id) => request(`/api/collections/${collection}/${id}`, { method: 'DELETE' }),
  batch: (operations) => request('/api/collections/_batch', { method: 'POST', body: { operations } }).then((d) => d.results),

  notifications: () => request('/api/notifications').then((d) => d.notifications),
};
