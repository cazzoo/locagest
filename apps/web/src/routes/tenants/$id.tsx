import { zodResolver } from '@hookform/resolvers/zod'
import { type Tenant, tenantUpdateSchema } from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import type { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'
import { GuarantorBadge } from './index.tsx'

type TenantUpdateFormInput = z.input<typeof tenantUpdateSchema>
type TenantUpdateFormOutput = z.output<typeof tenantUpdateSchema>

type TabKey = 'info' | 'guarantor'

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
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/tenants" className="btn btn-ghost btn-sm btn-square">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-3">
              {tenant.firstName} {tenant.lastName}
              <GuarantorBadge hasGuarantor={Boolean(tenant.guarantorName)} />
            </h1>
            <p className="text-sm text-base-content/60">{tenant.email}</p>
          </div>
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
      </div>

      {activeTab === 'info' && <TenantInfoTab tenant={tenant} />}
      {activeTab === 'guarantor' && <TenantGuarantorTab tenant={tenant} />}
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
