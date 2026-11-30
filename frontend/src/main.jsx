// Clear stale sessions only on authenticated API requests, not failed login.
const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const response = await originalFetch(input, init);
  const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
  const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
  if (url.origin === window.location.origin && url.pathname.startsWith('/api/') && response.status === 401 && headers.has('Authorization')) {
    localStorage.removeItem('token'); localStorage.removeItem('user');
    window.location.replace('/login');
  }
  return response;
};
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
