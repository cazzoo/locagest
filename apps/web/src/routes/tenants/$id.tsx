import { zodResolver } from '@hookform/resolvers/zod'
import { type Tenant, tenantUpdateSchema } from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, FileText, Mail, MailCheck, Send, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import type { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency, formatDate } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'
import { GuarantorBadge } from './index.tsx'

type TenantUpdateFormInput = z.input<typeof tenantUpdateSchema>
type TenantUpdateFormOutput = z.output<typeof tenantUpdateSchema>

type TabKey = 'info' | 'guarantor' | 'emails' | 'letters'

function _toDateInputValue(value: Date | string | null | undefined): string {
  if (value == null) return ''
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

export function TenantDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const [activeTab, setActiveTab] = useState<TabKey>('info')

  const tenantQuery = useQuery({
    queryKey: ['tenants', id],
    queryFn: () => unwrap(api.get<Tenant>(`/api/v1/tenants/${id}`)),
    enabled: typeof id === 'string' && id.length > 0,
  })

  if (tenantQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (tenantQuery.isError || !tenantQuery.data) {
    return (
      <div className="space-y-4">
        <Link to="/tenants" className="btn btn-ghost btn-sm">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Link>
        <div className="alert alert-error">
          <span>
            {tenantQuery.error instanceof Error
              ? tenantQuery.error.message
              : 'Locataire introuvable'}
          </span>
        </div>
      </div>
    )
  }

  const tenant = tenantQuery.data

  return (
    <div className="space-y-6">
      <div className="breadcrumbs text-sm">
        <ul>
          <li>
            <Link to="/tenants" className="link link-hover">
              Locataires
            </Link>
          </li>
          <li className="text-base-content/60">
            {tenant.firstName} {tenant.lastName}
          </li>
        </ul>
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            {tenant.firstName} {tenant.lastName}
            <GuarantorBadge hasGuarantor={Boolean(tenant.guarantorName)} />
          </h1>
          <p className="text-sm text-base-content/60">{tenant.email}</p>
        </div>
        <DeleteTenantButton tenantId={tenant.id} />
      </div>

      <TenantStats tenant={tenant} />

      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'info' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('info')}
        >
          Informations
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'guarantor' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('guarantor')}
        >
          Garant
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'emails' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('emails')}
        >
          Emails
        </button>
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'letters' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('letters')}
        >
          <FileText className="w-4 h-4 inline mr-1" />
          Courrier
        </button>
      </div>

      {activeTab === 'info' && <TenantInfoTab tenant={tenant} />}
      {activeTab === 'guarantor' && <TenantGuarantorTab tenant={tenant} />}
      {activeTab === 'emails' && (
        <TenantEmailsTab tenantId={tenant.id} tenantEmail={tenant.email} />
      )}
      {activeTab === 'letters' && <TenantLettersTab tenantId={tenant.id} />}
    </div>
  )
}

function TenantStats({ tenant }: { tenant: Tenant }): React.ReactElement {
  return (
    <div className="stats shadow w-full">
      <div className="stat">
        <div className="stat-title">Revenu annuel</div>
        <div className="stat-value text-primary text-2xl">
          {formatCurrency(tenant.annualIncome)}
        </div>
      </div>
      <div className="stat">
        <div className="stat-title">Employeur</div>
        <div className="stat-value text-base">{tenant.employer ?? '—'}</div>
      </div>
      <div className="stat">
        <div className="stat-title">Nationalité</div>
        <div className="stat-value text-base">{tenant.nationality ?? '—'}</div>
      </div>
      <div className="stat">
        <div className="stat-title">Garant</div>
        <div className="stat-value text-secondary text-2xl">
          {tenant.guarantorName ? 'Oui' : 'Non'}
        </div>
      </div>
    </div>
  )
}

function TenantInfoTab({ tenant }: { tenant: Tenant }): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<TenantUpdateFormInput, unknown, TenantUpdateFormOutput>({
    resolver: zodResolver(tenantUpdateSchema),
    defaultValues: {
      firstName: tenant.firstName,
      lastName: tenant.lastName,
      email: tenant.email,
      phone: tenant.phone ?? '',
      birthDate: tenant.birthDate ?? undefined,
      nationality: tenant.nationality ?? '',
      address: tenant.address ?? '',
      employer: tenant.employer ?? '',
      annualIncome: tenant.annualIncome != null ? tenant.annualIncome / 100 : undefined,
      notes: tenant.notes ?? '',
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (input: TenantUpdateFormOutput) =>
      unwrap(api.put<Tenant>(`/api/v1/tenants/${tenant.id}`, input)),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      queryClient.invalidateQueries({ queryKey: ['tenants', tenant.id] })
      reset({
        firstName: updated.firstName,
        lastName: updated.lastName,
        email: updated.email,
        phone: updated.phone ?? '',
        birthDate: updated.birthDate ?? undefined,
        nationality: updated.nationality ?? '',
        address: updated.address ?? '',
        employer: updated.employer ?? '',
        annualIncome: updated.annualIncome != null ? updated.annualIncome / 100 : undefined,
        notes: updated.notes ?? '',
      })
    },
  })

  const onSubmit: SubmitHandler<TenantUpdateFormOutput> = (values) => {
    updateMutation.mutate(values)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body space-y-4">
          {updateMutation.isError && (
            <div className="alert alert-error">
              <span>
                {updateMutation.error instanceof Error
                  ? updateMutation.error.message
                  : 'Erreur lors de la mise à jour'}
              </span>
            </div>
          )}
          {updateMutation.isSuccess && !isDirty && (
            <div className="alert alert-success">
              <span>Locataire mis à jour</span>
            </div>
          )}

          <h2 className="font-semibold">Identité</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="t-firstName">
                <span className="label-text">Prénom</span>
              </label>
              <input
                id="t-firstName"
                type="text"
                className="input input-bordered w-full"
                {...register('firstName')}
              />
              {errors.firstName && (
                <span className="label-text-alt text-error mt-1">{errors.firstName.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="t-lastName">
                <span className="label-text">Nom</span>
              </label>
              <input
                id="t-lastName"
                type="text"
                className="input input-bordered w-full"
                {...register('lastName')}
              />
              {errors.lastName && (
                <span className="label-text-alt text-error mt-1">{errors.lastName.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="t-birthDate">
                <span className="label-text">Date de naissance</span>
              </label>
              <input
                id="t-birthDate"
                type="date"
                className="input input-bordered w-full"
                {...register('birthDate', {
                  setValueAs: (v: string) => (v === '' ? undefined : new Date(`${v}T00:00:00`)),
                })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="t-nationality">
                <span className="label-text">Nationalité</span>
              </label>
              <input
                id="t-nationality"
                type="text"
                className="input input-bordered w-full"
                {...register('nationality')}
              />
            </div>
          </div>

          <div className="divider my-0" />
          <h2 className="font-semibold">Contact</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="t-email">
                <span className="label-text">Email</span>
              </label>
              <input
                id="t-email"
                type="email"
                className="input input-bordered w-full"
                {...register('email')}
              />
              {errors.email && (
                <span className="label-text-alt text-error mt-1">{errors.email.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="t-phone">
                <span className="label-text">Téléphone</span>
              </label>
              <input
                id="t-phone"
                type="tel"
                className="input input-bordered w-full"
                {...register('phone')}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="t-address">
                <span className="label-text">Adresse</span>
              </label>
              <input
                id="t-address"
                type="text"
                className="input input-bordered w-full"
                {...register('address')}
              />
            </div>
          </div>

          <div className="divider my-0" />
          <h2 className="font-semibold">Situation professionnelle</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="t-employer">
                <span className="label-text">Employeur</span>
              </label>
              <input
                id="t-employer"
                type="text"
                className="input input-bordered w-full"
                {...register('employer')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="t-annualIncome">
                <span className="label-text">Revenu annuel (€)</span>
              </label>
              <input
                id="t-annualIncome"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('annualIncome', {
                  setValueAs: (v: string) =>
                    v === '' || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) * 100),
                })}
              />
              {tenant.annualIncome != null && (
                <span className="label-text-alt text-base-content/60 mt-1">
                  Actuellement : {formatCurrency(tenant.annualIncome)}
                </span>
              )}
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="t-notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="t-notes"
                className="textarea textarea-bordered w-full"
                rows={4}
                {...register('notes')}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary" disabled={!isDirty || isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}

function TenantGuarantorTab({ tenant }: { tenant: Tenant }): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<TenantUpdateFormInput, unknown, TenantUpdateFormOutput>({
    resolver: zodResolver(tenantUpdateSchema),
    defaultValues: {
      guarantorName: tenant.guarantorName ?? '',
      guarantorEmail: tenant.guarantorEmail ?? '',
      guarantorPhone: tenant.guarantorPhone ?? '',
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (input: TenantUpdateFormOutput) =>
      unwrap(api.put<Tenant>(`/api/v1/tenants/${tenant.id}`, input)),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      queryClient.invalidateQueries({ queryKey: ['tenants', tenant.id] })
      reset({
        guarantorName: updated.guarantorName ?? '',
        guarantorEmail: updated.guarantorEmail ?? '',
        guarantorPhone: updated.guarantorPhone ?? '',
      })
    },
  })

  const onSubmit: SubmitHandler<TenantUpdateFormOutput> = (values) => {
    updateMutation.mutate({
      guarantorName: values.guarantorName,
      guarantorEmail: values.guarantorEmail,
      guarantorPhone: values.guarantorPhone,
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body space-y-4">
          {updateMutation.isError && (
            <div className="alert alert-error">
              <span>
                {updateMutation.error instanceof Error
                  ? updateMutation.error.message
                  : 'Erreur lors de la mise à jour'}
              </span>
            </div>
          )}
          {updateMutation.isSuccess && !isDirty && (
            <div className="alert alert-success">
              <span>Informations du garant mises à jour</span>
            </div>
          )}

          <div className="alert alert-info">
            <span>
              Un garant se porte caution pour le locataire et s'engage à payer les loyers impayés.
              Renseignez ses coordonnées ci-dessous.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="t-guarantorName">
                <span className="label-text">Nom du garant</span>
              </label>
              <input
                id="t-guarantorName"
                type="text"
                className="input input-bordered w-full"
                placeholder="Nom et prénom"
                {...register('guarantorName')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="t-guarantorEmail">
                <span className="label-text">Email du garant</span>
              </label>
              <input
                id="t-guarantorEmail"
                type="email"
                className="input input-bordered w-full"
                {...register('guarantorEmail')}
              />
              {errors.guarantorEmail && (
                <span className="label-text-alt text-error mt-1">
                  {errors.guarantorEmail.message}
                </span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="t-guarantorPhone">
                <span className="label-text">Téléphone du garant</span>
              </label>
              <input
                id="t-guarantorPhone"
                type="tel"
                className="input input-bordered w-full"
                {...register('guarantorPhone')}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary" disabled={!isDirty || isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}

function DeleteTenantButton({ tenantId }: { tenantId: string }): React.ReactElement {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async () => unwrap(api.delete<{ deleted: true }>(`/api/v1/tenants/${tenantId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      navigate('/tenants')
    },
  })

  return (
    <button
      type="button"
      className="btn btn-error btn-outline btn-sm"
      onClick={() => {
        if (window.confirm('Supprimer définitivement ce locataire ?')) {
          deleteMutation.mutate()
        }
      }}
      disabled={deleteMutation.isPending}
    >
      <Trash2 className="w-4 h-4" />
      Supprimer
    </button>
  )
}

interface EmailRecord {
  id: string
  tenantId: string
  leaseId: string | null
  subject: string
  body: string
  templateId: string | null
  status: 'sent' | 'delivered' | 'failed' | 'replied'
  fromEmail: string
  toEmail: string
  sentAt: string
  repliedAt: string | null
  createdAt: string
  updatedAt: string
}

interface TemplateInfo {
  id: string
  name: string
  category: string
  subject: string
  body: string
}

const STATUS_LABELS: Record<string, string> = {
  sent: 'Envoyé',
  delivered: 'Délivré',
  failed: 'Échoué',
  replied: 'Répondu',
}

const STATUS_BADGE: Record<string, string> = {
  sent: 'badge-info',
  delivered: 'badge-success',
  failed: 'badge-error',
  replied: 'badge-accent',
}

function TenantEmailsTab({
  tenantId,
  tenantEmail,
}: {
  tenantId: string
  tenantEmail: string
}): React.ReactElement {
  const queryClient = useQueryClient()
  const [showCompose, setShowCompose] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')

  const { data: emails = [], isLoading } = useQuery<EmailRecord[]>({
    queryKey: ['tenant-emails', tenantId],
    queryFn: () => unwrap(api.get<EmailRecord[]>(`/api/v1/tenant-emails?tenantId=${tenantId}`)),
  })

  const { data: templates = [] } = useQuery<TemplateInfo[]>({
    queryKey: ['email-templates'],
    queryFn: () => unwrap(api.get<TemplateInfo[]>('/api/v1/tenant-emails/templates')),
  })

  const { data: stats } = useQuery<{
    total: number
    sent: number
    replied: number
    failed: number
  }>({
    queryKey: ['tenant-email-stats', tenantId],
    queryFn: () =>
      unwrap(
        api.get<{ total: number; sent: number; replied: number; failed: number }>(
          `/api/v1/tenant-emails/stats?tenantId=${tenantId}`,
        ),
      ),
  })

  const sendMutation = useMutation({
    mutationFn: (input: { tenantId: string; subject: string; body: string; templateId?: string }) =>
      unwrap(api.post<EmailRecord>('/api/v1/tenant-emails', input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-emails', tenantId] })
      queryClient.invalidateQueries({ queryKey: ['tenant-email-stats', tenantId] })
      setShowCompose(false)
      setSubject('')
      setBody('')
      setSelectedTemplate('')
    },
  })

  const replyMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.post<EmailRecord>(`/api/v1/tenant-emails/${id}/reply`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-emails', tenantId] })
      queryClient.invalidateQueries({ queryKey: ['tenant-email-stats', tenantId] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => unwrap(api.delete(`/api/v1/tenant-emails/${id}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-emails', tenantId] })
      queryClient.invalidateQueries({ queryKey: ['tenant-email-stats', tenantId] })
    },
  })

  function handleTemplateChange(templateId: string): void {
    setSelectedTemplate(templateId)
    const tmpl = templates.find((t) => t.id === templateId)
    if (tmpl) {
      setSubject(tmpl.subject)
      setBody(tmpl.body)
    }
  }

  function handleSend(): void {
    if (!subject.trim() || !body.trim()) return
    sendMutation.mutate({
      tenantId,
      subject,
      body,
      templateId: selectedTemplate || undefined,
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-base-content/60">
          <Mail className="w-4 h-4" />
          <span>{tenantEmail}</span>
          {stats && stats.total > 0 && (
            <span className="text-base-content/40">
              ({stats.total} email{stats.total > 1 ? 's' : ''} · {stats.replied} réponse
              {stats.replied !== 1 ? 's' : ''})
            </span>
          )}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowCompose(!showCompose)}
        >
          <Plus className="w-4 h-4" />
          Nouvel email
        </button>
      </div>

      {sendMutation.isError && (
        <div className="alert alert-error alert-sm">
          <span>{(sendMutation.error as Error)?.message ?? "Erreur lors de l'envoi"}</span>
        </div>
      )}

      {showCompose && (
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body p-4 space-y-3">
            <select
              className="select select-bordered select-sm w-full"
              value={selectedTemplate}
              onChange={(e) => handleTemplateChange(e.target.value)}
            >
              <option value="">Rédiger librement</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
            <input
              type="text"
              className="input input-bordered input-sm w-full"
              placeholder="Sujet"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <textarea
              className="textarea textarea-bordered textarea-sm w-full"
              rows={8}
              placeholder="Contenu de l'email..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowCompose(false)}
              >
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!subject.trim() || !body.trim() || sendMutation.isPending}
                onClick={handleSend}
              >
                {sendMutation.isPending ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Envoyer
              </button>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-8">
          <span className="loading loading-spinner loading-md" />
        </div>
      ) : emails.length === 0 ? (
        <p className="text-center py-8 text-base-content/50">Aucun email envoyé à ce locataire</p>
      ) : (
        <div className="space-y-2">
          {emails.map((email) => (
            <div key={email.id} className="card bg-base-100 border border-base-300">
              <div className="card-body p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{email.subject}</span>
                    <span
                      className={`badge badge-xs ${STATUS_BADGE[email.status] ?? 'badge-ghost'}`}
                    >
                      {STATUS_LABELS[email.status] ?? email.status}
                    </span>
                  </div>
                  <span className="text-xs text-base-content/50">{formatDate(email.sentAt)}</span>
                </div>
                <p className="text-sm text-base-content/70 line-clamp-2 whitespace-pre-wrap">
                  {email.body}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  {email.status !== 'replied' && email.status !== 'failed' && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => replyMutation.mutate(email.id)}
                      disabled={replyMutation.isPending}
                    >
                      <MailCheck className="w-3 h-3" />
                      Marquer comme répondu
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs text-error"
                    onClick={() => {
                      if (window.confirm('Supprimer cet email ?')) {
                        deleteMutation.mutate(email.id)
                      }
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function TenantLettersTab({ tenantId }: { tenantId: string }): React.ReactElement {
  interface LetterItem {
    id: string
    type: string
    subject: string
    status: string
    createdAt: string
    sentAt: string | null
  }

  const TYPE_LABELS: Record<string, string> = {
    rent_reminder: 'Relance de loyer',
    formal_notice: 'Mise en demeure',
    lease_termination: 'Congé',
    quitus: 'Quitus',
    quittance: 'Quittance',
    rent_receipt: 'Reçu de loyer',
    lease_renewal: 'Renouvellement',
    inventory_notice: 'État des lieux',
    other: 'Autre',
  }

  const STATUS_LABELS: Record<string, string> = {
    draft: 'Brouillon',
    sent: 'Envoyée',
    acknowledged: 'Accusé de réception',
    cancelled: 'Annulée',
  }

  const STATUS_BADGES: Record<string, string> = {
    draft: 'badge-ghost',
    sent: 'badge-info',
    acknowledged: 'badge-success',
    cancelled: 'badge-error',
  }

  const { data: letters = [], isLoading } = useQuery({
    queryKey: ['tenant-letters', tenantId],
    queryFn: () => unwrap(api.get<LetterItem[]>(`/api/v1/letters?tenantId=${tenantId}`)),
  })

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Courrier ({letters.length})
          </h3>
          <Link to={`/letters?tenantId=${tenantId}`} className="btn btn-ghost btn-sm">
            Voir dans Correspondance
          </Link>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <span className="loading loading-spinner" />
          </div>
        ) : letters.length === 0 ? (
          <p className="text-center text-base-content/60 py-8">
            Aucune correspondance envoyée à ce locataire.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Sujet</th>
                  <th>Date</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {letters.map((letter) => (
                  <tr key={letter.id}>
                    <td>
                      <span className="badge badge-ghost badge-sm">
                        {TYPE_LABELS[letter.type] ?? letter.type}
                      </span>
                    </td>
                    <td>{letter.subject}</td>
                    <td className="text-xs text-base-content/60">
                      {letter.sentAt ? formatDate(letter.sentAt) : formatDate(letter.createdAt)}
                    </td>
                    <td>
                      <span
                        className={`badge badge-sm ${STATUS_BADGES[letter.status] ?? 'badge-ghost'}`}
                      >
                        {STATUS_LABELS[letter.status] ?? letter.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
