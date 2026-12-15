import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { formatDateTime, formatSlotDate } from '@/lib/date'
import { formatTimeRange } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { MessageAuthor, RequestMessage } from '@/types/request'

interface RequestChatProps {
  messages: RequestMessage[]
  viewer: MessageAuthor
  onSend: (text: string) => Promise<void>
  sending: boolean
  error?: string | null
  disabled?: boolean
  onAcceptProposal?: (message: RequestMessage) => void
  onProposeNewTime?: () => void
  acceptingMessageId?: string | null
  acceptError?: string | null
}

export function RequestChat({
  messages,
  viewer,
  onSend,
  sending,
  error,
  disabled = false,
  onAcceptProposal,
  onProposeNewTime,
  acceptingMessageId,
  acceptError,
}: RequestChatProps) {
  const [text, setText] = useState('')
  const hasPendingClientProposal = messages.some(
    (message) =>
      message.author === 'CLIENT' &&
      Boolean(message.proposedDate) &&
      Boolean(message.proposedStartTime) &&
      !message.acceptedAt,
  )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const value = text.trim()
    if (!value || sending || disabled) return

    try {
      await onSend(value)
      setText('')
    } catch {
      // Ошибку показывает родительский экран.
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Переписка</h2>
          <p className="text-sm text-muted-foreground">
            {viewer === 'CLIENT'
              ? 'Напишите мастеру, если нужно уточнить время или детали.'
              : 'Ответьте клиенту или подтвердите предложенное им время.'}
          </p>
        </div>

        {viewer === 'MASTER' &&
          onProposeNewTime &&
          !hasPendingClientProposal && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onProposeNewTime}
            >
              Предложить своё время
            </Button>
          )}
      </div>

      {messages.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Сообщений пока нет.
        </p>
      ) : (
        <ul className="space-y-3">
          {messages.map((message) => {
            const own = message.author === viewer
            const hasProposal =
              Boolean(message.proposedDate) &&
              Boolean(message.proposedStartTime) &&
              Boolean(message.proposedEndTime)

            return (
              <li
                key={message.id}
                className={cn(
                  'max-w-[92%] space-y-2 rounded-2xl px-4 py-3 text-sm sm:max-w-[85%]',
                  own
                    ? 'ml-auto bg-primary text-primary-foreground'
                    : 'bg-secondary text-secondary-foreground',
                )}
              >
                <div className="flex items-center justify-between gap-3 text-xs opacity-75">
                  <span>{own ? 'Вы' : message.author === 'CLIENT' ? 'Клиент' : 'Мастер'}</span>
                  <span>{formatDateTime(message.createdAt)}</span>
                </div>

                <p className="whitespace-pre-wrap break-words">{message.text}</p>

                {hasProposal && (
                  <div
                    className={cn(
                      'space-y-2 rounded-xl px-3 py-2',
                      own ? 'bg-primary-foreground/10' : 'bg-background/60',
                    )}
                  >
                    <p className="text-xs uppercase tracking-[0.15em] opacity-75">
                      Предложенное время
                    </p>
                    <p className="font-medium">
                      {formatSlotDate(message.proposedDate as string)},{' '}
                      {formatTimeRange(
                        message.proposedStartTime as string,
                        message.proposedEndTime as string,
                      )}
                    </p>

                    {message.acceptedAt ? (
                      <span className="inline-flex rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
                        Принято
                      </span>
                    ) : null}

                    {viewer === 'MASTER' &&
                      message.author === 'CLIENT' &&
                      !message.acceptedAt &&
                      (onAcceptProposal || onProposeNewTime) && (
                        <div className="flex flex-wrap gap-2">
                          {onAcceptProposal && (
                            <Button
                              size="sm"
                              variant={own ? 'secondary' : 'default'}
                              disabled={acceptingMessageId === message.id}
                              onClick={() => onAcceptProposal(message)}
                            >
                              {acceptingMessageId === message.id
                                ? 'Подтверждаем…'
                                : 'Подтвердить это время'}
                            </Button>
                          )}

                          {onProposeNewTime && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={onProposeNewTime}
                            >
                              Предложить своё время
                            </Button>
                          )}
                        </div>
                      )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {acceptError && (
        <p className="text-sm text-destructive">{acceptError}</p>
      )}

      {!disabled && (
        <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={3}
            maxLength={1000}
            placeholder={
              viewer === 'CLIENT'
                ? 'Например: в это время не могу, удобнее в другой день'
                : 'Ответ клиенту'
            }
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end">
            <Button type="submit" disabled={!text.trim() || sending}>
              {sending ? 'Отправляем…' : 'Отправить'}
            </Button>
          </div>
        </form>
      )}

      {disabled && (
        <p className="text-xs text-muted-foreground">
          Переписка закрыта для этой заявки.
        </p>
      )}
    </div>
  )
}
