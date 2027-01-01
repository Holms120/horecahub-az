import { BrowserRouter, Routes, Route, Navigate, matchPath, useLocation } from 'react-router-dom'
import { useEffect, lazy, Suspense } from 'react'
import { AuthProvider } from './context/AuthContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import SupportWidget from './components/SupportWidget'
import ErrorBoundary from './components/ErrorBoundary'
import SupplierPhotoGate from './components/SupplierPhotoGate'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'

// A lazy page that can also be loaded ahead of time. Once preloaded it renders
// synchronously: the server needs that, and in the browser it means the HTML
// that came from the server is never replaced by a spinner.
function page(load) {
  const Lazy = lazy(load)
  let Loaded = null
  function Page() { return Loaded ? <Loaded /> : <Lazy /> }
  Page.preload = async () => { Loaded = (await load()).default }
  return Page
}

const Listings       = page(() => import('./pages/Listings'))
const ListingDetail  = page(() => import('./pages/ListingDetail'))
const AddListing     = page(() => import('./pages/AddListing'))
const Profile        = page(() => import('./pages/Profile'))
const Messages       = page(() => import('./pages/Messages'))
const EditProfile    = page(() => import('./pages/EditProfile'))
const EditListing    = page(() => import('./pages/EditListing'))
const TermsOfService = page(() => import('./pages/TermsOfService'))
const PrivacyPolicy  = page(() => import('./pages/PrivacyPolicy'))
const HowItWorks     = page(() => import('./pages/HowItWorks'))
const About          = page(() => import('./pages/About'))
const Contact        = page(() => import('./pages/Contact'))
const ComingSoon     = page(() => import('./pages/ComingSoon'))
const NotFound       = page(() => import('./pages/NotFound'))
const Admin          = page(() => import('./pages/Admin'))
const Blog           = page(() => import('./pages/Blog'))
const BlogPost       = page(() => import('./pages/BlogPost'))
const Suppliers      = page(() => import('./pages/Suppliers'))
const ForgotPassword = page(() => import('./pages/ForgotPassword'))
const ResetPassword  = page(() => import('./pages/ResetPassword'))

const ROUTES = [
  ['/',                  Home],
  ['/listings',          Listings],
  ['/kateqoriya/:slug',  Listings],
  ['/listings/:id',      ListingDetail],
  ['/sell',              AddListing],
  ['/login',             Login],
  ['/register',          Register],
  ['/forgot-password',   ForgotPassword],
  ['/reset-password',    ResetPassword],
  ['/profile/:id',       Profile],
  ['/messages',          Messages],
  ['/edit-profile',      EditProfile],
  ['/listings/:id/edit', EditListing],
  ['/terms',             TermsOfService],
  ['/privacy',           PrivacyPolicy],
  ['/how-it-works',      HowItWorks],
  ['/about',             About],
  ['/contact',           Contact],
  ['/blog',              Blog],
  ['/blog/:id',          BlogPost],
  ['/suppliers',         Suppliers],
  ['/careers',           ComingSoon],
  ['/partners',          ComingSoon],
  ['*',                  NotFound],
]

// Loads the code of the page at `path` (no language prefix) before rendering.
export async function preloadRoute(path) {
  const match = ROUTES.find(([pattern]) => matchPath(pattern, path))
  await match?.[1].preload?.()
}

function PageSpinner() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

const AUTH_ROUTES = ['/login', '/register']

function Layout() {
  const { pathname } = useLocation()
  const isAuth = AUTH_ROUTES.includes(pathname)

  return (
    <SupplierPhotoGate>
      <div className="min-h-screen flex flex-col bg-white">
        {!isAuth && <Navbar />}
        <main className="flex-1">
          <ErrorBoundary>
          <Suspense fallback={<PageSpinner />}>
            <Routes>
              {ROUTES.map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
              <Route path="/faq" element={<Navigate to="/how-it-works" replace />} />
            </Routes>
          </Suspense>
          </ErrorBoundary>
        </main>
        {!isAuth && <Footer />}
        {!isAuth && <SupportWidget />}
      </div>
    </SupplierPhotoGate>
  )
}

export function preloadAllRoutes() {
  return Promise.all(ROUTES.map(([, Page]) => Page.preload?.()))
}

// Everything below the router; the server wraps it in a StaticRouter instead.
export function AppShell() {
  return (
    <AuthProvider>
      <ScrollToTop />
      <ErrorBoundary>
        <Suspense fallback={<PageSpinner />}>
          <Routes>
            <Route path="/admin" element={<Admin />} />
            <Route path="/*"     element={<Layout />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AuthProvider>
  )
}

// `basename` is the language prefix ('', '/ru', '/en'): with it every <Link>
// and navigate() in the app stays inside the current language.
export default function App({ basename }) {
  return (
    <BrowserRouter basename={basename || undefined}>
      <AppShell />
    </BrowserRouter>
  )
}
