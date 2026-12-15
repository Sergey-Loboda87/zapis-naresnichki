import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/app/router'
import { applyTheme, useThemeStore } from '@/app/store/theme'
import { syncClientPush } from '@/features/push/syncClientPush'
import { setupServiceWorkerAutoUpdate } from '@/lib/swUpdate'
import './index.css'

applyTheme(useThemeStore.getState().theme)
useThemeStore.subscribe((state) => applyTheme(state.theme))
setupServiceWorkerAutoUpdate()
void syncClientPush()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
