import { zodResolver } from '@hookform/resolvers/zod'
import {
  AI_CONTEXT_TYPE_LABELS,
  AI_CONTEXT_TYPES,
  type AiConversation,
  type AiMessage,
  LETTER_TYPE_LABELS,
  LETTER_TYPES,
  type Lease,
  type Property,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Brain,
  Calculator,
  Check,
  Copy,
  FileText,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

interface ConversationMessagesPayload {
  conversation: AiConversation
  messages: AiMessage[]
}

interface ChatTurnResult {
  reply: string
  model: string
  tokensUsed: number | null
  assistantMessageId: string
}

interface AnalysisResult {
  analysis: string
  model: string
}

interface EstimationResult {
  estimation: string
  model: string
}

interface LetterResult {
  letter: string
  model: string
}

export function AiAssistantPage(): React.ReactElement {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  return (
    <div className="flex h-[calc(100vh-6rem)] -mx-4 -my-6 md:-mx-6 overflow-hidden">
      <ConversationsPanel selectedId={selectedId} onSelect={setSelectedId} />
      <div className="flex-1 flex flex-col bg-base-100 min-w-0">
        {selectedId ? (
          <ChatPanel
            key={selectedId}
            conversationId={selectedId}
            onConversationDeleted={() => setSelectedId(null)}
          />
        ) : (
          <EmptyChatState />
        )}
      </div>
    </div>
  )
}

function EmptyChatState(): React.ReactElement {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-4">
      <Brain className="w-16 h-16 text-base-content/30" />
      <h2 className="text-xl font-semibold">Sélectionnez ou créez une conversation</h2>
      <p className="text-base-content/60 max-w-md">
        L'assistant IA vous aide à analyser vos baux, estimer les loyers, rédiger des courriers et
        répondre à vos questions juridiques.
      </p>
    </div>
  )
}

function ConversationsPanel({
  selectedId,
  onSelect,
}: {
  selectedId: string | null
  onSelect: (id: string | null) => void
}): React.ReactElement {
  const queryClient = useQueryClient()
  const newModalRef = useRef<HTMLDialogElement>(null)
  const deleteModalRef = useRef<HTMLDialogElement>(null)
  const [toDelete, setToDelete] = useState<AiConversation | null>(null)

  const conversationsQuery = useQuery({
    queryKey: ['ai-conversations'],
    queryFn: () => unwrap(api.get<AiConversation[]>('/api/v1/ai/conversations')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/ai/conversations/${id}`)),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
      if (selectedId === id) onSelect(null)
      deleteModalRef.current?.close()
      setToDelete(null)
    },
  })

  const handleAskDelete = (conversation: AiConversation): void => {
    setToDelete(conversation)
    deleteModalRef.current?.showModal()
  }

  const handleConfirmDelete = (): void => {
    if (toDelete) deleteMutation.mutate(toDelete.id)
  }

  return (
    <aside className="w-72 shrink-0 bg-base-200 border-r border-base-300 flex flex-col">
      <div className="p-3 border-b border-base-300">
        <button
          type="button"
          className="btn btn-primary btn-sm w-full"
          onClick={() => newModalRef.current?.showModal()}
        >
          <Plus className="w-4 h-4" />
          Nouvelle conversation
        </button>
      </div>

      <ConversationsList
        query={conversationsQuery}
        selectedId={selectedId}
        onSelect={onSelect}
        onAskDelete={handleAskDelete}
      />

      <NewConversationModal modalRef={newModalRef} onCreated={(id) => onSelect(id)} />

      <ConfirmDeleteModal
        modalRef={deleteModalRef}
        target={toDelete}
        isPending={deleteMutation.isPending}
        error={
          deleteMutation.isError
            ? deleteMutation.error instanceof Error
              ? deleteMutation.error.message
              : 'Erreur inconnue'
            : null
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          deleteModalRef.current?.close()
          setToDelete(null)
        }}
      />
    </aside>
  )
}

function ConversationsList({
  query,
  selectedId,
  onSelect,
  onAskDelete,
}: {
  query: ReturnType<typeof useQuery<AiConversation[]>>
  selectedId: string | null
  onSelect: (id: string) => void
  onAskDelete: (conversation: AiConversation) => void
}): React.ReactElement {
  if (query.isLoading) {
    return (
      <div className="flex-1 flex justify-center items-center">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="p-3">
        <div className="alert alert-error text-xs">
          <span>
            Erreur : {query.error instanceof Error ? query.error.message : 'chargement impossible'}
          </span>
        </div>
      </div>
    )
  }

  const conversations = query.data ?? []
  if (conversations.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-4 gap-2">
        <MessageSquare className="w-8 h-8 text-base-content/30" />
        <p className="text-sm text-base-content/60">Aucune conversation</p>
      </div>
    )
  }

  return (
    <ul className="flex-1 overflow-y-auto p-2 space-y-1">
      {conversations.map((c) => (
        <ConversationItem
          key={c.id}
          conversation={c}
          isActive={c.id === selectedId}
          onSelect={() => onSelect(c.id)}
          onAskDelete={() => onAskDelete(c)}
        />
      ))}
    </ul>
  )
}

function ConversationItem({
  conversation,
  isActive,
  onSelect,
  onAskDelete,
}: {
  conversation: AiConversation
  isActive: boolean
  onSelect: () => void
  onAskDelete: () => void
}): React.ReactElement {
  const ctx = conversation.contextType ?? 'general'
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        className={`group w-full text-left rounded-lg px-3 py-2 transition-colors ${
          isActive
            ? 'bg-primary text-primary-content'
            : 'bg-transparent hover:bg-base-300 text-base-content'
        }`}
      >
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{conversation.title ?? 'Sans titre'}</p>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`badge badge-xs ${
                  isActive ? 'badge-primary-content border-primary-content/30' : 'badge-ghost'
                }`}
              >
                {AI_CONTEXT_TYPE_LABELS[ctx]}
              </span>
              <span
                className={`text-xs ${
                  isActive ? 'text-primary-content/70' : 'text-base-content/50'
                }`}
              >
                {formatDate(conversation.updatedAt)}
              </span>
            </div>
          </div>
          <button
            type="button"
            className={`opacity-0 group-hover:opacity-100 transition-opacity btn btn-ghost btn-xs btn-square ${
              isActive ? 'text-primary-content hover:bg-primary-focus' : 'text-error'
            }`}
            onClick={(e) => {
              e.stopPropagation()
              onAskDelete()
            }}
            aria-label="Supprimer la conversation"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </button>
    </li>
  )
}

const newConversationSchema = z.object({
  title: z.string().max(200, 'Titre trop long').optional(),
  contextType: z.enum(AI_CONTEXT_TYPES),
})

type NewConversationFormInput = z.input<typeof newConversationSchema>
type NewConversationFormOutput = z.output<typeof newConversationSchema>

function NewConversationModal({
  modalRef,
  onCreated,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  onCreated: (id: string) => void
}): React.ReactElement {
  const queryClient = useQueryClient()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const { register, handleSubmit, reset, formState } = useForm<
    NewConversationFormInput,
    unknown,
    NewConversationFormOutput
  >({
    resolver: zodResolver(newConversationSchema),
    defaultValues: { title: '', contextType: 'general' },
  })

  const createMutation = useMutation({
    mutationFn: (values: NewConversationFormOutput) =>
      unwrap(
        api.post<AiConversation>('/api/v1/ai/conversations', {
          contextType: values.contextType,
          ...(values.title?.trim() ? { title: values.title.trim() } : {}),
        }),
      ),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
      onCreated(created.id)
      handleClose()
    },
    onError: (err) => {
      setSubmitError(err instanceof Error ? err.message : 'Erreur lors de la création')
    },
  })

  const handleClose = (): void => {
    reset({ title: '', contextType: 'general' })
    setSubmitError(null)
    modalRef.current?.close()
  }

  const onSubmit: SubmitHandler<NewConversationFormOutput> = (values) => {
    setSubmitError(null)
    createMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Nouvelle conversation</h3>

        {submitError && (
          <div className="alert alert-error mb-4">
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="form-control">
            <label className="label" htmlFor="new-conv-context">
              <span className="label-text">Contexte</span>
            </label>
            <select
              id="new-conv-context"
              className="select select-bordered w-full"
              {...register('contextType')}
            >
              {AI_CONTEXT_TYPES.map((ctx) => (
                <option key={ctx} value={ctx}>
                  {AI_CONTEXT_TYPE_LABELS[ctx]}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="new-conv-title">
              <span className="label-text">Titre (optionnel)</span>
            </label>
            <input
              id="new-conv-title"
              type="text"
              className="input input-bordered w-full"
              placeholder="Sera généré automatiquement si vide"
              {...register('title')}
            />
            {formState.errors.title && (
              <span className="text-xs text-error mt-1">{formState.errors.title.message}</span>
            )}
          </div>

          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={handleClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={createMutation.isPending}>
              {createMutation.isPending && <span className="loading loading-spinner loading-sm" />}
              Créer
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

function ConfirmDeleteModal({
  modalRef,
  target,
  isPending,
  error,
  onConfirm,
  onCancel,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  target: AiConversation | null
  isPending: boolean
  error: string | null
  onConfirm: () => void
  onCancel: () => void
}): React.ReactElement {
  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-2">Supprimer la conversation</h3>
        <p className="text-sm text-base-content/70">
          La conversation « {target?.title ?? 'Sans titre'} » et tous ses messages seront
          définitivement supprimés. Cette action est irréversible.
        </p>

        {error && (
          <div className="alert alert-error mt-3">
            <span>{error}</span>
          </div>
        )}

        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={isPending}>
            Annuler
          </button>
          <button type="button" className="btn btn-error" onClick={onConfirm} disabled={isPending}>
            {isPending && <span className="loading loading-spinner loading-sm" />}
            Supprimer
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

function ChatPanel({
  conversationId,
  onConversationDeleted,
}: {
  conversationId: string
  onConversationDeleted: () => void
}): React.ReactElement {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState('')
  const [optimisticUser, setOptimisticUser] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const conversationQuery = useQuery({
    queryKey: ['ai-conversation', conversationId],
    queryFn: () =>
      unwrap(api.get<ConversationMessagesPayload>(`/api/v1/ai/conversations/${conversationId}`)),
  })

  const chatMutation = useMutation({
    mutationFn: (message: string) =>
      unwrap(
        api.post<ChatTurnResult>('/api/v1/ai/chat', {
          conversationId,
          message,
        }),
      ),
    onSuccess: () => {
      setOptimisticUser(null)
      setDraft('')
      queryClient.invalidateQueries({ queryKey: ['ai-conversation', conversationId] })
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
    },
    onError: (err) => {
      setSendError(err instanceof Error ? err.message : "Erreur lors de l'envoi")
      setOptimisticUser(null)
    },
  })

  const scrollTrigger =
    (conversationQuery.data?.messages.length ?? 0) +
    (optimisticUser ? 1 : 0) +
    (chatMutation.isPending ? 1 : 0)

  useEffect(() => {
    if (scrollTrigger > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [scrollTrigger])

  useEffect(() => {
    if (conversationQuery.isError) {
      onConversationDeleted()
    }
  }, [conversationQuery.isError, onConversationDeleted])

  const submit = (): void => {
    const message = draft.trim()
    if (!message || chatMutation.isPending) return
    setSendError(null)
    setOptimisticUser(message)
    chatMutation.mutate(message)
  }

  const conv = conversationQuery.data?.conversation ?? null
  const messages = conversationQuery.data?.messages ?? []
  const ctx = conv?.contextType ?? 'general'

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="border-b border-base-300 p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold truncate">{conv?.title ?? 'Sans titre'}</h2>
          <p className="text-xs text-base-content/60">{AI_CONTEXT_TYPE_LABELS[ctx]}</p>
        </div>
        <QuickActionsDropdown />
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {conversationQuery.isLoading ? (
          <div className="flex justify-center py-16">
            <span className="loading loading-spinner loading-lg text-primary" />
          </div>
        ) : conversationQuery.isError ? (
          <div className="alert alert-error">
            <span>
              Erreur lors du chargement :{' '}
              {conversationQuery.error instanceof Error
                ? conversationQuery.error.message
                : 'inconnue'}
            </span>
          </div>
        ) : (
          <MessagesList
            messages={messages}
            optimisticUser={optimisticUser}
            isWaitingReply={chatMutation.isPending}
          />
        )}
        <div ref={bottomRef} />
      </div>

      {sendError && (
        <div className="alert alert-error mx-4 mb-2">
          <span>{sendError}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSendError(null)}>
            Fermer
          </button>
        </div>
      )}

      <Composer
        value={draft}
        onChange={setDraft}
        onSubmit={submit}
        isPending={chatMutation.isPending}
      />
    </div>
  )
}

function MessagesList({
  messages,
  optimisticUser,
  isWaitingReply,
}: {
  messages: AiMessage[]
  optimisticUser: string | null
  isWaitingReply: boolean
}): React.ReactElement {
  if (messages.length === 0 && !optimisticUser && !isWaitingReply) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center text-base-content/60 gap-2">
        <Sparkles className="w-10 h-10 text-base-content/30" />
        <p>Posez votre première question pour commencer.</p>
      </div>
    )
  }

  return (
    <div className="space-y-2 max-w-3xl mx-auto">
      {messages.map((m) => (
        <MessageBubble key={m.id} message={m} />
      ))}
      {optimisticUser && <OptimisticUserBubble content={optimisticUser} />}
      {isWaitingReply && <AssistantLoadingBubble />}
    </div>
  )
}

function MessageBubble({ message }: { message: AiMessage }): React.ReactElement {
  if (message.role === 'system') {
    return (
      <div className="text-center my-2">
        <span className="text-xs italic text-base-content/50">{message.content}</span>
      </div>
    )
  }

  const isUser = message.role === 'user'
  return (
    <div className={`chat ${isUser ? 'chat-end' : 'chat-start'}`}>
      <div
        className={`chat-bubble whitespace-pre-wrap ${
          isUser ? 'chat-bubble-primary' : 'bg-base-200 text-base-content'
        }`}
      >
        {message.content}
      </div>
      {message.model && !isUser && (
        <div className="chat-footer text-xs opacity-50">{message.model}</div>
      )}
    </div>
  )
}

function OptimisticUserBubble({ content }: { content: string }): React.ReactElement {
  return (
    <div className="chat chat-end">
      <div className="chat-bubble chat-bubble-primary whitespace-pre-wrap opacity-70">
        {content}
      </div>
    </div>
  )
}

function AssistantLoadingBubble(): React.ReactElement {
  return (
    <div className="chat chat-start">
      <div className="chat-bubble bg-base-200 text-base-content">
        <span className="loading loading-dots loading-sm" />
      </div>
    </div>
  )
}

function Composer({
  value,
  onChange,
  onSubmit,
  isPending,
}: {
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  isPending: boolean
}): React.ReactElement {
  return (
    <div className="border-t border-base-300 p-3 bg-base-100">
      <div className="max-w-3xl mx-auto flex items-end gap-2">
        <textarea
          className="textarea textarea-bordered flex-1 resize-none min-h-[44px] max-h-40"
          rows={1}
          placeholder="Posez votre question…"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              onSubmit()
            }
          }}
          disabled={isPending}
        />
        <button
          type="button"
          className="btn btn-primary"
          onClick={onSubmit}
          disabled={isPending || value.trim().length === 0}
          aria-label="Envoyer"
        >
          {isPending ? (
            <span className="loading loading-spinner loading-sm" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>
      <p className="text-xs text-base-content/40 mt-1 max-w-3xl mx-auto">
        Entrée pour envoyer · Maj+Entrée pour un saut de ligne
      </p>
    </div>
  )
}

type QuickAction = 'analyze-lease' | 'estimate-rent' | 'draft-letter'

function QuickActionsDropdown(): React.ReactElement {
  const [active, setActive] = useState<QuickAction | null>(null)
  const analyzeRef = useRef<HTMLDialogElement>(null)
  const estimateRef = useRef<HTMLDialogElement>(null)
  const letterRef = useRef<HTMLDialogElement>(null)

  const open = (action: QuickAction): void => {
    setActive(action)
    if (action === 'analyze-lease') analyzeRef.current?.showModal()
    else if (action === 'estimate-rent') estimateRef.current?.showModal()
    else letterRef.current?.showModal()
  }

  const closeActive = (): void => {
    if (active === 'analyze-lease') analyzeRef.current?.close()
    else if (active === 'estimate-rent') estimateRef.current?.close()
    else if (active === 'draft-letter') letterRef.current?.close()
    setActive(null)
  }

  return (
    <>
      <div className="dropdown dropdown-end">
        <button type="button" tabIndex={0} className="btn btn-ghost btn-sm">
          <Sparkles className="w-4 h-4" />
          Actions rapides
        </button>
        <ul className="dropdown-content menu bg-base-100 rounded-box shadow-lg z-10 w-56 p-2 mt-1 border border-base-300">
          <li>
            <button type="button" onClick={() => open('analyze-lease')}>
              <FileText className="w-4 h-4" />
              Analyser un bail
            </button>
          </li>
          <li>
            <button type="button" onClick={() => open('estimate-rent')}>
              <Calculator className="w-4 h-4" />
              Estimer le loyer d'un bien
            </button>
          </li>
          <li>
            <button type="button" onClick={() => open('draft-letter')}>
              <Mail className="w-4 h-4" />
              Rédiger une lettre
            </button>
          </li>
        </ul>
      </div>

      <AnalyzeLeaseModal modalRef={analyzeRef} onClose={closeActive} />
      <EstimateRentModal modalRef={estimateRef} onClose={closeActive} />
      <DraftLetterModal modalRef={letterRef} onClose={closeActive} />
    </>
  )
}

function AnalyzeLeaseModal({
  modalRef,
  onClose,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  onClose: () => void
}): React.ReactElement {
  const [leaseId, setLeaseId] = useState('')
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const leasesQuery = useQuery({
    queryKey: ['leases'],
    queryFn: () => unwrap(api.get<Lease[]>('/api/v1/leases')),
  })

  const analyzeMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.post<AnalysisResult>(`/api/v1/ai/analyze-lease/${id}`)),
    onSuccess: (data) => {
      setResult(data)
      setError(null)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Erreur lors de l'analyse")
      setResult(null)
    },
  })

  const reset = (): void => {
    setLeaseId('')
    setResult(null)
    setError(null)
  }

  const handleClose = (): void => {
    reset()
    onClose()
  }

  const handleSubmit = (): void => {
    if (!leaseId) return
    analyzeMutation.mutate(leaseId)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-4">Analyser un bail</h3>

        <div className="form-control mb-4">
          <label className="label" htmlFor="analyze-lease-select">
            <span className="label-text">Bail à analyser</span>
          </label>
          <select
            id="analyze-lease-select"
            className="select select-bordered w-full"
            value={leaseId}
            onChange={(e) => setLeaseId(e.target.value)}
            disabled={leasesQuery.isLoading || analyzeMutation.isPending}
          >
            <option value="">— Sélectionnez un bail —</option>
            {(leasesQuery.data ?? []).map((l) => (
              <option key={l.id} value={l.id}>
                {`Bail ${l.id.slice(0, 8)} · ${formatDate(l.startDate)} → ${
                  l.endDate ? formatDate(l.endDate) : 'sans terme'
                }`}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="alert alert-error mb-3">
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="alert alert-success items-start mb-3">
            <div className="flex-1">
              <p className="font-medium mb-2">Analyse ({result.model})</p>
              <pre className="whitespace-pre-wrap text-sm font-sans">{result.analysis}</pre>
            </div>
          </div>
        )}

        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Fermer
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={!leaseId || analyzeMutation.isPending}
          >
            {analyzeMutation.isPending && <span className="loading loading-spinner loading-sm" />}
            Analyser
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

function EstimateRentModal({
  modalRef,
  onClose,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  onClose: () => void
}): React.ReactElement {
  const [propertyId, setPropertyId] = useState('')
  const [result, setResult] = useState<EstimationResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const propertiesQuery = useQuery({
    queryKey: ['properties'],
    queryFn: () => unwrap(api.get<Property[]>('/api/v1/properties')),
  })

  const estimateMutation = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.post<EstimationResult>(`/api/v1/ai/estimate-rent/${id}`)),
    onSuccess: (data) => {
      setResult(data)
      setError(null)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Erreur lors de l'estimation")
      setResult(null)
    },
  })

  const reset = (): void => {
    setPropertyId('')
    setResult(null)
    setError(null)
  }

  const handleClose = (): void => {
    reset()
    onClose()
  }

  const handleSubmit = (): void => {
    if (!propertyId) return
    estimateMutation.mutate(propertyId)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-4">Estimer le loyer d'un bien</h3>

        <div className="form-control mb-4">
          <label className="label" htmlFor="estimate-property-select">
            <span className="label-text">Bien à estimer</span>
          </label>
          <select
            id="estimate-property-select"
            className="select select-bordered w-full"
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            disabled={propertiesQuery.isLoading || estimateMutation.isPending}
          >
            <option value="">— Sélectionnez un bien —</option>
            {(propertiesQuery.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {`${p.name} · ${p.city}`}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="alert alert-error mb-3">
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="alert alert-success items-start mb-3">
            <div className="flex-1">
              <p className="font-medium mb-2">Estimation ({result.model})</p>
              <pre className="whitespace-pre-wrap text-sm font-sans">{result.estimation}</pre>
            </div>
          </div>
        )}

        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Fermer
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={!propertyId || estimateMutation.isPending}
          >
            {estimateMutation.isPending && <span className="loading loading-spinner loading-sm" />}
            Estimer
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}

const draftLetterSchema = z.object({
  letterType: z.enum(LETTER_TYPES),
  leaseId: z.string().optional(),
  details: z
    .string()
    .min(1, 'Veuillez préciser les détails')
    .max(4000, 'Détails trop longs (max 4000 caractères)'),
})

type DraftLetterFormInput = z.input<typeof draftLetterSchema>
type DraftLetterFormOutput = z.output<typeof draftLetterSchema>

function DraftLetterModal({
  modalRef,
  onClose,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
  onClose: () => void
}): React.ReactElement {
  const [result, setResult] = useState<LetterResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const leasesQuery = useQuery({
    queryKey: ['leases'],
    queryFn: () => unwrap(api.get<Lease[]>('/api/v1/leases')),
  })

  const { register, handleSubmit, reset, formState } = useForm<
    DraftLetterFormInput,
    unknown,
    DraftLetterFormOutput
  >({
    resolver: zodResolver(draftLetterSchema),
    defaultValues: { letterType: 'relance_loyer', leaseId: '', details: '' },
  })

  const draftMutation = useMutation({
    mutationFn: (values: DraftLetterFormOutput) =>
      unwrap(
        api.post<LetterResult>('/api/v1/ai/draft-letter', {
          letterType: values.letterType,
          details: values.details,
          ...(values.leaseId ? { leaseId: values.leaseId } : {}),
        }),
      ),
    onSuccess: (data) => {
      setResult(data)
      setError(null)
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Erreur lors de la rédaction')
      setResult(null)
    },
  })

  const handleClose = (): void => {
    reset({ letterType: 'relance_loyer', leaseId: '', details: '' })
    setResult(null)
    setError(null)
    setCopied(false)
    onClose()
  }

  const handleCopy = async (): Promise<void> => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.letter)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Impossible de copier dans le presse-papiers')
    }
  }

  const onSubmit: SubmitHandler<DraftLetterFormOutput> = (values) => {
    setError(null)
    setResult(null)
    setCopied(false)
    draftMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-3xl">
        <h3 className="font-bold text-lg mb-4">Rédiger une lettre</h3>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="letter-type">
                <span className="label-text">Type de lettre</span>
              </label>
              <select
                id="letter-type"
                className="select select-bordered w-full"
                {...register('letterType')}
              >
                {LETTER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {LETTER_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="letter-lease">
                <span className="label-text">Bail concerné (optionnel)</span>
              </label>
              <select
                id="letter-lease"
                className="select select-bordered w-full"
                {...register('leaseId')}
                disabled={leasesQuery.isLoading}
              >
                <option value="">— Aucun —</option>
                {(leasesQuery.data ?? []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {`Bail ${l.id.slice(0, 8)} · ${formatDate(l.startDate)}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="letter-details">
              <span className="label-text">Détails / éléments à inclure</span>
            </label>
            <textarea
              id="letter-details"
              className="textarea textarea-bordered w-full min-h-24"
              placeholder="Décrivez le contexte, les montants, dates et autres éléments à intégrer dans la lettre."
              {...register('details')}
            />
            {formState.errors.details && (
              <span className="text-xs text-error mt-1">{formState.errors.details.message}</span>
            )}
          </div>

          {error && (
            <div className="alert alert-error">
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="card bg-base-200 border border-base-300">
              <div className="card-body p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">Lettre générée ({result.model})</p>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopy}>
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        Copié
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copier
                      </>
                    )}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap text-sm font-sans bg-base-100 p-3 rounded mt-2 max-h-80 overflow-y-auto">
                  {result.letter}
                </pre>
              </div>
            </div>
          )}

          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={handleClose}>
              Fermer
            </button>
            <button type="submit" className="btn btn-primary" disabled={draftMutation.isPending}>
              {draftMutation.isPending && <span className="loading loading-spinner loading-sm" />}
              Rédiger
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}
