import { lazy } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '@/app/layout/AppLayout'

const AvailabilityPage = lazy(() =>
  import('@/pages/AvailabilityPage').then((module) => ({
    default: module.AvailabilityPage,
  })),
)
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
const ProfilePage = lazy(() =>
  import('@/pages/ProfilePage').then((module) => ({
    default: module.ProfilePage,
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
      { path: 'calendar', element: <AvailabilityPage /> },
      { path: 'sent/:token?', element: <RequestSentPage /> },
      { path: 'requests', element: <MyRequestsPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
