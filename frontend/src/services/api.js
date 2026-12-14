const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawApiUrl;

export function apiUrl(path = '') {
  if (!path) return API_BASE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getTemplateImageUrl(templateId, cacheKey = '') {
  const base = apiUrl(`/api/templates/${templateId}/image`);
  return cacheKey ? `${base}?t=${encodeURIComponent(cacheKey)}` : base;
}

async function requestJson(url, options = {}) {
  const res = await fetch(apiUrl(url), options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => requestJson('/api/health'),

  getFonts: () => requestJson('/api/fonts'),

  uploadCustomFont: (file, label, category) => {
    const fd = new FormData();
    fd.append('font', file);
    if (label) fd.append('label', label);
    if (category) fd.append('category', category);
    return requestJson('/api/fonts/upload', { method: 'POST', body: fd });
  },

  listTemplates: () => requestJson('/api/templates'),

  uploadTemplate: (file, title) => {
    const fd = new FormData();
    fd.append('certificate', file);
    if (title) fd.append('title', title);
    return requestJson('/api/templates/upload', { method: 'POST', body: fd });
  },

  reanalyzeTemplate: (id) =>
    requestJson(`/api/templates/${id}/reanalyze`, { method: 'POST' }),

  updateTemplate: (id, payload) =>
    requestJson(`/api/templates/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  downloadRenderedPreview: async (id, payload) => {
    const res = await fetch(apiUrl(`/api/templates/${id}/render-preview`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to render demo preview');
    }
    const blob = await res.blob();
    const computedFontSize = res.headers.get('X-Computed-Font-Size');
    return { blob, computedFontSize };
  },

  parseSheetFile: (file) => {
    const fd = new FormData();
    fd.append('sheet', file);
    return requestJson('/api/sheets/parse-file', { method: 'POST', body: fd });
  },

  parseGoogleSheetUrl: (url) =>
    requestJson('/api/sheets/parse-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    }),

  validateSheetMapping: (rows, nameColumn, emailColumn) =>
    requestJson('/api/sheets/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows, nameColumn, emailColumn }),
    }),

  listCampaigns: () => requestJson('/api/campaigns'),

  getCampaign: (id) => requestJson(`/api/campaigns/${id}`),

  sendTestEmail: (payload) =>
    requestJson('/api/campaigns/test-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  createCampaign: (payload) =>
    requestJson('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  retryFailedCampaign: (id) =>
    requestJson(`/api/campaigns/${id}/retry-failed`, { method: 'POST' }),

  sendCampaignReport: (id, reportEmail) =>
    requestJson(`/api/campaigns/${id}/send-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportEmail }),
    }),
};
