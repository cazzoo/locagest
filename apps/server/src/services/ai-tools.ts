import { getDb } from '@locagest/db'
import {
  aiPendingActions,
  documents,
  leases,
  owners,
  properties,
  propertyOwners,
  rentPayments,
  tenants,
} from '@locagest/db/schema'
import { tool } from 'ai'
import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { generateId } from '../lib/utils.ts'
import { getLatestIrlValue } from './irl-fetcher.ts'
import { applyRevision, getLeasesDueForRevision } from './irl-revision.ts'

function fmtCents(cents: number | null | undefined): string {
  if (cents == null) return 'N/A'
  return `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`
}

function fmtDate(d: Date | null | undefined): string {
  if (!d) return 'N/A'
  return d.toLocaleDateString('fr-FR')
}

export const aiTools = {
  list_properties: tool({
    description:
      'Liste tous les biens immobiliers du portefeuille avec leurs caractéristiques principales (nom, type, adresse, surface, DPE).',
    inputSchema: z.object({}),
    execute: async () => {
      const db = getDb()
      const rows = await db.select().from(properties).orderBy(properties.name)
      return rows.map((p) => ({
        id: p.id,
        nom: p.name,
        type: p.type,
        adresse: `${p.address}, ${p.postalCode} ${p.city}`,
        surface: p.surfaceM2 ? `${p.surfaceM2} m²` : 'N/A',
        pieces: p.rooms ?? 'N/A',
        dpe: p.dpeClass ?? 'N/A',
        annee_construction: p.buildingYear ?? 'N/A',
      }))
    },
  }),

  get_property: tool({
    description:
      "Récupère les détails complets d'un bien immobilier par son ID, incluant les propriétaires associés.",
    inputSchema: z.object({ propertyId: z.string().describe('ID du bien') }),
    execute: async ({ propertyId }) => {
      const db = getDb()
      const [prop] = await db
        .select()
        .from(properties)
        .where(eq(properties.id, propertyId))
        .limit(1)
      if (!prop) return { erreur: 'Bien introuvable' }

      const ownerRows = await db
        .select({ owner: owners, share: propertyOwners.ownershipShare })
        .from(propertyOwners)
        .innerJoin(owners, eq(propertyOwners.ownerId, owners.id))
        .where(eq(propertyOwners.propertyId, propertyId))

      return {
        id: prop.id,
        nom: prop.name,
        type: prop.type,
        adresse: `${prop.address}${prop.addressComplement ? `, ${prop.addressComplement}` : ''}, ${prop.postalCode} ${prop.city}`,
        surface: prop.surfaceM2 ? `${prop.surfaceM2} m²` : 'N/A',
        pieces: prop.rooms ?? 'N/A',
        chambres: prop.bedrooms ?? 'N/A',
        etage: prop.floor ?? 'N/A',
        annee_construction: prop.buildingYear ?? 'N/A',
        dpe: prop.dpeClass ?? 'N/A',
        gaz: prop.gasEmissionClass ?? 'N/A',
        proprietaires: ownerRows.map((o) => ({
          nom: o.owner.name,
          type: o.owner.type,
          part: o.share ? `${o.share}%` : 'N/A',
        })),
      }
    },
  }),

  list_leases: tool({
    description:
      'Liste les baux avec filtres optionnels. Retourne les informations essentielles : bien, locataire, loyer, dates, statut.',
    inputSchema: z.object({
      status: z.enum(['active', 'terminated', 'pending']).optional().describe('Filtrer par statut'),
      propertyId: z.string().optional().describe('Filtrer par bien'),
    }),
    execute: async ({ status, propertyId }) => {
      const db = getDb()
      const conditions = []
      if (status) conditions.push(eq(leases.status, status))
      if (propertyId) conditions.push(eq(leases.propertyId, propertyId))

      const rows = await db
        .select({
          lease: leases,
          property: properties,
          tenant: tenants,
        })
        .from(leases)
        .innerJoin(properties, eq(leases.propertyId, properties.id))
        .innerJoin(tenants, eq(leases.tenantId, tenants.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(leases.startDate))

      return rows.map((r) => ({
        id: r.lease.id,
        ref: r.lease.leaseRef ?? 'N/A',
        bien: r.property.name,
        locataire: `${r.tenant.firstName} ${r.tenant.lastName}`,
        type: r.lease.type,
        statut: r.lease.status,
        debut: fmtDate(r.lease.startDate),
        fin: fmtDate(r.lease.endDate),
        loyer: fmtCents(r.lease.rentAmount),
        charges: fmtCents(r.lease.chargesAmount),
        depot: fmtCents(r.lease.depositAmount),
        indexation: r.lease.indexationType ?? 'aucune',
      }))
    },
  }),

  get_lease: tool({
    description: "Récupère les détails complets d'un bail par son ID.",
    inputSchema: z.object({ leaseId: z.string().describe('ID du bail') }),
    execute: async ({ leaseId }) => {
      const db = getDb()
      const [row] = await db
        .select({ lease: leases, property: properties, tenant: tenants })
        .from(leases)
        .innerJoin(properties, eq(leases.propertyId, properties.id))
        .innerJoin(tenants, eq(leases.tenantId, tenants.id))
        .where(eq(leases.id, leaseId))
        .limit(1)
      if (!row) return { erreur: 'Bail introuvable' }

      const l = row.lease
      return {
        id: l.id,
        ref: l.leaseRef ?? 'N/A',
        bien: row.property.name,
        bien_adresse: `${row.property.address}, ${row.property.postalCode} ${row.property.city}`,
        locataire: `${row.tenant.firstName} ${row.tenant.lastName}`,
        locataire_email: row.tenant.email,
        type: l.type,
        statut: l.status,
        debut: fmtDate(l.startDate),
        fin: fmtDate(l.endDate),
        loyer: fmtCents(l.rentAmount),
        charges: fmtCents(l.chargesAmount),
        depot: fmtCents(l.depositAmount),
        depot_statut: l.depositStatus,
        jour_paiement: l.paymentDay,
        indexation: l.indexationType ?? 'aucune',
        derniere_indexation: fmtDate(l.lastIndexationDate),
        taux_indexation: l.lastIndexationRate ?? 'N/A',
      }
    },
  }),

  list_tenants: tool({
    description:
      'Liste tous les locataires avec leurs coordonnées et informations professionnelles.',
    inputSchema: z.object({}),
    execute: async () => {
      const db = getDb()
      const rows = await db.select().from(tenants).orderBy(tenants.lastName)
      return rows.map((t) => ({
        id: t.id,
        nom: `${t.firstName} ${t.lastName}`,
        email: t.email,
        telephone: t.phone ?? 'N/A',
        employeur: t.employer ?? 'N/A',
        revenus: fmtCents(t.annualIncome),
        garant: t.guarantorName ?? 'aucun',
      }))
    },
  }),

  get_rent_status: tool({
    description:
      'Récupère le statut des paiements de loyer, avec filtres possibles par bail, statut ou période.',
    inputSchema: z.object({
      leaseId: z.string().optional().describe('ID du bail'),
      status: z
        .enum(['pending', 'paid', 'late', 'partial', 'cancelled'])
        .optional()
        .describe('Statut du paiement'),
      periodYear: z.number().optional().describe('Année'),
      periodMonth: z.number().optional().describe('Mois (1-12)'),
    }),
    execute: async ({ leaseId, status, periodYear, periodMonth }) => {
      const db = getDb()
      const conditions = []
      if (leaseId) conditions.push(eq(rentPayments.leaseId, leaseId))
      if (status) conditions.push(eq(rentPayments.status, status as string))
      if (periodYear) conditions.push(eq(rentPayments.periodYear, periodYear))
      if (periodMonth) conditions.push(eq(rentPayments.periodMonth, periodMonth))

      const rows = await db
        .select()
        .from(rentPayments)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(rentPayments.periodYear), desc(rentPayments.periodMonth))
        .limit(50)

      return rows.map((r) => ({
        id: r.id,
        bail: r.leaseId,
        periode: `${r.periodMonth}/${r.periodYear}`,
        attendu: fmtCents(r.totalExpected),
        paye: fmtCents(r.amountPaid),
        statut: r.status,
        retard_penalite: fmtCents(r.lateFee),
        notes: r.notes ?? '',
      }))
    },
  }),

  get_documents: tool({
    description: 'Liste les documents avec filtres optionnels par catégorie ou entité liée.',
    inputSchema: z.object({
      category: z.string().optional().describe('Catégorie de document'),
      entityType: z
        .enum(['property', 'lease', 'tenant', 'owner'])
        .optional()
        .describe("Type d'entité liée"),
      entityId: z.string().optional().describe("ID de l'entité liée"),
    }),
    execute: async ({ category, entityType, entityId }) => {
      const db = getDb()
      const conditions = []
      if (category) conditions.push(eq(documents.category, category))
      if (entityType) conditions.push(eq(documents.entityType, entityType))
      if (entityId) conditions.push(eq(documents.entityId, entityId))

      const rows = await db
        .select()
        .from(documents)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(documents.createdAt))
        .limit(30)

      return rows.map((d) => ({
        id: d.id,
        label: d.label,
        categorie: d.category,
        entite: `${d.entityType}/${d.entityId}`,
        statut: d.status,
        expiration: fmtDate(d.expiryDate),
        fichier: d.fileName,
      }))
    },
  }),

  get_irl_info: tool({
    description:
      "Récupère les dernières valeurs de l'IRL (Indice de Référence des Loyers) et les baux éligibles à une révision.",
    inputSchema: z.object({}),
    execute: async () => {
      const latestIrl = await getLatestIrlValue()
      const dueForRevision = await getLeasesDueForRevision()

      return {
        irl_courant: {
          trimestre: latestIrl.quarter,
          valeur: latestIrl.value,
        },
        baux_a_reviser: dueForRevision.map((r) => ({
          bail_id: r.leaseId,
          bien: r.propertyName,
          locataire: r.tenantName,
          loyer_actuel: fmtCents(r.currentRent),
          nouveau_loyer: fmtCents(r.newRent),
          augmentation: fmtCents(r.increaseAmount),
          pourcentage: `${r.increasePercent}%`,
        })),
      }
    },
  }),

  get_financial_summary: tool({
    description:
      'Récupère un résumé financier global ou par bien : total attendu, total payé, impayés, pénalités de retard.',
    inputSchema: z.object({
      propertyId: z.string().optional().describe('ID du bien (optionnel, pour filtrer)'),
    }),
    execute: async ({ propertyId }) => {
      const db = getDb()
      const paymentsQuery = db
        .select({
          totalExpected: sql<number>`coalesce(sum(${rentPayments.totalExpected}), 0)`,
          totalPaid: sql<number>`coalesce(sum(${rentPayments.amountPaid}), 0)`,
          totalLateFees: sql<number>`coalesce(sum(${rentPayments.lateFee}), 0)`,
          pendingCount: sql<number>`count(case when ${rentPayments.status} = 'pending' then 1 end)`,
          paidCount: sql<number>`count(case when ${rentPayments.status} = 'paid' then 1 end)`,
          lateCount: sql<number>`count(case when ${rentPayments.status} = 'late' then 1 end)`,
        })
        .from(rentPayments)

      const [summary] = propertyId
        ? await paymentsQuery
            .leftJoin(leases, eq(rentPayments.leaseId, leases.id))
            .where(eq(leases.propertyId, propertyId))
        : await paymentsQuery

      return {
        total_attendu: fmtCents(summary?.totalExpected ?? 0),
        total_paye: fmtCents(summary?.totalPaid ?? 0),
        penalites_retard: fmtCents(summary?.totalLateFees ?? 0),
        paiements_en_attente: Number(summary?.pendingCount ?? 0),
        paiements_payes: Number(summary?.paidCount ?? 0),
        paiements_en_retard: Number(summary?.lateCount ?? 0),
      }
    },
  }),

  apply_rent_indexation: tool({
    description:
      "Applique une révision de loyer basée sur l'IRL pour un bail donné. ACTION : nécessite confirmation de l'utilisateur.",
    inputSchema: z.object({
      leaseId: z.string().describe('ID du bail à réviser'),
    }),
    execute: async ({ leaseId }) => {
      const result = await applyRevision(leaseId)
      if (!result)
        return {
          erreur: 'Révision impossible. Vérifiez que le bail est actif avec indexation IRL.',
        }
      return {
        succes: true,
        ancien_loyer: fmtCents(result.oldRent),
        nouveau_loyer: fmtCents(result.newRent),
        irl_valeur: result.irlValue,
        irl_trimestre: result.irlQuarter as string,
      }
    },
  }),

  mark_rent_paid: tool({
    description:
      "Marque un paiement de loyer comme payé. ACTION : nécessite confirmation de l'utilisateur.",
    inputSchema: z.object({
      paymentId: z.string().describe('ID du paiement'),
    }),
    execute: async ({ paymentId }) => {
      const db = getDb()
      const [payment] = await db
        .select()
        .from(rentPayments)
        .where(eq(rentPayments.id, paymentId))
        .limit(1)
      if (!payment) return { erreur: 'Paiement introuvable' }
      if (payment.status === 'paid') return { info: 'Ce paiement est déjà marqué comme payé.' }

      const now = new Date()
      await db
        .update(rentPayments)
        .set({ status: 'paid', amountPaid: payment.totalExpected, paidDate: now, updatedAt: now })
        .where(eq(rentPayments.id, paymentId))

      return {
        succes: true,
        paiement_id: paymentId,
        montant: fmtCents(payment.totalExpected),
        periode: `${payment.periodMonth}/${payment.periodYear}`,
      }
    },
  }),

  get_tax_summary: tool({
    description:
      "Récupère le résumé fiscal pour une année donnée : régime d'imposition détecté par propriétaire, revenus bruts, charges déductibles, revenu net imposable, optimisation fiscale (micro-foncier vs réel), répartition SCI.",
    inputSchema: z.object({
      year: z.number().int().min(2020).max(2099).describe('Année fiscale'),
    }),
    execute: async ({ year }) => {
      const { getTaxOptimization } = await import('./tax-assistant.ts')
      const result = await getTaxOptimization(year)

      const owners = result.owners.map((o) => ({
        nom: o.ownerName,
        type: o.ownerType,
        regime_actuel: o.regimeLabel,
        revenus_bruts: fmtCents(o.grossRentalIncome),
        charges_deductibles: fmtCents(o.deductibleCharges),
        net_imposable: fmtCents(o.netTaxableIncome),
        regime_optimal: o.optimalRegimeLabel,
        net_imposable_optimise: fmtCents(o.optimalNetTaxable),
        economie_possible: fmtCents(o.savingsVsCurrent),
        biens: o.properties.map((p) => ({
          nom: p.propertyName,
          loyer_brut: fmtCents(p.grossRent),
          charges: fmtCents(p.deductibleCharges),
          net_imposable: fmtCents(p.netTaxable),
        })),
        membres_sci: o.sciMembers?.map((m) => ({
          nom: m.memberName,
          parts: `${m.ownershipPct}%`,
          revenus: fmtCents(m.shareIncome),
          net_imposable: fmtCents(m.shareNetTaxable),
        })),
      }))

      const suggestions = result.suggestions.map((s) => ({
        type: s.type,
        priorite: s.priority,
        message: s.message,
        details: s.details,
        economie_potentielle: fmtCents(s.potentialSaving),
      }))

      return {
        annee: year,
        totaux: {
          revenus_bruts: fmtCents(result.totals.grossRentalIncome),
          charges_deductibles: fmtCents(result.totals.totalDeductibleCharges),
          net_imposable: fmtCents(result.totals.totalNetTaxable),
          net_optimise: fmtCents(result.totals.totalOptimizedNet),
          economie_totale: fmtCents(result.totals.totalSavings),
        },
        proprietaires: owners,
        recommandations: suggestions,
      }
    },
  }),

  get_bilan_comptable: tool({
    description:
      'Génère le bilan comptable pour un propriétaire et une année donnée : compte de résultat (produits/charges), bilan simplifié (actif/passif), répartition SCI, détail par bien. Retourne les montants en euros.',
    inputSchema: z.object({
      year: z.number().int().min(2020).max(2099).describe("Année de l'exercice"),
      ownerId: z.string().describe('ID du propriétaire'),
    }),
    execute: async ({ year, ownerId }) => {
      const { getBilanComptable } = await import('./bilan.ts')
      const bilan = await getBilanComptable(year, ownerId)

      return {
        proprietaire: {
          nom: bilan.owner.name,
          type: bilan.owner.type,
          capital_social: bilan.owner.capitalSocial ? fmtCents(bilan.owner.capitalSocial) : 'N/A',
        },
        compte_de_resultat: {
          produits: bilan.compteDeResultat.produits.map((p) => ({
            label: p.label,
            montant: fmtCents(p.montant),
          })),
          charges: bilan.compteDeResultat.chargesList.map((c) => ({
            label: c.label,
            montant: fmtCents(c.montant),
          })),
          total_produits: fmtCents(bilan.compteDeResultat.totalProduits),
          total_charges: fmtCents(bilan.compteDeResultat.totalCharges),
          resultat_net: fmtCents(bilan.compteDeResultat.resultatNet),
        },
        bilan_simplifie: {
          actif: bilan.bilan.actif.map((a) => ({ label: a.label, montant: fmtCents(a.montant) })),
          passif: bilan.bilan.passif.map((p) => ({ label: p.label, montant: fmtCents(p.montant) })),
        },
        repartition_sci: bilan.memberDistribution.map((m) => ({
          membre: m.memberName,
          parts: `${m.ownershipPct}%`,
          quote_part: fmtCents(m.shareResult),
        })),
        detail_par_bien: bilan.propertyDetails.map((p) => ({
          bien: p.propertyName,
          loyers_encaisses: fmtCents(p.grossRent),
          charges_deductibles: fmtCents(p.totalCharges),
          resultat_net: fmtCents(p.netResult),
        })),
      }
    },
  }),
}

export type ToolName = keyof typeof aiTools

export const ACTION_TOOLS: ToolName[] = ['apply_rent_indexation', 'mark_rent_paid'] as const
export type ActionTool = (typeof ACTION_TOOLS)[number]

export function isActionTool(name: string): name is ActionTool {
  return ACTION_TOOLS.includes(name as ActionTool)
}

export async function createPendingAction(
  conversationId: string,
  toolName: string,
  toolArgs: Record<string, unknown>,
  description: string,
) {
  const db = getDb()
  const id = generateId()
  await db.insert(aiPendingActions).values({
    id,
    conversationId,
    toolName,
    toolArgs: JSON.stringify(toolArgs),
    description,
    status: 'pending',
    createdAt: new Date(),
  })
  return id
}

export async function resolvePendingAction(actionId: string, approved: boolean) {
  const db = getDb()
  const [action] = await db
    .select()
    .from(aiPendingActions)
    .where(eq(aiPendingActions.id, actionId))
    .limit(1)
  if (!action?.status || action.status !== 'pending') return null

  if (!approved) {
    await db
      .update(aiPendingActions)
      .set({ status: 'rejected', resolvedAt: new Date() })
      .where(eq(aiPendingActions.id, actionId))
    return { status: 'rejected', toolName: action.toolName }
  }

  const args = JSON.parse(action.toolArgs) as Record<string, unknown>
  let result: Record<string, unknown>

  switch (action.toolName as ActionTool) {
    case 'apply_rent_indexation': {
      const revision = await applyRevision(args.leaseId as string)
      result = revision
        ? {
            succes: true,
            ancien_loyer: fmtCents(revision.oldRent),
            nouveau_loyer: fmtCents(revision.newRent),
          }
        : { erreur: 'Révision impossible' }
      break
    }
    case 'mark_rent_paid': {
      const db2 = getDb()
      const [payment] = await db2
        .select()
        .from(rentPayments)
        .where(eq(rentPayments.id, args.paymentId as string))
        .limit(1)
      if (!payment) {
        result = { erreur: 'Paiement introuvable' }
      } else {
        const now = new Date()
        await db2
          .update(rentPayments)
          .set({ status: 'paid', amountPaid: payment.totalExpected, paidDate: now, updatedAt: now })
          .where(eq(rentPayments.id, args.paymentId as string))
        result = {
          succes: true,
          montant: fmtCents(payment.totalExpected),
          periode: `${payment.periodMonth}/${payment.periodYear}`,
        }
      }
      break
    }
    default:
      result = { erreur: `Action inconnue : ${action.toolName}` }
  }

  await db
    .update(aiPendingActions)
    .set({ status: 'executed', result: JSON.stringify(result), resolvedAt: new Date() })
    .where(eq(aiPendingActions.id, actionId))

  return { status: 'executed', toolName: action.toolName, result }
}

export async function getPendingActions(conversationId: string) {
  const db = getDb()
  return db
    .select()
    .from(aiPendingActions)
    .where(
      and(
        eq(aiPendingActions.conversationId, conversationId),
        eq(aiPendingActions.status, 'pending'),
      ),
    )
}
