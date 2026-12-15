import { lazy } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { MasterLayout } from '@/app/layout/MasterLayout'

const MasterCalendarPage = lazy(() =>
  import('@/pages/MasterCalendarPage').then((module) => ({
    default: module.MasterCalendarPage,
  })),
)
const InstallPage = lazy(() =>
  import('@/pages/InstallPage').then((module) => ({
    default: module.InstallPage,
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
const MasterRequestPage = lazy(() =>
  import('@/pages/MasterRequestPage').then((module) => ({
    default: module.MasterRequestPage,
  })),
)
const MasterSetupPage = lazy(() =>
  import('@/pages/MasterSetupPage').then((module) => ({
    default: module.MasterSetupPage,
  })),
)
const MasterSchedulePage = lazy(() =>
  import('@/pages/MasterSchedulePage').then((module) => ({
    default: module.MasterSchedulePage,
  })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((module) => ({
    default: module.NotFoundPage,
  })),
)

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MasterLayout />,
    children: [
      { index: true, element: <Navigate to="/master" replace /> },
      { path: 'master/setup', element: <MasterSetupPage /> },
      { path: 'master/login', element: <MasterLoginPage /> },
      { path: 'master', element: <MasterDashboardPage /> },
      { path: 'master/requests/:id', element: <MasterRequestPage /> },
      { path: 'master/calendar', element: <MasterCalendarPage /> },
      { path: 'master/schedule', element: <MasterSchedulePage /> },
      {
        path: 'master/install',
        element: (
          <InstallPage
            appName="FOX Мастер"
            shortName="FOX_LASHES"
            description="Заявки клиентов, календарь записей и график работы мастера."
            openPath="/master"
          />
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
