import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Suspense, lazy, useEffect } from 'react';
import ScrollProgress from './components/ScrollProgress';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Sistemas from './pages/Sistemas';
import AvisoCookies from './components/AvisoCookies';

// Se descargan recién cuando se visitan
const Directorio = lazy(() => import('./pages/Directorio'));
const Recursos = lazy(() => import('./pages/Recursos'));
const RecursoDetalle = lazy(() => import('./pages/RecursoDetalle'));
const Admin = lazy(() => import('./pages/Admin'));
const Privacidad = lazy(() => import('./pages/Privacidad'));
const PdfsTienda = lazy(() => import('./pages/PdfsTienda'));
const PdfDetalle = lazy(() => import('./pages/PdfDetalle'));
const PdfCompraEstado = lazy(() => import('./pages/PdfCompraEstado'));

// ScrollToTop: ensures page starts at top on route change, and handles hash scrolling
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      // Wait for DOM to render, then scroll to the hash target
      setTimeout(() => {
        const el = document.querySelector(hash);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  return null;
}

function AppContent() {
  const { pathname } = useLocation();
  const isPdfsStore = pathname === '/pdfs' || pathname.startsWith('/pdfs/');

  return (
    <>
      <ScrollToTop />
      <ScrollProgress />
      {!isPdfsStore && <Navbar />}
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/directorio" element={<Directorio />} />
        <Route path="/el-directorio" element={<Directorio />} />
        <Route path="/sistemas" element={<Sistemas />} />
        <Route path="/recursos" element={<Recursos />} />
        <Route path="/recursos/:id" element={<RecursoDetalle />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/privacidad" element={<Privacidad />} />
        <Route path="/pdfs" element={<PdfsTienda />} />
        <Route path="/pdfs/compra/:orderId" element={<PdfCompraEstado />} />
        <Route path="/pdfs/:slug" element={<PdfDetalle />} />
      </Routes>
      </Suspense>
      <AvisoCookies />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
