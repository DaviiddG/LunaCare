import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { AuthProvider } from './contexts/AuthContext'
import { BabiesProvider } from './contexts/BabiesContext'

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <BabiesProvider><AppLayout /></BabiesProvider>,
        hydrateFallbackElement: <main className="lc-state" role="status">Abriendo LunaCare…</main>,
        errorElement: <main className="lc-state"><p>No pudimos abrir esta pantalla.</p><Link to="/">Volver al inicio</Link></main>,
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./pages/Dashboard')).Dashboard }) },
          { path: 'diet', lazy: async () => ({ Component: (await import('./pages/DietPage')).DietPage }) },
          { path: 'bottle', lazy: async () => ({ Component: (await import('./pages/BottlePage')).BottlePage }) },
          { path: 'diapers', lazy: async () => ({ Component: (await import('./pages/DiapersPage')).DiapersPage }) },
          { path: 'sleep', lazy: async () => ({ Component: (await import('./pages/SleepPage')).SleepPage }) },
          { path: 'solids', lazy: async () => ({ Component: (await import('./pages/SolidsPage')).SolidsPage }) },
          { path: 'reports', lazy: async () => ({ Component: (await import('./pages/ReportsPage')).ReportsPage }) },
          { path: 'history', lazy: async () => ({ Component: (await import('./pages/HistoryPage')).HistoryPage }) },
          { path: 'add-baby', lazy: async () => ({ Component: (await import('./pages/AddBabyPage')).AddBabyPage }) },
          { path: 'settings', lazy: async () => ({ Component: (await import('./pages/SettingsPage')).SettingsPage }) },
        ],
      },
    ],
  },
  { path: '*', element: <main className="lc-state"><p>No encontramos esa pantalla.</p><Link to="/">Ir al inicio</Link></main> },
])

function App() {
  return <AuthProvider><RouterProvider router={router} /></AuthProvider>
}

export default App
