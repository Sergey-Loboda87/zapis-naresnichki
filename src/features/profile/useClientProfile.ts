import { useEffect, useState } from 'react'
import {
  getClientProfile,
  PROFILE_CHANGED_EVENT,
  type ClientProfile,
} from '@/lib/clientProfile'

export function useClientProfile() {
  const [profile, setProfile] = useState<ClientProfile | null>(() =>
    getClientProfile(),
  )

  useEffect(() => {
    const update = () => setProfile(getClientProfile())

    window.addEventListener(PROFILE_CHANGED_EVENT, update)
    window.addEventListener('storage', update)

    return () => {
      window.removeEventListener(PROFILE_CHANGED_EVENT, update)
      window.removeEventListener('storage', update)
    }
  }, [])

  return profile
}
