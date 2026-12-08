import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  clearMasterToken,
  getErrorMessage,
  isUnauthorized,
} from '@/api/client'
import { deleteMasterRequest } from '@/api/requests'
import { Button } from '@/components/ui/button'

interface DeleteRequestButtonProps {
  requestId: string
  onDeleted: () => void
  size?: 'default' | 'sm'
}

export function DeleteRequestButton({
  requestId,
  onDeleted,
  size = 'sm',
}: DeleteRequestButtonProps) {
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete() {
    setDeleting(true)
    setError(null)

    try {
      await deleteMasterRequest(requestId)
      onDeleted()
    } catch (reason) {
      if (isUnauthorized(reason)) {
        clearMasterToken()
        navigate('/master/login', { replace: true })
        return
      }

      setError(getErrorMessage(reason))
      setDeleting(false)
    }
  }

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        size={size}
        onClick={() => setConfirming(true)}
      >
        Удалить
      </Button>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">
        Удалить безвозвратно?
      </span>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={deleting}
        onClick={() => void handleDelete()}
      >
        {deleting ? 'Удаляем…' : 'Да, удалить'}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={deleting}
        onClick={() => {
          setConfirming(false)
          setError(null)
        }}
      >
        Отмена
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  )
}
