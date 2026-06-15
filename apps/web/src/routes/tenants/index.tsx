import { zodResolver } from '@hookform/resolvers/zod'
import { type Tenant, tenantCreateSchema } from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Mail, Plus, ShieldCheck, UserCircle } from 'lucide-react'
import { useRef } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'

type TenantCreateFormInput = z.input<typeof tenantCreateSchema>
type TenantCreateFormOutput = z.output<typeof tenantCreateSchema>

export function TenantListPage(): React.ReactElement {
  const modalRef = useRef<HTMLDialogElement>(null)
  const tenantsQuery = useQuery({
    queryKey: ['tenants'],
    queryFn: () => unwrap(api.get<Tenant[]>('/api/v1/tenants')),
  })

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Locataires</h1>
          <p className="text-sm text-base-content/60">Gérez vos locataires et leurs garants</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => modalRef.current?.showModal()}
        >
          <Plus className="w-4 h-4" />
          Nouveau locataire
        </button>
      </header>

      <TenantListContent query={tenantsQuery} />

      <CreateTenantModal modalRef={modalRef} />
    </div>
  )
}

function TenantListContent({
  query,
}: {
  query: ReturnType<typeof useQuery<Tenant[]>>
}): React.ReactElement {
  if (query.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="alert alert-error">
        <span>
          Erreur lors du chargement des locataires :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const tenants = query.data ?? []

  if (tenants.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <UserCircle className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucun locataire</h2>
          <p className="text-base-content/60">Commencez par enregistrer votre premier locataire.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="overflow-x-auto">
        <table className="table table-zebra">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Email</th>
              <th>Téléphone</th>
              <th>Employeur</th>
              <th>Revenu annuel</th>
              <th>Garant</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {tenants.map((tenant) => (
              <tr key={tenant.id} className="hover">
                <td className="font-medium">
                  {tenant.firstName} {tenant.lastName}
                </td>
                <td>{tenant.email}</td>
                <td>{tenant.phone ?? '—'}</td>
                <td>{tenant.employer ?? '—'}</td>
                <td>{formatCurrency(tenant.annualIncome)}</td>
                <td>
                  <GuarantorBadge hasGuarantor={Boolean(tenant.guarantorName)} />
                </td>
                <td className="text-right">
                  <div className="flex gap-1 justify-end">
                    {tenant.email && (
                      <a
                        href={`mailto:${tenant.email}`}
                        className="btn btn-ghost btn-sm btn-square"
                        title="Envoyer un email"
                      >
                        <Mail className="w-4 h-4" />
                      </a>
                    )}
                    <Link to={`/tenants/${tenant.id}`} className="btn btn-ghost btn-sm">
                      Détails
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function GuarantorBadge({ hasGuarantor }: { hasGuarantor: boolean }): React.ReactElement {
  if (hasGuarantor) {
    return (
      <span className="badge badge-success badge-outline gap-1">
        <ShieldCheck className="w-3 h-3" />
        Garant
      </span>
    )
  }
  return <span className="badge badge-ghost">Aucun</span>
}

function CreateTenantModal({
  modalRef,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TenantCreateFormInput, unknown, TenantCreateFormOutput>({
    resolver: zodResolver(tenantCreateSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
    },
  })

  const createMutation = useMutation({
    mutationFn: async (input: TenantCreateFormOutput) =>
      unwrap(api.post<Tenant>('/api/v1/tenants', input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<TenantCreateFormOutput> = (values) => {
    createMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-4">Nouveau locataire</h3>

        {createMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {createMutation.error instanceof Error
                ? createMutation.error.message
                : 'Erreur lors de la création'}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="tenant-firstName">
                <span className="label-text">Prénom</span>
              </label>
              <input
                id="tenant-firstName"
                type="text"
                className="input input-bordered w-full"
                {...register('firstName')}
              />
              {errors.firstName && (
                <span className="label-text-alt text-error mt-1">{errors.firstName.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="tenant-lastName">
                <span className="label-text">Nom</span>
              </label>
              <input
                id="tenant-lastName"
                type="text"
                className="input input-bordered w-full"
                {...register('lastName')}
              />
              {errors.lastName && (
                <span className="label-text-alt text-error mt-1">{errors.lastName.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="tenant-email">
                <span className="label-text">Email</span>
              </label>
              <input
                id="tenant-email"
                type="email"
                className="input input-bordered w-full"
                {...register('email')}
              />
              {errors.email && (
                <span className="label-text-alt text-error mt-1">{errors.email.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="tenant-phone">
                <span className="label-text">Téléphone</span>
              </label>
              <input
                id="tenant-phone"
                type="tel"
                className="input input-bordered w-full"
                {...register('phone')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="tenant-birthDate">
                <span className="label-text">Date de naissance</span>
              </label>
              <input
                id="tenant-birthDate"
                type="date"
                className="input input-bordered w-full"
                {...register('birthDate', {
                  setValueAs: (v: string) => (v === '' ? undefined : v),
                })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="tenant-nationality">
                <span className="label-text">Nationalité</span>
              </label>
              <input
                id="tenant-nationality"
                type="text"
                className="input input-bordered w-full"
                {...register('nationality')}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="tenant-address">
                <span className="label-text">Adresse</span>
              </label>
              <input
                id="tenant-address"
                type="text"
                className="input input-bordered w-full"
                {...register('address')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="tenant-employer">
                <span className="label-text">Employeur</span>
              </label>
              <input
                id="tenant-employer"
                type="text"
                className="input input-bordered w-full"
                {...register('employer')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="tenant-income">
                <span className="label-text">Revenu annuel (€)</span>
              </label>
              <input
                id="tenant-income"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('annualIncome', {
                  setValueAs: (v: string) =>
                    v === '' || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) * 100),
                })}
              />
            </div>
          </div>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                reset()
                modalRef.current?.close()
              }}
            >
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-spinner loading-sm" />}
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
