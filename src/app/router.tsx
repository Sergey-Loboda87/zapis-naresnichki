import { lazy } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '@/app/layout/AppLayout'

const BookingPage = lazy(() =>
  import('@/pages/BookingPage').then((module) => ({
    default: module.BookingPage,
  })),
)
const CatalogPage = lazy(() =>
  import('@/pages/CatalogPage').then((module) => ({
    default: module.CatalogPage,
  })),
)
const MasterDashboardPage = lazy(() =>
  import('@/pages/MasterDashboardPage').then((module) => ({
    default: module.MasterDashboardPage,
  })),
)
const MasterLoginPage = lazy(() =>
  import('@/pages/MasterLoginPage').then((module) => ({
    default: module.MasterLoginPage,
  })),
)
const MasterSetupPage = lazy(() =>
  import('@/pages/MasterSetupPage').then((module) => ({
    default: module.MasterSetupPage,
  })),
)
const MasterRequestPage = lazy(() =>
  import('@/pages/MasterRequestPage').then((module) => ({
    default: module.MasterRequestPage,
  })),
)
const MasterSchedulePage = lazy(() =>
  import('@/pages/MasterSchedulePage').then((module) => ({
    default: module.MasterSchedulePage,
  })),
)
const MyRequestsPage = lazy(() =>
  import('@/pages/MyRequestsPage').then((module) => ({
    default: module.MyRequestsPage,
  })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((module) => ({
    default: module.NotFoundPage,
  })),
)
const RequestSentPage = lazy(() =>
  import('@/pages/RequestSentPage').then((module) => ({
    default: module.RequestSentPage,
  })),
)
const ServicePage = lazy(() =>
  import('@/pages/ServicePage').then((module) => ({
    default: module.ServicePage,
  })),
)

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <CatalogPage /> },
      { path: 'service/:slug', element: <ServicePage /> },
      { path: 'booking/:slug', element: <BookingPage /> },
      { path: 'sent/:token?', element: <RequestSentPage /> },
      { path: 'requests', element: <MyRequestsPage /> },
      { path: 'master/setup', element: <MasterSetupPage /> },
      { path: 'master/login', element: <MasterLoginPage /> },
      { path: 'master', element: <MasterDashboardPage /> },
      { path: 'master/requests/:id', element: <MasterRequestPage /> },
      { path: 'master/schedule', element: <MasterSchedulePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
