import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/figtree';
import './index.css';
import App from './App.jsx';
import { ToastProvider } from './ui.jsx';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <ToastProvider><App /></ToastProvider>
  </BrowserRouter>
);
