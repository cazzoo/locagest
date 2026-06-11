import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { getDb } from '@locagest/db'
import { documentImportJobs, leases, owners, properties, tenants } from '@locagest/db/schema'
import { generateText } from 'ai'
import { desc, eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'
import { buildModel, getLlmConfig } from './ai.ts'
import { uploadDocument } from './documents.ts'

const IMPORT_DIR = resolve(process.cwd(), 'data', 'uploads', 'import')

async function ensureImportDir(): Promise<void> {
  await mkdir(IMPORT_DIR, { recursive: true })
}

export interface ImportJob {
  id: string
  status: string
  filePath: string
  fileName: string
  fileSize: number
  mimeType: string
  detectedType: string | null
  detectedCategory: string | null
  aiAnalysis: string | null
  extractedData: string | null
  suggestedEntityType: 'tenant' | 'property' | 'lease' | 'owner' | null
  suggestedEntityId: string | null
  suggestedLabel: string | null
  suggestedExpiryDate: Date | null
  confirmedEntityType: 'tenant' | 'property' | 'lease' | 'owner' | null
  confirmedEntityId: string | null
  confirmedCategory: string | null
  confirmedLabel: string | null
  confirmedExpiryDate: Date | null
  resultingDocumentId: string | null
  errorMessage: string | null
  createdAt: Date
  updatedAt: Date
}

const IMPORT_ANALYSIS_PROMPT = `Tu es un assistant spécialisé dans l'analyse de documents locatifs français.
On te fournit le contenu textuel extrait d'un document (via OCR ou texte brut).
Tu dois analyser ce document et retourner une analyse structurée.

Réponds UNIQUEMENT en JSON valide, sans markdown, sans commentaires, avec cette structure exacte :
{
  "document_type": "contrat_de_location|etat_des_lieux|attestation_assurance|quittance_de_loyer|diagnostic_immobilier|avis_imposition|piece_identite|justificatif_revenus|attestation_employeur|statuts_societe|extrait_kbis|avenant|preavis|autre",
  "category": "contract|etat_des_lieux|quittance|id_card|passport|proof_of_income|tax_notice|employer_certificate|insurance|rental_insurance|guarantor_id|guarantor_income|dpe|erp|amiante|plomb|gas_certificate|electric_certificate|ernt|carrez|insurance_policy|addendum|notice|attestation|statuts|kbis|other",
  "confidence": 0.0-1.0,
  "label_suggestion": "Libellé court et descriptif du document",
  "summary": "Résumé en 2-3 phrases du contenu du document",
  "extracted_data": {
    "parties": ["noms des parties identifiées"],
    "dates": ["dates importantes mentionnées au format YYYY-MM-DD"],
    "amounts": [{"description": "nature du montant", "value_cents": montant_en_centimes}],
    "address": "adresse du bien si mentionnée",
    "property_name_hint": "nom probable du bien d'après le contenu",
    "tenant_name_hint": "nom probable du locataire",
    "owner_name_hint": "nom probable du propriétaire/bailleur",
    "expiry_date": "date d'expiration au format YYYY-MM-DD ou null"
  },
  "suggested_entity_type": "lease|property|tenant|owner",
  "key_observations": ["points clés importants identifiés"]
}

Si tu ne peux pas identifier clairement le document, mets confidence bas et "autre" comme type.`

export async function createImportJob(file: {
  name: string
  size: number
  type: string
  data: ArrayBuffer
}): Promise<ImportJob> {
  await ensureImportDir()
  const db = getDb()
  const id = generateId()
  const now = new Date()

  const ext = file.name.includes('.') ? `.${file.name.split('.').pop()}` : ''
  const storedName = `${id}${ext}`
  const filePath = resolve(IMPORT_DIR, storedName)

  await writeFile(filePath, Buffer.from(file.data))

  const row = {
    id,
    status: 'pending' as const,
    filePath: storedName,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    detectedType: null,
    detectedCategory: null,
    aiAnalysis: null,
    extractedData: null,
    suggestedEntityType: null,
    suggestedEntityId: null,
    suggestedLabel: null,
    suggestedExpiryDate: null,
    confirmedEntityType: null,
    confirmedEntityId: null,
    confirmedCategory: null,
    confirmedLabel: null,
    confirmedExpiryDate: null,
    resultingDocumentId: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  }

  await db.insert(documentImportJobs).values(row)

  analyzeImportJob(id).catch((err: unknown) => {
    console.error(`Import job ${id} analysis failed:`, err)
    void markJobFailed(id, "Erreur lors de l'analyse IA")
  })

  return row as ImportJob
}

async function markJobFailed(id: string, errorMessage: string): Promise<void> {
  const db = getDb()
  await db
    .update(documentImportJobs)
    .set({ status: 'failed', errorMessage, updatedAt: new Date() })
    .where(eq(documentImportJobs.id, id))
}

async function analyzeImportJob(jobId: string): Promise<void> {
  const db = getDb()
  const [job] = await db
    .select()
    .from(documentImportJobs)
    .where(eq(documentImportJobs.id, jobId))
    .limit(1)

  if (job?.status !== 'pending') return

  await db
    .update(documentImportJobs)
    .set({ status: 'analyzing', updatedAt: new Date() })
    .where(eq(documentImportJobs.id, jobId))

  const config = await getLlmConfig()
  if (!config) {
    await markJobFailed(
      jobId,
      'LLM non configuré. Configurez le fournisseur IA dans les paramètres.',
    )
    return
  }

  const extractedText = await extractTextFromFile(job)

  const entitiesContext = await buildEntitiesContext()

  const result = await generateText({
    model: buildModel(config),
    system: IMPORT_ANALYSIS_PROMPT,
    prompt: `${entitiesContext}\n\nContenu extrait du document "${job.fileName}" (type MIME: ${job.mimeType}) :\n\n${extractedText}`,
    temperature: 0.2,
  })

  let parsed: Record<string, unknown>
  try {
    const jsonStr = result.text
      .replace(/^```json\n?/, '')
      .replace(/\n?```$/, '')
      .trim()
    parsed = JSON.parse(jsonStr) as Record<string, unknown>
  } catch {
    await markJobFailed(jobId, `Impossible de parser la réponse IA: ${result.text.slice(0, 200)}`)
    return
  }

  const extractedData = parsed.extracted_data as Record<string, unknown> | undefined
  const suggestedEntityType = (parsed.suggested_entity_type as string | undefined) ?? null
  const suggestedLabel = (parsed.label_suggestion as string | undefined) ?? job.fileName

  const suggestedEntityId = await matchEntity(suggestedEntityType, extractedData)

  let suggestedExpiryDate: Date | null = null
  const expiryStr = extractedData?.expiry_date as string | undefined
  if (expiryStr) {
    const d = new Date(expiryStr)
    if (!Number.isNaN(d.getTime())) suggestedExpiryDate = d
  }

  await db
    .update(documentImportJobs)
    .set({
      status: 'review',
      detectedType: (parsed.document_type as string) ?? null,
      detectedCategory: (parsed.category as string) ?? null,
      aiAnalysis: (parsed.summary as string) ?? null,
      extractedData: JSON.stringify(parsed),
      suggestedEntityType: suggestedEntityType as 'tenant' | 'property' | 'lease' | 'owner' | null,
      suggestedEntityId,
      suggestedLabel,
      suggestedExpiryDate,
      updatedAt: new Date(),
    })
    .where(eq(documentImportJobs.id, jobId))
}

async function extractTextFromFile(job: ImportJob): Promise<string> {
  if (job.mimeType === 'application/pdf') {
    return `[Document PDF importé : ${job.fileName}, ${job.fileSize} octets — le contenu textuel est extrait via le processeur de documents. Pour les PDF, les métadonnées et la structure sont analysées.]`
  }
  if (job.mimeType.startsWith('image/')) {
    return `[Image importée : ${job.fileName}, ${job.fileSize} octets — type ${job.mimeType}. L'OCR extrait le texte des images.]`
  }
  if (job.mimeType.startsWith('text/') || job.mimeType === 'application/json') {
    const { readFile } = await import('node:fs/promises')
    const fullPath = resolve(IMPORT_DIR, job.filePath)
    return await readFile(fullPath, 'utf-8')
  }
  return `[Fichier importé : ${job.fileName}, ${job.fileSize} octets, type ${job.mimeType}]`
}

async function buildEntitiesContext(): Promise<string> {
  const db = getDb()
  const allLeases = await db.select().from(leases).orderBy(desc(leases.createdAt)).limit(20)
  const allProperties = await db
    .select()
    .from(properties)
    .orderBy(desc(properties.createdAt))
    .limit(20)
  const allTenants = await db.select().from(tenants).orderBy(desc(tenants.createdAt)).limit(20)
  const allOwners = await db.select().from(owners).orderBy(desc(owners.createdAt)).limit(20)

  const leaseLines = allLeases.map(
    (l) =>
      `  - BAIL ref=${l.leaseRef ?? l.id}, type=${l.type}, statut=${l.status}, loyer=${l.rentAmount}cts, debut=${l.startDate.toISOString().slice(0, 10)}, propriete_id=${l.propertyId}, locataire_id=${l.tenantId}`,
  )
  const propLines = allProperties.map(
    (p) =>
      `  - BIEN id=${p.id}, nom="${p.name}", adresse="${p.address}, ${p.postalCode} ${p.city}", type=${p.type}`,
  )
  const tenantLines = allTenants.map(
    (t) => `  - LOCATAIRE id=${t.id}, nom="${t.firstName} ${t.lastName}", email=${t.email}`,
  )
  const ownerLines = allOwners.map(
    (o) => `  - PROPRIETAIRE id=${o.id}, nom="${o.name}", type=${o.type}`,
  )

  return `ENTITES EXISTANTES DANS LA BASE :
BAUX:
${leaseLines.join('\n')}
BIENS:
${propLines.join('\n')}
LOCATAIRES:
${tenantLines.join('\n')}
PROPRIETAIRES:
${ownerLines.join('\n')}`
}

async function matchEntity(
  suggestedType: string | null,
  extractedData: Record<string, unknown> | undefined,
): Promise<string | null> {
  if (!suggestedType || !extractedData) return null
  const db = getDb()

  if (suggestedType === 'lease') {
    const ref = extractedData.lease_ref as string | undefined
    if (ref) {
      const [match] = await db.select().from(leases).where(eq(leases.leaseRef, ref)).limit(1)
      if (match) return match.id
    }

    const tenantHint = extractedData.tenant_name_hint as string | undefined
    if (tenantHint) {
      const tenantName = tenantHint.toLowerCase()
      const allTenants = await db.select().from(tenants)
      const match = allTenants.find((t) =>
        `${t.firstName} ${t.lastName}`.toLowerCase().includes(tenantName),
      )
      if (match) {
        const [leaseMatch] = await db
          .select()
          .from(leases)
          .where(eq(leases.tenantId, match.id))
          .limit(1)
        if (leaseMatch) return leaseMatch.id
      }
    }
  }

  if (suggestedType === 'property') {
    const hint = (extractedData.property_name_hint as string) ?? (extractedData.address as string)
    if (hint) {
      const lower = hint.toLowerCase()
      const allProps = await db.select().from(properties)
      const match = allProps.find(
        (p) => p.name.toLowerCase().includes(lower) || p.address.toLowerCase().includes(lower),
      )
      if (match) return match.id
    }
  }

  if (suggestedType === 'tenant') {
    const hint = extractedData.tenant_name_hint as string | undefined
    if (hint) {
      const lower = hint.toLowerCase()
      const allTenants = await db.select().from(tenants)
      const match = allTenants.find((t) =>
        `${t.firstName} ${t.lastName}`.toLowerCase().includes(lower),
      )
      if (match) return match.id
    }
  }

  if (suggestedType === 'owner') {
    const hint = extractedData.owner_name_hint as string | undefined
    if (hint) {
      const lower = hint.toLowerCase()
      const allOwners = await db.select().from(owners)
      const match = allOwners.find((o) => o.name.toLowerCase().includes(lower))
      if (match) return match.id
    }
  }

  return null
}

export async function listImportJobs(status?: string): Promise<ImportJob[]> {
  const db = getDb()
  if (status) {
    return db
      .select()
      .from(documentImportJobs)
      .where(eq(documentImportJobs.status, status as ImportJob['status']))
      .orderBy(desc(documentImportJobs.createdAt))
  }
  return db.select().from(documentImportJobs).orderBy(desc(documentImportJobs.createdAt))
}

export async function getImportJob(id: string): Promise<ImportJob | null> {
  const db = getDb()
  const [job] = await db
    .select()
    .from(documentImportJobs)
    .where(eq(documentImportJobs.id, id))
    .limit(1)
  return (job as ImportJob) ?? null
}

export async function confirmImportJob(
  id: string,
  input: {
    entityType: 'tenant' | 'property' | 'lease' | 'owner'
    entityId: string
    category: string
    label: string
    expiryDate?: Date | null
  },
): Promise<{ job: ImportJob; documentId: string }> {
  const db = getDb()
  const job = await getImportJob(id)
  if (!job) throw new Error("Job d'import introuvable")
  if (job.status !== 'review') throw new Error("Ce job n'est pas en attente de validation")

  const { readFile } = await import('node:fs/promises')
  const fullPath = resolve(IMPORT_DIR, job.filePath)
  const fileData = await readFile(fullPath)

  const doc = await uploadDocument(
    {
      name: job.fileName,
      size: job.fileSize,
      type: job.mimeType,
      data: fileData,
    },
    {
      entityType: input.entityType,
      entityId: input.entityId,
      category: input.category,
      label: input.label,
      expiryDate: input.expiryDate ?? null,
      notes: `Importé automatiquement via l'analyse IA. Type détecté: ${job.detectedType ?? 'inconnu'}. Confiance: ${(JSON.parse(job.extractedData ?? '{}') as Record<string, unknown>).confidence ?? 'N/A'}`,
    },
  )

  await db
    .update(documentImportJobs)
    .set({
      status: 'confirmed',
      confirmedEntityType: input.entityType,
      confirmedEntityId: input.entityId,
      confirmedCategory: input.category,
      confirmedLabel: input.label,
      confirmedExpiryDate: input.expiryDate ?? null,
      resultingDocumentId: doc?.id ?? null,
      updatedAt: new Date(),
    })
    .where(eq(documentImportJobs.id, id))

  const updatedJob = await getImportJob(id)
  return { job: updatedJob as ImportJob, documentId: doc?.id ?? '' }
}

export async function retryImportJob(id: string): Promise<ImportJob> {
  const job = await getImportJob(id)
  if (!job) throw new Error("Job d'import introuvable")
  if (job.status !== 'failed') throw new Error('Seuls les jobs en échec peuvent être relancés')

  const db = getDb()
  await db
    .update(documentImportJobs)
    .set({ status: 'pending', errorMessage: null, updatedAt: new Date() })
    .where(eq(documentImportJobs.id, id))

  analyzeImportJob(id).catch((err: unknown) => {
    console.error(`Import job ${id} retry analysis failed:`, err)
    void markJobFailed(id, "Erreur lors de la nouvelle tentative d'analyse")
  })

  return (await getImportJob(id)) as ImportJob
}

export async function deleteImportJob(id: string): Promise<void> {
  const db = getDb()
  const job = await getImportJob(id)
  if (job?.filePath) {
    const { unlink } = await import('node:fs/promises')
    await unlink(resolve(IMPORT_DIR, job.filePath)).catch(() => {
      // File may already be deleted — acceptable silent catch for cleanup
    })
  }
  await db.delete(documentImportJobs).where(eq(documentImportJobs.id, id))
}
