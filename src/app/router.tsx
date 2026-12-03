import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '@/app/layout/AppLayout'
import { BookingPage } from '@/pages/BookingPage'
import { CatalogPage } from '@/pages/CatalogPage'
import { MasterDashboardPage } from '@/pages/MasterDashboardPage'
import { MasterLoginPage } from '@/pages/MasterLoginPage'
import { MasterSchedulePage } from '@/pages/MasterSchedulePage'
import { MyRequestsPage } from '@/pages/MyRequestsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RequestSentPage } from '@/pages/RequestSentPage'
import { ServicePage } from '@/pages/ServicePage'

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
      { path: 'master/login', element: <MasterLoginPage /> },
      { path: 'master', element: <MasterDashboardPage /> },
      { path: 'master/schedule', element: <MasterSchedulePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
