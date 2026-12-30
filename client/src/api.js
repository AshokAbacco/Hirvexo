import axios from 'axios';

const KEY = 'hirvexo-session';

export const getSession = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
};
export const saveSession = (session) => localStorage.setItem(KEY, JSON.stringify(session));
export const clearSession = () => localStorage.removeItem(KEY);

export const HOME = { ADMIN: '/admin', HIRING_TEAM: '/hiringteam', CANDIDATE: '/candidates' };

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api' });

api.interceptors.request.use((config) => {
  const session = getSession();
  if (session) config.headers.Authorization = `Bearer ${session.token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.message ?? (error.response ? 'Something went wrong. Please try again.' : 'The server cannot be reached. Check that it is running.');
    // An expired session goes back to the login page.
    const session = getSession();
    if (error.response?.status === 401 && session && !error.config.url.endsWith('/login')) {
      clearSession();
      sessionStorage.setItem('hirvexo-notice', message);
      window.location.assign('/login');
    }
    return Promise.reject(new Error(message));
  }
);