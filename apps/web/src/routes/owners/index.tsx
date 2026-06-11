import { zodResolver } from '@hookform/resolvers/zod'
import { OWNER_TYPE_LABELS, OWNER_TYPES, type Owner, ownerCreateSchema } from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { useRef } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { unwrap } from '../../lib/unwrap.ts'

type OwnerCreateInput = z.infer<typeof ownerCreateSchema>

export function OwnerListPage(): React.ReactElement {
  const modalRef = useRef<HTMLDialogElement>(null)
  const ownersQuery = useQuery({
    queryKey: ['owners'],
    queryFn: () => unwrap(api.get<Owner[]>('/api/v1/owners')),
  })

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Propriétaires</h1>
          <p className="text-sm text-base-content/60">
            Gérez les propriétaires (particuliers, SCI, entreprises)
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => modalRef.current?.showModal()}
        >
          <Plus className="w-4 h-4" />
          Nouveau propriétaire
        </button>
      </header>

      <OwnerListContent query={ownersQuery} />

      <CreateOwnerModal modalRef={modalRef} />
    </div>
  )
}

function OwnerListContent({
  query,
}: {
  query: ReturnType<typeof useQuery<Owner[]>>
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
          Erreur lors du chargement des propriétaires :{' '}
          {query.error instanceof Error ? query.error.message : 'inconnue'}
        </span>
      </div>
    )
  }

  const owners = query.data ?? []

  if (owners.length === 0) {
    return (
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body items-center text-center py-16">
          <Users className="w-12 h-12 text-base-content/30" />
          <h2 className="card-title">Aucun propriétaire</h2>
          <p className="text-base-content/60">Commencez par créer votre premier propriétaire.</p>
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
              <th>Type</th>
              <th>Email</th>
              <th>Téléphone</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {owners.map((owner) => (
              <tr key={owner.id} className="hover">
                <td className="font-medium">{owner.name}</td>
                <td>
                  <OwnerTypeBadge type={owner.type} />
                </td>
                <td>{owner.email ?? '—'}</td>
                <td>{owner.phone ?? '—'}</td>
                <td className="text-right">
                  <Link to={`/owners/${owner.id}`} className="btn btn-ghost btn-sm">
                    Détails
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function OwnerTypeBadge({ type }: { type: Owner['type'] }): React.ReactElement {
  const label = OWNER_TYPE_LABELS[type] ?? type
  if (type === 'sci') {
    return <span className="badge badge-primary badge-outline">{label}</span>
  }
  if (type === 'indivision') {
    return <span className="badge badge-accent badge-outline">{label}</span>
  }
  if (type === 'company') {
    return <span className="badge badge-secondary badge-outline">{label}</span>
  }
  return <span className="badge badge-ghost">{label}</span>
}

function CreateOwnerModal({
  modalRef,
}: {
  modalRef: React.RefObject<HTMLDialogElement | null>
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OwnerCreateInput>({
    resolver: zodResolver(ownerCreateSchema),
    defaultValues: { type: 'individual', name: '' },
  })

  const type = watch('type')

  const createMutation = useMutation({
    mutationFn: async (input: OwnerCreateInput) => unwrap(api.post<Owner>('/api/v1/owners', input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owners'] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<OwnerCreateInput> = (values) => {
    const cleaned: OwnerCreateInput = {
      ...values,
      email: values.email === '' ? undefined : values.email,
    }
    createMutation.mutate(cleaned)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box max-w-2xl">
        <h3 className="font-bold text-lg mb-4">Nouveau propriétaire</h3>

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
          <div className="form-control">
            <label className="label" htmlFor="owner-type">
              <span className="label-text">Type</span>
            </label>
            <select id="owner-type" className="select select-bordered w-full" {...register('type')}>
              {OWNER_TYPES.map((value) => (
                <option key={value} value={value}>
                  {OWNER_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="owner-name">
              <span className="label-text">
                {type === 'individual' ? 'Nom complet' : 'Raison sociale'}
              </span>
            </label>
            <input
              id="owner-name"
              type="text"
              className="input input-bordered w-full"
              {...register('name')}
            />
            {errors.name && (
              <span className="label-text-alt text-error mt-1">{errors.name.message}</span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="owner-email">
                <span className="label-text">Email</span>
              </label>
              <input
                id="owner-email"
                type="email"
                className="input input-bordered w-full"
                {...register('email')}
              />
              {errors.email && (
                <span className="label-text-alt text-error mt-1">{errors.email.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="owner-phone">
                <span className="label-text">Téléphone</span>
              </label>
              <input
                id="owner-phone"
                type="tel"
                className="input input-bordered w-full"
                {...register('phone')}
              />
            </div>
          </div>

          <div className="form-control">
            <label className="label" htmlFor="owner-address">
              <span className="label-text">Adresse</span>
            </label>
            <input
              id="owner-address"
              type="text"
              className="input input-bordered w-full"
              {...register('address')}
            />
          </div>

          {(type === 'sci' || type === 'company') && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-control">
                <label className="label" htmlFor="owner-siret">
                  <span className="label-text">SIRET</span>
                </label>
                <input
                  id="owner-siret"
                  type="text"
                  className="input input-bordered w-full"
                  {...register('siret')}
                />
              </div>

              {type === 'sci' && (
                <div className="form-control">
                  <label className="label" htmlFor="owner-capital">
                    <span className="label-text">Capital social (€)</span>
                  </label>
                  <input
                    id="owner-capital"
                    type="number"
                    min={0}
                    step={0.01}
                    className="input input-bordered w-full"
                    {...register('capitalSocial', {
                      setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
                    })}
                  />
                </div>
              )}
            </div>
          )}

          <div className="form-control">
            <label className="label" htmlFor="owner-notes">
              <span className="label-text">Notes</span>
            </label>
            <textarea
              id="owner-notes"
              className="textarea textarea-bordered w-full"
              rows={3}
              {...register('notes')}
            />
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
