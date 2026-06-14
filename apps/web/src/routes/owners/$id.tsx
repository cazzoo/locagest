import { zodResolver } from '@hookform/resolvers/zod'
import {
  OWNER_MEMBER_TYPE_LABELS,
  OWNER_MEMBER_TYPES,
  OWNER_TYPE_LABELS,
  OWNER_TYPES,
  type Owner,
  ownerUpdateSchema,
} from '@locagest/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Trash2, UserPlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { type SubmitHandler, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { api } from '../../lib/api-client.ts'
import { formatCurrency } from '../../lib/format.ts'
import { unwrap } from '../../lib/unwrap.ts'
import { OwnerTypeBadge } from './index.tsx'

type OwnerUpdateInput = z.infer<typeof ownerUpdateSchema>

interface OwnerMember {
  id: string
  ownerId: string
  memberName: string
  memberType: 'associe' | 'gerant'
  partsSociales: number | null
  ownershipPct: number | null
}

interface OwnerWithMembers extends Owner {
  members: OwnerMember[]
}

const memberCreateSchema = z.object({
  memberName: z.string().min(1, 'Le nom est requis'),
  memberType: z.enum(['associe', 'gerant']),
  partsSociales: z.number().int().min(0).optional(),
  ownershipPct: z.number().int().min(0).max(100).optional(),
})

type MemberCreateInput = z.infer<typeof memberCreateSchema>

type TabKey = 'info' | 'members'

export function OwnerDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const [activeTab, setActiveTab] = useState<TabKey>('info')

  const ownerQuery = useQuery({
    queryKey: ['owners', id],
    queryFn: () => unwrap(api.get<OwnerWithMembers>(`/api/v1/owners/${id}`)),
    enabled: typeof id === 'string' && id.length > 0,
  })

  if (ownerQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    )
  }

  if (ownerQuery.isError || !ownerQuery.data) {
    return (
      <div className="space-y-4">
        <Link to="/owners" className="btn btn-ghost btn-sm">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Link>
        <div className="alert alert-error">
          <span>
            {ownerQuery.error instanceof Error
              ? ownerQuery.error.message
              : 'Propriétaire introuvable'}
          </span>
        </div>
      </div>
    )
  }

  const owner = ownerQuery.data
  const showMembersTab = owner.type === 'sci' || owner.type === 'indivision'

  return (
    <div className="space-y-6">
      <div className="breadcrumbs text-sm">
        <ul>
          <li>
            <Link to="/owners" className="link link-hover">
              Propriétaires
            </Link>
          </li>
          <li className="text-base-content/60">{owner.name}</li>
        </ul>
      </div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            {owner.name}
            <OwnerTypeBadge type={owner.type} />
          </h1>
          <p className="text-sm text-base-content/60">
            {OWNER_TYPE_LABELS[owner.type] ?? owner.type}
          </p>
        </div>
        <DeleteOwnerButton ownerId={owner.id} />
      </div>

      <div role="tablist" className="tabs tabs-bordered">
        <button
          type="button"
          role="tab"
          className={`tab ${activeTab === 'info' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('info')}
        >
          Informations
        </button>
        {showMembersTab && (
          <button
            type="button"
            role="tab"
            className={`tab ${activeTab === 'members' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('members')}
          >
            Associés ({owner.members.length})
          </button>
        )}
      </div>

      {activeTab === 'info' && <OwnerInfoTab owner={owner} />}
      {activeTab === 'members' && showMembersTab && <OwnerMembersTab owner={owner} />}
    </div>
  )
}

function OwnerInfoTab({ owner }: { owner: OwnerWithMembers }): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
    reset,
  } = useForm<OwnerUpdateInput>({
    resolver: zodResolver(ownerUpdateSchema),
    defaultValues: {
      type: owner.type,
      name: owner.name,
      email: owner.email ?? '',
      phone: owner.phone ?? '',
      address: owner.address ?? '',
      siret: owner.siret ?? '',
      capitalSocial: owner.capitalSocial != null ? owner.capitalSocial / 100 : undefined,
      notes: owner.notes ?? '',
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (input: OwnerUpdateInput) =>
      unwrap(api.put<Owner>(`/api/v1/owners/${owner.id}`, input)),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['owners'] })
      queryClient.invalidateQueries({ queryKey: ['owners', owner.id] })
      reset({
        type: updated.type,
        name: updated.name,
        email: updated.email ?? '',
        phone: updated.phone ?? '',
        address: updated.address ?? '',
        siret: updated.siret ?? '',
        capitalSocial: updated.capitalSocial != null ? updated.capitalSocial / 100 : undefined,
        notes: updated.notes ?? '',
      })
    },
  })

  const onSubmit: SubmitHandler<OwnerUpdateInput> = (values) => {
    const cleaned: OwnerUpdateInput = {
      ...values,
      email: values.email === '' ? undefined : values.email,
    }
    updateMutation.mutate(cleaned)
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
              <span>Propriétaire mis à jour</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="type">
                <span className="label-text">Type</span>
              </label>
              <select id="type" className="select select-bordered w-full" {...register('type')}>
                {OWNER_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {OWNER_TYPE_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="name">
                <span className="label-text">Nom / Raison sociale</span>
              </label>
              <input
                id="name"
                type="text"
                className="input input-bordered w-full"
                {...register('name')}
              />
              {errors.name && (
                <span className="label-text-alt text-error mt-1">{errors.name.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="email">
                <span className="label-text">Email</span>
              </label>
              <input
                id="email"
                type="email"
                className="input input-bordered w-full"
                {...register('email')}
              />
              {errors.email && (
                <span className="label-text-alt text-error mt-1">{errors.email.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor="phone">
                <span className="label-text">Téléphone</span>
              </label>
              <input
                id="phone"
                type="tel"
                className="input input-bordered w-full"
                {...register('phone')}
              />
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="address">
                <span className="label-text">Adresse</span>
              </label>
              <input
                id="address"
                type="text"
                className="input input-bordered w-full"
                {...register('address')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="siret">
                <span className="label-text">SIRET</span>
              </label>
              <input
                id="siret"
                type="text"
                className="input input-bordered w-full"
                {...register('siret')}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="capitalSocial">
                <span className="label-text">Capital social (€)</span>
              </label>
              <input
                id="capitalSocial"
                type="number"
                min={0}
                step={0.01}
                className="input input-bordered w-full"
                {...register('capitalSocial', {
                  setValueAs: (v: string) => Math.round(Number.parseFloat(v) * 100) || 0,
                })}
              />
              {owner.capitalSocial != null && (
                <span className="label-text-alt text-base-content/60 mt-1">
                  Actuellement : {formatCurrency(owner.capitalSocial)}
                </span>
              )}
            </div>

            <div className="form-control md:col-span-2">
              <label className="label" htmlFor="notes">
                <span className="label-text">Notes</span>
              </label>
              <textarea
                id="notes"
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

function OwnerMembersTab({ owner }: { owner: OwnerWithMembers }): React.ReactElement {
  const modalRef = useRef<HTMLDialogElement>(null)
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async (memberId: string) =>
      unwrap(api.delete<{ deleted: true }>(`/api/v1/owners/${owner.id}/members/${memberId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owners', owner.id] })
    },
  })

  const totalParts = owner.members.reduce((sum, m) => sum + (m.partsSociales ?? 0), 0)
  const totalPct = owner.members.reduce((sum, m) => sum + (m.ownershipPct ?? 0), 0)

  return (
    <div className="space-y-4">
      <div className="stats shadow w-full">
        <div className="stat">
          <div className="stat-title">Associés</div>
          <div className="stat-value text-primary">{owner.members.length}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Parts sociales</div>
          <div className="stat-value">{totalParts}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Détention totale</div>
          <div className="stat-value">{totalPct} %</div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => modalRef.current?.showModal()}
        >
          <UserPlus className="w-4 h-4" />
          Ajouter un associé
        </button>
      </div>

      <div className="card bg-base-100 border border-base-300">
        {owner.members.length === 0 ? (
          <div className="card-body items-center text-center py-12">
            <p className="text-base-content/60">Aucun associé enregistré pour cette SCI.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Rôle</th>
                  <th>Parts sociales</th>
                  <th>Détention</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {owner.members.map((member) => (
                  <tr key={member.id} className="hover">
                    <td className="font-medium">{member.memberName}</td>
                    <td>
                      <span
                        className={`badge ${
                          member.memberType === 'gerant' ? 'badge-primary' : 'badge-ghost'
                        }`}
                      >
                        {OWNER_MEMBER_TYPE_LABELS[member.memberType] ?? member.memberType}
                      </span>
                    </td>
                    <td>{member.partsSociales ?? '—'}</td>
                    <td>{member.ownershipPct != null ? `${member.ownershipPct} %` : '—'}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-square"
                        onClick={() => {
                          if (window.confirm(`Supprimer ${member.memberName} ?`)) {
                            deleteMutation.mutate(member.id)
                          }
                        }}
                      >
                        <Trash2 className="w-4 h-4 text-error" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AddMemberModal ownerId={owner.id} modalRef={modalRef} />
    </div>
  )
}

function AddMemberModal({
  ownerId,
  modalRef,
}: {
  ownerId: string
  modalRef: React.RefObject<HTMLDialogElement | null>
}): React.ReactElement {
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MemberCreateInput>({
    resolver: zodResolver(memberCreateSchema),
    defaultValues: { memberType: 'associe', memberName: '' },
  })

  const createMutation = useMutation({
    mutationFn: async (input: MemberCreateInput) =>
      unwrap(api.post<OwnerMember>(`/api/v1/owners/${ownerId}/members`, input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owners', ownerId] })
      reset()
      modalRef.current?.close()
    },
  })

  const onSubmit: SubmitHandler<MemberCreateInput> = (values) => {
    createMutation.mutate(values)
  }

  return (
    <dialog ref={modalRef} className="modal">
      <div className="modal-box">
        <h3 className="font-bold text-lg mb-4">Ajouter un associé</h3>

        {createMutation.isError && (
          <div className="alert alert-error mb-4">
            <span>
              {createMutation.error instanceof Error
                ? createMutation.error.message
                : "Erreur lors de l'ajout"}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="form-control">
            <label className="label" htmlFor="memberName">
              <span className="label-text">Nom de l'associé</span>
            </label>
            <input
              id="memberName"
              type="text"
              className="input input-bordered w-full"
              {...register('memberName')}
            />
            {errors.memberName && (
              <span className="label-text-alt text-error mt-1">{errors.memberName.message}</span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor="memberType">
              <span className="label-text">Rôle</span>
            </label>
            <select
              id="memberType"
              className="select select-bordered w-full"
              {...register('memberType')}
            >
              {OWNER_MEMBER_TYPES.map((value) => (
                <option key={value} value={value}>
                  {OWNER_MEMBER_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label" htmlFor="partsSociales">
                <span className="label-text">Parts sociales</span>
              </label>
              <input
                id="partsSociales"
                type="number"
                min={0}
                className="input input-bordered w-full"
                {...register('partsSociales', { valueAsNumber: true })}
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="ownershipPct">
                <span className="label-text">Détention (%)</span>
              </label>
              <input
                id="ownershipPct"
                type="number"
                min={0}
                max={100}
                className="input input-bordered w-full"
                {...register('ownershipPct', { valueAsNumber: true })}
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
              Ajouter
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

function DeleteOwnerButton({ ownerId }: { ownerId: string }): React.ReactElement {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async () => unwrap(api.delete<{ deleted: true }>(`/api/v1/owners/${ownerId}`)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owners'] })
      navigate('/owners')
    },
  })

  return (
    <button
      type="button"
      className="btn btn-error btn-outline btn-sm"
      onClick={() => {
        if (window.confirm('Supprimer définitivement ce propriétaire ?')) {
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
