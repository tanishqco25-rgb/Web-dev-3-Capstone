export const fmtDate = (d) => (d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '-');
export const fmtDay = (d) => (d ? new Date(d).toLocaleDateString([], { dateStyle: 'medium' }) : '-');
export const fmtPct = (n) => `${Number(n ?? 0).toFixed(1)}%`;
export const fmtNum = (n) => (Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(2));

export const fmtClock = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

/** Value for <input type="datetime-local"> from an ISO date, in local time. */
export const toLocalInput = (d) => {
  if (!d) return '';
  const date = new Date(d);
  const off = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - off).toISOString().slice(0, 16);
};

export const TYPE_LABEL = { mcq: 'MCQ', truefalse: 'True/False', short: 'Short answer' };
export const ROLE_HOME = { admin: '/admin', teacher: '/teacher', student: '/student' };
