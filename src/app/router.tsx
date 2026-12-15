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
const InstallPage = lazy(() =>
  import('@/pages/InstallPage').then((module) => ({
    default: module.InstallPage,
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
      { path: 'sent/:token?', element: <RequestSentPage /> },
      { path: 'requests', element: <MyRequestsPage /> },
      { path: 'profile', element: <ProfilePage /> },
      {
        path: 'install',
        element: (
          <InstallPage
            appName="FOX_LASHES"
            shortName="FOX_LASHES"
            description="Каталог услуг, свободное время и запись на наращивание ресниц."
            openPath="/"
          />
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
