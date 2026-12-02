import axios from 'axios';

export const TOKEN_KEY = 'exam_token';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && !url.includes('/auth/login')) onUnauthorized();
    return Promise.reject(err);
  }
);

/** Human-readable message from an API error. */
export function errMsg(err, fallback = 'Something went wrong. Please try again.') {
  const data = err?.response?.data;
  if (data?.details?.length) return data.details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join(' | ');
  if (data?.message) return data.message;
  if (err?.code === 'ECONNABORTED') return 'The request timed out.';
  if (err?.message === 'Network Error') return 'Cannot reach the server. Check your connection.';
  return fallback;
}

/** Field-level errors ({ field: message }) from a validation response. */
export function fieldErrors(err) {
  const out = {};
  for (const d of err?.response?.data?.details || []) if (d.field) out[d.field] = d.message;
  return out;
}

/** Downloads a protected file (CSV report) using the auth header. */
export async function downloadFile(url, fallbackName = 'report.csv') {
  const res = await api.get(url, { responseType: 'blob' });
  const disposition = res.headers['content-disposition'] || '';
  const match = /filename="?([^";]+)"?/.exec(disposition);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(res.data);
  link.download = match ? match[1] : fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}
