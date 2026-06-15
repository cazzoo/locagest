import {
  type AiConversation,
  type AiMessage,
  estimateCost,
  LETTER_TYPE_LABELS,
  LETTER_TYPES,
  type Lease,
  type Property,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Brain,
  Check,
  Copy,
  DollarSign,
  FileText,
  Lightbulb,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { Link } from 'react-router'
import remarkGfm from 'remark-gfm'
import { z } from 'zod'
import { API_BASE, api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

interface ConversationMessagesPayload {
  conversation: AiConversation
  messages: AiMessage[]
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

interface ActionConfirmResult {
  status: string
  toolName: string
  result?: Record<string, unknown>
}

interface UsageStats {
  totalTokens: number
  estimatedCostUsd: number
  messageCount: number
  model: string | null
  provider: string | null
}

const SUGGESTIONS = [
  'Quels loyers sont en retard ?',
  'Y a-t-il des révisions IRL à appliquer ?',
  'Résume la situation de mes baux actifs',
  'Rédige une relance de loyer',
  'Quels documents expirent bientôt ?',
  'Donne-moi un résumé financier',
  'Liste mes locataires et leurs coordonnées',
  'Quel est le statut de mes paiements ?',
]

function formatTokenCount(n: number): string {
  if (n < 1_000) return String(n)
  if (n < 1_000_000) return `${(n / 1_000).toFixed(1)}k`
  return `${(n / 1_000_000).toFixed(2)}M`
}

function formatCost(usd: number): string {
  if (usd < 0.01) return '<$0.01'
  return `$${usd.toFixed(2)}`
}

export function AiAssistantPage(): React.ReactElement {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [view, setView] = useState<'chat' | 'tax'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#/ai?tab=tax' ? 'tax' : 'chat',
  )

  return (
    <div className="space-y-4">
      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab ${view === 'chat' ? 'tab-active' : ''}`}
          onClick={() => setView('chat')}
        >
          <Brain className="w-4 h-4 inline mr-1" />
          Conversation
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${view === 'tax' ? 'tab-active' : ''}`}
          onClick={() => setView('tax')}
        >
          <Lightbulb className="w-4 h-4 inline mr-1" />
          Propositions fiscales
        </button>
      </div>

      {view === 'tax' ? (
        <TaxProposalsView />
      ) : (
        <div className="flex h-[calc(100vh-10rem)] -mx-4 md:-mx-6 overflow-hidden">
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
      )}
    </div>
  )
}

function EmptyChatState(): React.ReactElement {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-4">
      <Brain className="w-16 h-16 text-base-content/30" />
      <h2 className="text-xl font-semibold">Assistant IA LocaGest</h2>
      <p className="text-base-content/60 max-w-md">
        Votre assistant connaît votre portefeuille, vos baux et locataires. Posez-lui une question
        ou demandez-lui une action.
      </p>
      <p className="text-xs text-base-content/40 mt-1">
        Cliquez sur une suggestion pour lancer une conversation
      </p>
      <div className="flex flex-wrap justify-center gap-2 max-w-lg mt-2">
        {SUGGESTIONS.map((suggestion) => (
          <SuggestionPill key={suggestion} text={suggestion} />
        ))}
      </div>
    </div>
  )
}

function SuggestionPill({ text }: { text: string }): React.ReactElement {
  const queryClient = useQueryClient()

  const handleClick = async (): Promise<void> => {
    const created = await unwrap(api.post<AiConversation>('/api/v1/ai/conversations', {}))
    queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })

    const apiBase = API_BASE
    await fetch(`${apiBase}/api/v1/ai/chat/stream`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: created.id, message: text }),
    })
    queryClient.invalidateQueries({ queryKey: ['ai-conversation', created.id] })
    queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
    queryClient.invalidateQueries({ queryKey: ['ai-usage'] })

    window.location.hash = `#/ai`
    queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
  }

  return (
    <button
      type="button"
      className="badge badge-outline badge-lg text-xs opacity-60 hover:opacity-100 hover:bg-primary hover:text-primary-content transition-opacity cursor-pointer"
      onClick={handleClick}
    >
      {text}
    </button>
  )
}

interface TaxProposal {
  id: string
  year: number
  ownerId: string | null
  type:
    | 'regime_change'
    | 'missing_deduction'
    | 'charge_category'
    | 'sci_optimization'
    | 'ai_insight'
  priority: 'high' | 'medium' | 'low'
  title: string
  description: string
  potentialSaving: number
  status: 'active' | 'snoozed' | 'ignored' | 'approved'
  snoozedUntilYear: number | null
  actionType: string | null
  actionPayload: string | null
  dismissedAt: string | null
  dismissedBy: string | null
  createdAt: string
  updatedAt: string
}

const PROPOSAL_PRIORITY_BADGE: Record<string, string> = {
  high: 'badge-error',
  medium: 'badge-warning',
  low: 'badge-ghost',
}

const PROPOSAL_PRIORITY_LABEL: Record<string, string> = {
  high: 'Prioritaire',
  medium: 'Suggestion',
  low: 'Info',
}

const PROPOSAL_PRIORITY_BORDER: Record<string, string> = {
  high: 'border-l-error',
  medium: 'border-l-warning',
  low: 'border-l-info',
}

function TaxProposalsView(): React.ReactElement {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<'active' | 'snoozed' | 'ignored'>('active')
  const year = new Date().getFullYear() - 1

  const proposalsQuery = useQuery({
    queryKey: ['ai-tax-proposals', year, statusFilter],
    queryFn: () =>
      unwrap(api.get<TaxProposal[]>(`/api/v1/tax/proposals?year=${year}&status=${statusFilter}`)),
  })

  const ignoreMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.post(`/api/v1/tax/proposals/${id}/ignore`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ai-tax-proposals'] }),
  })

  const restoreMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.post(`/api/v1/tax/proposals/${id}/restore`)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ai-tax-proposals'] }),
  })

  const proposals = proposalsQuery.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-warning" />
            Propositions fiscales
          </h1>
          <p className="text-sm text-base-content/60">
            Optimisation fiscale pour l'exercice {year}
          </p>
        </div>
        <Link to="/tax" className="btn btn-outline btn-sm">
          Vue détaillée
        </Link>
      </div>

      <div role="tablist" className="tabs tabs-sm tabs-boxed">
        {(['active', 'snoozed', 'ignored'] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            className={`tab ${statusFilter === s ? 'tab-active' : ''}`}
            onClick={() => setStatusFilter(s)}
          >
            {s === 'active' && 'Actives'}
            {s === 'snoozed' && 'Reportées'}
            {s === 'ignored' && 'Ignorées'}
          </button>
        ))}
      </div>

      {proposalsQuery.isLoading && (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner" />
        </div>
      )}

      {!proposalsQuery.isLoading && proposals.length === 0 && (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body items-center text-center py-12">
            <Lightbulb className="w-12 h-12 text-base-content/30" />
            <p className="text-base-content/60">Aucune proposition {statusFilter}.</p>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {proposals.map((p) => (
          <div
            key={p.id}
            className={`card bg-base-100 border border-base-300 border-l-4 ${PROPOSAL_PRIORITY_BORDER[p.priority]}`}
          >
            <div className="card-body p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{p.title}</span>
                    <span className={`badge badge-xs ${PROPOSAL_PRIORITY_BADGE[p.priority]}`}>
                      {PROPOSAL_PRIORITY_LABEL[p.priority]}
                    </span>
                  </div>
                  <p className="text-sm text-base-content/70 mt-1">{p.description}</p>
                  {p.potentialSaving > 0 && (
                    <p className="text-xs text-success mt-1 font-medium">
                      Économie potentielle : {formatCurrency(p.potentialSaving)}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {statusFilter === 'active' && (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => ignoreMutation.mutate(p.id)}
                      disabled={ignoreMutation.isPending}
                    >
                      <X className="w-3 h-3" />
                      Ignorer
                    </button>
                  )}
                  {(statusFilter === 'snoozed' || statusFilter === 'ignored') && (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => restoreMutation.mutate(p.id)}
                      disabled={restoreMutation.isPending}
                    >
                      Restaurer
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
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
  const deleteModalRef = useRef<HTMLDialogElement>(null)
  const [toDelete, setToDelete] = useState<AiConversation | null>(null)

  const conversationsQuery = useQuery({
    queryKey: ['ai-conversations'],
    queryFn: () => unwrap(api.get<AiConversation[]>('/api/v1/ai/conversations')),
  })

  const createMutation = useMutation({
    mutationFn: () => unwrap(api.post<AiConversation>('/api/v1/ai/conversations', {})),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
      onSelect(created.id)
    },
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

  const conversations = conversationsQuery.data ?? []

  return (
    <aside className="w-72 shrink-0 bg-base-200 border-r border-base-300 flex flex-col">
      <div className="p-3 border-b border-base-300">
        <button
          type="button"
          className="btn btn-primary btn-sm w-full"
          onClick={() => createMutation.mutate()}
          disabled={createMutation.isPending}
        >
          <Plus className="w-4 h-4" />
          Nouvelle conversation
        </button>
      </div>

      {conversationsQuery.isLoading ? (
        <div className="flex-1 flex justify-center items-center">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      ) : conversations.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-4 gap-2">
          <MessageSquare className="w-8 h-8 text-base-content/30" />
          <p className="text-sm text-base-content/60">Aucune conversation</p>
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map((c) => (
            <li key={c.id}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelect(c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelect(c.id)
                }}
                className={`group w-full text-left rounded-lg px-3 py-2 transition-colors cursor-pointer ${
                  c.id === selectedId
                    ? 'bg-primary text-primary-content'
                    : 'bg-transparent hover:bg-base-300 text-base-content'
                }`}
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{c.title ?? 'Sans titre'}</p>
                    <span
                      className={`text-xs ${
                        c.id === selectedId ? 'text-primary-content/70' : 'text-base-content/50'
                      }`}
                    >
                      {formatDate(c.updatedAt)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`opacity-0 group-hover:opacity-100 transition-opacity btn btn-ghost btn-xs btn-square ${
                      c.id === selectedId
                        ? 'text-primary-content hover:bg-primary-focus'
                        : 'text-error'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setToDelete(c)
                      deleteModalRef.current?.showModal()
                    }}
                    aria-label="Supprimer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <UsageFooter />

      <dialog ref={deleteModalRef} className="modal">
        <div className="modal-box">
          <h3 className="font-bold text-lg mb-2">Supprimer la conversation</h3>
          <p className="text-sm text-base-content/70">
            La conversation « {toDelete?.title ?? 'Sans titre'} » et tous ses messages seront
            définitivement supprimés.
          </p>
          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                deleteModalRef.current?.close()
                setToDelete(null)
              }}
              disabled={deleteMutation.isPending}
            >
              Annuler
            </button>
            <button
              type="button"
              className="btn btn-error"
              onClick={() => toDelete && deleteMutation.mutate(toDelete.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && <span className="loading loading-spinner loading-sm" />}
              Supprimer
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit">close</button>
        </form>
      </dialog>
    </aside>
  )
}

function UsageFooter(): React.ReactElement | null {
  const { data } = useQuery({
    queryKey: ['ai-usage'],
    queryFn: () => unwrap(api.get<UsageStats>('/api/v1/ai/usage')),
    staleTime: 30_000,
  })

  if (!data) return null

  return (
    <div className="border-t border-base-300 p-3 mt-auto">
      <div className="flex items-center gap-2 text-xs text-base-content/60">
        <DollarSign className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate font-medium">{data.model ?? '—'}</span>
      </div>
      <div className="flex items-center justify-between mt-1 text-xs text-base-content/50">
        <span>
          {formatTokenCount(data.totalTokens)} tokens · {data.messageCount} messages
        </span>
        <span>{formatCost(data.estimatedCostUsd)}</span>
      </div>
    </div>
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
  const [streamingText, setStreamingText] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const conversationQuery = useQuery({
    queryKey: ['ai-conversation', conversationId],
    queryFn: () =>
      unwrap(api.get<ConversationMessagesPayload>(`/api/v1/ai/conversations/${conversationId}`)),
  })

  const messages = conversationQuery.data?.messages ?? []
  const conv = conversationQuery.data?.conversation ?? null

  const _scrollTarget = messages.length + (streamingText ? 1 : 0)
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [])

  useEffect(() => {
    if (conversationQuery.isError) onConversationDeleted()
  }, [conversationQuery.isError, onConversationDeleted])

  const submit = async (overrideMessage?: string): Promise<void> => {
    const message = (overrideMessage ?? draft).trim()
    if (!message || isStreaming) return
    setSendError(null)
    setDraft('')
    setIsStreaming(true)
    setStreamingText('')

    abortRef.current = new AbortController()

    try {
      const apiBase = API_BASE
      const res = await fetch(`${apiBase}/api/v1/ai/chat/stream`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId, message }),
        signal: abortRef.current.signal,
      })

      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(
          (body as { error?: { message?: string } })?.error?.message ?? `Erreur ${res.status}`,
        )
      }

      const reader = res.body?.getReader()
      if (!reader) throw new Error('Pas de stream')

      const decoder = new TextDecoder()
      let accumulated = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        accumulated += decoder.decode(value, { stream: true })
        setStreamingText(accumulated)
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setSendError(err instanceof Error ? err.message : "Erreur lors de l'envoi")
      }
    } finally {
      setIsStreaming(false)
      setStreamingText(null)
      abortRef.current = null
      queryClient.invalidateQueries({ queryKey: ['ai-conversation', conversationId] })
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
      queryClient.invalidateQueries({ queryKey: ['ai-usage'] })
    }
  }

  const threadSuggestions = [
    'Quels loyers sont en retard ?',
    'Résume mes baux actifs',
    'Y a-t-il des révisions IRL ?',
    'Donne-moi un résumé financier',
  ]

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="border-b border-base-300 p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold truncate">{conv?.title ?? 'Sans titre'}</h2>
          <p className="text-xs text-base-content/60">Assistant LocaGest</p>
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
              Erreur :{' '}
              {conversationQuery.error instanceof Error
                ? conversationQuery.error.message
                : 'inconnue'}
            </span>
          </div>
        ) : (
          <MessagesList
            messages={messages}
            streamingText={streamingText}
            isStreaming={isStreaming}
            suggestions={messages.length === 0 ? threadSuggestions : []}
            onSuggestion={(text) => submit(text)}
          />
        )}
        <div ref={bottomRef} />
      </div>

      {sendError && (
        <div className="alert alert-error mx-4 mb-2">
          <span>{sendError}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSendError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <Composer
        value={draft}
        onChange={setDraft}
        onSubmit={() => submit()}
        isPending={isStreaming}
      />
    </div>
  )
}

function MessagesList({
  messages,
  streamingText,
  isStreaming,
  suggestions,
  onSuggestion,
}: {
  messages: AiMessage[]
  streamingText: string | null
  isStreaming: boolean
  suggestions: string[]
  onSuggestion: (text: string) => void
}): React.ReactElement {
  if (messages.length === 0 && !streamingText) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center text-base-content/60 gap-4">
        <Sparkles className="w-10 h-10 text-base-content/30" />
        <p>Posez votre première question pour commencer.</p>
        <div className="flex flex-wrap justify-center gap-2 max-w-md">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="badge badge-outline badge-lg text-xs opacity-60 hover:opacity-100 hover:bg-primary hover:text-primary-content transition-all cursor-pointer"
              onClick={() => onSuggestion(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2 max-w-3xl mx-auto">
      {messages.map((m) => (
        <MessageBubble key={m.id} message={m} />
      ))}
      {streamingText && (
        <div className="chat chat-start">
          <div className="chat-bubble bg-base-200 text-base-content prose prose-sm max-w-none">
            <Markdown remarkPlugins={[remarkGfm]}>{streamingText}</Markdown>
            {isStreaming && <span className="loading loading-dots loading-sm ml-1" />}
          </div>
        </div>
      )}
      {isStreaming && !streamingText && (
        <div className="chat chat-start">
          <div className="chat-bubble bg-base-200 text-base-content">
            <span className="loading loading-dots loading-sm" />
          </div>
        </div>
      )}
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
  const tokens = message.tokensUsed
  const model = message.model

  return (
    <div className={`chat ${isUser ? 'chat-end' : 'chat-start'}`}>
      <div
        className={`chat-bubble max-w-none ${
          isUser
            ? 'chat-bubble-primary whitespace-pre-wrap'
            : 'bg-base-200 text-base-content prose prose-sm'
        }`}
      >
        {isUser ? (
          message.content
        ) : (
          <Markdown remarkPlugins={[remarkGfm]}>{message.content}</Markdown>
        )}
      </div>
      {!isUser && (model || tokens) && (
        <div className="chat-footer flex items-center gap-3 text-xs opacity-50 mt-1">
          {model && <span>{model}</span>}
          {tokens != null && (
            <span>
              {formatTokenCount(tokens)} tokens · {formatCost(estimateCost(tokens, model ?? ''))}
            </span>
          )}
        </div>
      )}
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

  const handleClose = (): void => {
    setLeaseId('')
    setResult(null)
    setError(null)
    onClose()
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
                {l.leaseRef ?? l.id.slice(0, 8)} · {formatDate(l.startDate)} →
                {l.endDate ? ` ${formatDate(l.endDate)}` : ' sans terme'}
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
              <div className="whitespace-pre-wrap text-sm font-sans prose prose-sm max-w-none">
                <Markdown remarkPlugins={[remarkGfm]}>{result.analysis}</Markdown>
              </div>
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
            onClick={() => leaseId && analyzeMutation.mutate(leaseId)}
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

  const handleClose = (): void => {
    setPropertyId('')
    setResult(null)
    setError(null)
    onClose()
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
                {p.name} · {p.city}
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
              <div className="whitespace-pre-wrap text-sm font-sans prose prose-sm max-w-none">
                <Markdown remarkPlugins={[remarkGfm]}>{result.estimation}</Markdown>
              </div>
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
            onClick={() => propertyId && estimateMutation.mutate(propertyId)}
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

  const _formRef = useRef<HTMLFormElement>(null)
  const [formState, setFormState] = useState<{
    letterType: string
    leaseId: string
    details: string
    errors: { details?: string }
  }>({
    letterType: 'relance_loyer',
    leaseId: '',
    details: '',
    errors: {},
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
    setFormState({ letterType: 'relance_loyer', leaseId: '', details: '', errors: {} })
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

  const handleSubmit = (): void => {
    if (!formState.details.trim()) {
      setFormState((s) => ({ ...s, errors: { details: 'Veuillez préciser les détails' } }))
      return
    }
    setError(null)
    setResult(null)
    setCopied(false)
    draftMutation.mutate({
      letterType: formState.letterType as DraftLetterFormOutput['letterType'],
      leaseId: formState.leaseId || undefined,
      details: formState.details,
    })
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-3xl">
        <h3 className="font-bold text-lg mb-4">Rédiger une lettre</h3>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="letter-type">
                <span className="label-text">Type de lettre</span>
              </label>
              <select
                id="letter-type"
                className="select select-bordered w-full"
                value={formState.letterType}
                onChange={(e) => setFormState((s) => ({ ...s, letterType: e.target.value }))}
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
                value={formState.leaseId}
                onChange={(e) => setFormState((s) => ({ ...s, leaseId: e.target.value }))}
                disabled={leasesQuery.isLoading}
              >
                <option value="">— Aucun —</option>
                {(leasesQuery.data ?? []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.leaseRef ?? l.id.slice(0, 8)} · {formatDate(l.startDate)}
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
              value={formState.details}
              onChange={(e) => setFormState((s) => ({ ...s, details: e.target.value, errors: {} }))}
            />
            {formState.errors.details && (
              <span className="text-xs text-error mt-1">{formState.errors.details}</span>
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
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={draftMutation.isPending}
            >
              {draftMutation.isPending && <span className="loading loading-spinner loading-sm" />}
              Rédiger
            </button>
          </div>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">close</button>
      </form>
    </dialog>
  )
}
