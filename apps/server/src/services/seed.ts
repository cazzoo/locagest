import { getDb } from '@locagest/db'
import {
  aiConversations,
  aiMessages,
  charges,
  documentImportJobs,
  documents,
  inventories,
  inventoryAttachments,
  inventoryItems,
  inventoryRooms,
  irlHistory,
  leaseDocuments,
  leases,
  legalUpdates,
  notificationConfig,
  notificationsLog,
  owners,
  properties,
  propertyOwners,
  rentPayments,
  sciMembers,
  settings,
  tasks,
  tenantEmails,
  tenants,
  userOwners,
  users,
} from '@locagest/db/schema'
import bcrypt from 'bcryptjs'
import { eq, sql } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

const DB_TIMESTAMP = 1_700_000_000_000

function ts(daysAgo: number): Date {
  return new Date(DB_TIMESTAMP - daysAgo * 86_400_000)
}

function futureTs(daysFromNow: number): Date {
  return new Date(DB_TIMESTAMP + daysFromNow * 86_400_000)
}

// ─── USERS ────────────────────────────────────────────────────────────────────

async function seedUsers(db: ReturnType<typeof getDb>) {
  const existing = await db.select({ email: users.email }).from(users)
  const existingEmails = new Set(existing.map((u) => u.email))

  const DEMO_USERS = [
    { email: 'admin@locagest.fr', name: 'Admin LocaGest', role: 'admin' as const },
    { email: 'manager@locagest.fr', name: 'Marie Dupont', role: 'manager' as const },
    { email: 'viewer@locagest.fr', name: 'Jean Observateur', role: 'viewer' as const },
  ]

  const userIds: Record<string, string> = {}

  for (const u of DEMO_USERS) {
    if (existingEmails.has(u.email)) {
      const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, u.email))
      userIds[u.email] = row.id
      continue
    }
    const id = generateId()
    const passwordHash = await bcrypt.hash('Test1234!', 12)
    await db.insert(users).values({
      id,
      email: u.email,
      name: u.name,
      passwordHash,
      role: u.role,
      createdAt: ts(365),
      updatedAt: ts(0),
    })
    userIds[u.email] = id
  }

  return userIds
}

// ─── OWNERS ───────────────────────────────────────────────────────────────────

async function seedOwners(db: ReturnType<typeof getDb>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(owners)
  if (existing.count > 0) return null

  const ownerIds: Record<string, string> = {}

  const ownerData = [
    {
      key: 'dupont',
      type: 'individual' as const,
      name: 'Pierre Dupont',
      email: 'pierre.dupont@email.fr',
      phone: '06 12 34 56 78',
      address: '12 Rue de la Paix, 75002 Paris',
      notes: 'Propriétaire principal',
    },
    {
      key: 'martin',
      type: 'individual' as const,
      name: 'Sophie Martin',
      email: 'sophie.martin@email.fr',
      phone: '06 98 76 54 32',
      address: '8 Avenue Victor Hugo, 69003 Lyon',
    },
    {
      key: 'sci_lumiere',
      type: 'sci' as const,
      name: 'SCI Lumière',
      email: 'contact@sci-lumiere.fr',
      phone: '04 72 10 20 30',
      address: '15 Rue de la République, 69002 Lyon',
      siret: '123 456 789 00012',
      capitalSocial: 100_000,
    },
    {
      key: 'sci_parisienne',
      type: 'sci' as const,
      name: 'SCI Parisienne',
      email: 'gerance@sci-parisienne.fr',
      phone: '01 42 33 44 55',
      address: '3 Boulevard Haussmann, 75009 Paris',
      siret: '987 654 321 00045',
      capitalSocial: 250_000,
    },
    {
      key: 'bernard',
      type: 'company' as const,
      name: 'Bernard Immobilier SARL',
      email: 'contact@bernard-immobilier.fr',
      phone: '04 91 22 33 44',
      address: '22 Rue Saint-Ferréol, 13001 Marseille',
      siret: '456 789 123 00078',
      capitalSocial: 50_000,
    },
  ]

  for (const o of ownerData) {
    const id = generateId()
    await db.insert(owners).values({
      id,
      type: o.type,
      name: o.name,
      email: o.email,
      phone: o.phone ?? null,
      address: o.address ?? null,
      siret: o.siret ?? null,
      capitalSocial: o.capitalSocial ?? null,
      notes: o.notes ?? null,
      createdAt: ts(300),
      updatedAt: ts(10),
    })
    ownerIds[o.key] = id
  }

  // SCI members
  await db.insert(sciMembers).values([
    {
      id: generateId(),
      sciId: ownerIds.sci_lumiere,
      memberName: 'Pierre Dupont',
      memberType: 'gerant',
      partsSociales: 600,
      ownershipPct: 60,
    },
    {
      id: generateId(),
      sciId: ownerIds.sci_lumiere,
      memberName: 'Sophie Martin',
      memberType: 'associe',
      partsSociales: 400,
      ownershipPct: 40,
    },
    {
      id: generateId(),
      sciId: ownerIds.sci_parisienne,
      memberName: 'Marie Dupont',
      memberType: 'gerant',
      partsSociales: 500,
      ownershipPct: 50,
    },
    {
      id: generateId(),
      sciId: ownerIds.sci_parisienne,
      memberName: 'Jean Observateur',
      memberType: 'associe',
      partsSociales: 300,
      ownershipPct: 30,
    },
    {
      id: generateId(),
      sciId: ownerIds.sci_parisienne,
      memberName: 'Luc Moreau',
      memberType: 'associe',
      partsSociales: 200,
      ownershipPct: 20,
    },
  ])

  return ownerIds
}

// ─── PROPERTIES ───────────────────────────────────────────────────────────────

async function seedProperties(db: ReturnType<typeof getDb>, ownerIds: Record<string, string>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(properties)
  if (existing.count > 0) return null

  const propertyIds: Record<string, string> = {}

  const propertyData = [
    {
      key: 't2_paris11',
      name: 'T2 Paris 11e — Charonne',
      address: '45 Rue de Charonne',
      city: 'Paris',
      postalCode: '75011',
      type: 'apartment' as const,
      surfaceM2: 45,
      rooms: 2,
      bedrooms: 1,
      floor: 3,
      buildingYear: 1965,
      dpeClass: 'D' as const,
      dpeDate: ts(200),
      gasEmissionClass: 'E' as const,
      cadastralReference: '75111-AJ-0045',
      lotCopropriete: 'Lot 12 - T3',
      notes: 'Ravalement fait en 2022',
    },
    {
      key: 't3_lyon6',
      name: 'T3 Lyon 6e — Part-Dieu',
      address: '12 Rue de la Part-Dieu',
      city: 'Lyon',
      postalCode: '69003',
      type: 'apartment' as const,
      surfaceM2: 68,
      rooms: 3,
      bedrooms: 2,
      floor: 5,
      buildingYear: 2010,
      dpeClass: 'B' as const,
      dpeDate: ts(150),
      gasEmissionClass: 'A' as const,
      cadastralReference: '69383-AB-0012',
      lotCopropriete: 'Lot 45 - Bât B',
    },
    {
      key: 'studio_marseille',
      name: 'Studio Marseille — Vieux Port',
      address: '7 Quai du Port',
      addressComplement: 'Bâtiment A, Escalier 2',
      city: 'Marseille',
      postalCode: '13002',
      type: 'apartment' as const,
      surfaceM2: 25,
      rooms: 1,
      bedrooms: 0,
      floor: 2,
      buildingYear: 1950,
      dpeClass: 'F' as const,
      dpeDate: ts(300),
      gasEmissionClass: 'F' as const,
      cadastralReference: '13202-CD-0007',
      lotCopropriete: 'Lot 3',
      notes: 'Travaux isolation prévus en 2026',
    },
    {
      key: 'maison_lyon',
      name: 'Maison Lyon 5e — Point du Jour',
      address: '8 Rue de la Jeannière',
      city: 'Lyon',
      postalCode: '69005',
      type: 'house' as const,
      surfaceM2: 110,
      rooms: 5,
      bedrooms: 3,
      buildingYear: 1995,
      dpeClass: 'C' as const,
      dpeDate: ts(100),
      gasEmissionClass: 'C' as const,
      cadastralReference: '69385-EF-0008',
      notes: 'Jardin de 200m², garage attenant',
    },
    {
      key: 'parking_paris',
      name: 'Parking Paris 11e — Voltaire',
      address: '22 Boulevard Voltaire',
      city: 'Paris',
      postalCode: '75011',
      type: 'parking' as const,
      surfaceM2: 15,
      cadastralReference: '75111-GH-0022',
      notes: 'Parking sous-terrain sécurisé',
    },
    {
      key: 'local_commercial',
      name: 'Local Commercial Lyon 3e',
      address: '50 Rue Montgolfier',
      city: 'Lyon',
      postalCode: '69003',
      type: 'commercial' as const,
      surfaceM2: 80,
      rooms: 2,
      buildingYear: 2005,
      dpeClass: 'D' as const,
      dpeDate: ts(250),
      cadastralReference: '69383-IJ-0050',
      notes: "Ancien cabinet médical, tout à l'égout",
    },
    {
      key: 'garage_vacant',
      name: 'Garage Bordeaux — Chartrons',
      address: '18 Rue des Bahutiers',
      city: 'Bordeaux',
      postalCode: '33000',
      type: 'garage' as const,
      surfaceM2: 18,
      cadastralReference: '33063-AB-0018',
      notes: 'Garage vacant depuis le départ du précédent locataire',
    },
  ]

  for (const p of propertyData) {
    const id = generateId()
    await db.insert(properties).values({
      id,
      name: p.name,
      address: p.address,
      addressComplement: p.addressComplement ?? null,
      city: p.city,
      postalCode: p.postalCode,
      country: 'FR',
      type: p.type,
      surfaceM2: p.surfaceM2 ?? null,
      rooms: p.rooms ?? null,
      bedrooms: p.bedrooms ?? null,
      floor: p.floor ?? null,
      buildingYear: p.buildingYear ?? null,
      dpeClass: p.dpeClass ?? null,
      dpeDate: p.dpeDate ?? null,
      gasEmissionClass: p.gasEmissionClass ?? null,
      cadastralReference: p.cadastralReference ?? null,
      lotCopropriete: p.lotCopropriete ?? null,
      managedByThirdParty: false,
      notes: p.notes ?? null,
      createdAt: ts(280),
      updatedAt: ts(5),
    })
    propertyIds[p.key] = id
  }

  // Property-Owner junction
  await db.insert(propertyOwners).values([
    {
      propertyId: propertyIds.t2_paris11,
      ownerId: ownerIds.dupont,
      ownershipPct: 100,
      acquisitionDate: ts(800),
      purchasePrice: 280_000,
      isPrimary: true,
    },
    {
      propertyId: propertyIds.t3_lyon6,
      ownerId: ownerIds.sci_lumiere,
      ownershipPct: 100,
      acquisitionDate: ts(600),
      purchasePrice: 350_000,
      isPrimary: true,
    },
    {
      propertyId: propertyIds.studio_marseille,
      ownerId: ownerIds.martin,
      ownershipPct: 60,
      acquisitionDate: ts(500),
      purchasePrice: 120_000,
      isPrimary: true,
    },
    {
      propertyId: propertyIds.studio_marseille,
      ownerId: ownerIds.bernard,
      ownershipPct: 40,
      acquisitionDate: ts(500),
      purchasePrice: 80_000,
      isPrimary: false,
    },
    {
      propertyId: propertyIds.maison_lyon,
      ownerId: ownerIds.sci_lumiere,
      ownershipPct: 100,
      acquisitionDate: ts(400),
      purchasePrice: 450_000,
      isPrimary: true,
    },
    {
      propertyId: propertyIds.parking_paris,
      ownerId: ownerIds.sci_parisienne,
      ownershipPct: 100,
      acquisitionDate: ts(700),
      purchasePrice: 35_000,
      isPrimary: false,
    },
    {
      propertyId: propertyIds.local_commercial,
      ownerId: ownerIds.bernard,
      ownershipPct: 100,
      acquisitionDate: ts(350),
      purchasePrice: 200_000,
      isPrimary: true,
    },
  ])

  return propertyIds
}

// ─── TENANTS ──────────────────────────────────────────────────────────────────

async function seedTenants(db: ReturnType<typeof getDb>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(tenants)
  if (existing.count > 0) return null

  const tenantIds: Record<string, string> = {}

  const tenantData = [
    {
      key: 'moreau',
      firstName: 'Luc',
      lastName: 'Moreau',
      email: 'luc.moreau@email.fr',
      phone: '06 55 44 33 22',
      birthDate: ts(12_000),
      nationality: 'Française',
      address: 'Inconnu (locataire actuel)',
      employer: 'Capgemini',
      annualIncome: 42_000,
      guarantorName: 'Claude Moreau',
      guarantorEmail: 'claude.moreau@email.fr',
      guarantorPhone: '06 11 22 33 44',
    },
    {
      key: 'petit',
      firstName: 'Camille',
      lastName: 'Petit',
      email: 'camille.petit@email.fr',
      phone: '06 77 88 99 00',
      birthDate: ts(10_000),
      nationality: 'Française',
      employer: 'EDF',
      annualIncome: 38_000,
    },
    {
      key: 'rousseau',
      firstName: 'Antoine',
      lastName: 'Rousseau',
      email: 'antoine.rousseau@email.fr',
      phone: '06 22 33 44 55',
      birthDate: ts(11_500),
      nationality: 'Française',
      employer: 'Indépendant',
      annualIncome: 35_000,
      guarantorName: 'Visale',
      notes: 'Garantie Visale',
    },
    {
      key: 'nguyen',
      firstName: 'Linh',
      lastName: 'Nguyen',
      email: 'linh.nguyen@email.fr',
      phone: '06 66 55 44 33',
      birthDate: ts(9_500),
      nationality: 'Française',
      employer: 'Sanofi',
      annualIncome: 55_000,
    },
    {
      key: 'garcia',
      firstName: 'Elena',
      lastName: 'Garcia',
      email: 'elena.garcia@email.fr',
      phone: '06 99 88 77 66',
      birthDate: ts(10_500),
      nationality: 'Espagnole',
      employer: 'Airbus',
      annualIncome: 48_000,
    },
    {
      key: 'lambert',
      firstName: 'Thomas',
      lastName: 'Lambert',
      email: 'thomas.lambert@email.fr',
      phone: '06 12 34 99 88',
      birthDate: ts(11_000),
      nationality: 'Française',
      employer: 'BNP Paribas',
      annualIncome: 65_000,
    },
    {
      key: 'sarl_dietetique',
      firstName: 'Bio',
      lastName: 'Santé SARL',
      email: 'contact@bio-sante.fr',
      phone: '04 78 55 66 77',
      nationality: 'Française',
      employer: 'SARL Bio Santé',
      annualIncome: 120_000,
      notes: 'Locataire commercial — boutique diététique',
    },
  ]

  for (const t of tenantData) {
    const id = generateId()
    await db.insert(tenants).values({
      id,
      firstName: t.firstName,
      lastName: t.lastName,
      email: t.email,
      phone: t.phone ?? null,
      birthDate: t.birthDate ?? null,
      nationality: t.nationality ?? null,
      address: t.address ?? null,
      employer: t.employer ?? null,
      annualIncome: t.annualIncome ?? null,
      guarantorName: t.guarantorName ?? null,
      guarantorEmail: t.guarantorEmail ?? null,
      guarantorPhone: t.guarantorPhone ?? null,
      notes: t.notes ?? null,
      createdAt: ts(250),
      updatedAt: ts(5),
    })
    tenantIds[t.key] = id
  }

  return tenantIds
}

// ─── LEASES ───────────────────────────────────────────────────────────────────

async function seedLeases(
  db: ReturnType<typeof getDb>,
  propertyIds: Record<string, string>,
  tenantIds: Record<string, string>,
) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(leases)
  if (existing.count > 0) return null

  const leaseIds: Record<string, string> = {}

  const leaseData = [
    {
      key: 'lease_t2_paris',
      leaseRef: 'BAIL-2024-001',
      propertyKey: 't2_paris11',
      tenantKey: 'moreau',
      type: 'residential' as const,
      status: 'active' as const,
      startDate: ts(200),
      rentAmount: 950_00,
      chargesAmount: 120_00,
      depositAmount: 950_00,
      depositStatus: 'collected' as const,
      paymentDay: 1,
      indexationType: 'irl' as const,
      lastIndexationDate: ts(40),
      lastIndexationRate: 138.61,
    },
    {
      key: 'lease_t3_lyon',
      leaseRef: 'BAIL-2024-002',
      propertyKey: 't3_lyon6',
      tenantKey: 'petit',
      type: 'residential' as const,
      status: 'active' as const,
      startDate: ts(180),
      rentAmount: 1_100_00,
      chargesAmount: 150_00,
      depositAmount: 1_100_00,
      depositStatus: 'collected' as const,
      paymentDay: 5,
      indexationType: 'irl' as const,
      lastIndexationDate: ts(30),
      lastIndexationRate: 140.59,
    },
    {
      key: 'lease_studio_marseille',
      leaseRef: 'BAIL-2024-003',
      propertyKey: 'studio_marseille',
      tenantKey: 'rousseau',
      type: 'mobility' as const,
      status: 'active' as const,
      startDate: ts(90),
      endDate: ts(90 - 180),
      rentAmount: 550_00,
      chargesAmount: 60_00,
      depositAmount: 550_00,
      depositStatus: 'collected' as const,
      paymentDay: 1,
      indexationType: 'none' as const,
    },
    {
      key: 'lease_maison_lyon',
      leaseRef: 'BAIL-2024-004',
      propertyKey: 'maison_lyon',
      tenantKey: 'nguyen',
      type: 'residential' as const,
      status: 'active' as const,
      startDate: ts(150),
      rentAmount: 1_800_00,
      chargesAmount: 200_00,
      depositAmount: 1_800_00,
      depositStatus: 'collected' as const,
      paymentDay: 1,
      indexationType: 'irl' as const,
      lastIndexationDate: ts(60),
      lastIndexationRate: 143.46,
    },
    {
      key: 'lease_parking',
      leaseRef: 'BAIL-2023-001',
      propertyKey: 'parking_paris',
      tenantKey: 'lambert',
      type: 'residential' as const,
      status: 'active' as const,
      startDate: ts(300),
      rentAmount: 150_00,
      chargesAmount: 10_00,
      depositAmount: 150_00,
      depositStatus: 'collected' as const,
      paymentDay: 1,
      indexationType: 'none' as const,
    },
    {
      key: 'lease_commercial',
      leaseRef: 'BAIL-2024-005',
      propertyKey: 'local_commercial',
      tenantKey: 'sarl_dietetique',
      type: 'commercial' as const,
      status: 'active' as const,
      startDate: ts(120),
      rentAmount: 2_200_00,
      chargesAmount: 300_00,
      depositAmount: 4_400_00,
      depositStatus: 'collected' as const,
      paymentDay: 15,
      indexationType: 'irl' as const,
      lastIndexationDate: ts(20),
      lastIndexationRate: 144.64,
    },
    {
      key: 'lease_terminated',
      leaseRef: 'BAIL-2023-002',
      propertyKey: 't2_paris11',
      tenantKey: 'garcia',
      type: 'residential' as const,
      status: 'terminated' as const,
      startDate: ts(400),
      endDate: ts(210),
      rentAmount: 920_00,
      chargesAmount: 110_00,
      depositAmount: 920_00,
      depositStatus: 'returned' as const,
      depositReturnDate: ts(205),
      paymentDay: 1,
      indexationType: 'irl' as const,
      terminationDate: ts(210),
      terminationReason: 'Préavis du locataire — déménagement professionnel',
    },
    {
      key: 'lease_garage_vacant',
      leaseRef: 'BAIL-2024-015',
      propertyKey: 'garage_vacant',
      tenantKey: 'moreau',
      type: 'residential' as const,
      status: 'terminated' as const,
      startDate: ts(600),
      endDate: ts(90),
      rentAmount: 90_00,
      chargesAmount: 5_00,
      depositAmount: 90_00,
      depositStatus: 'returned' as const,
      depositReturnDate: ts(85),
      paymentDay: 1,
      indexationType: 'irl' as const,
      terminationDate: ts(90),
      terminationReason: 'Déménagement du locataire — garage libéré',
    },
  ]

  for (const l of leaseData) {
    const id = generateId()
    await db.insert(leases).values({
      id,
      leaseRef: l.leaseRef ?? null,
      propertyId: propertyIds[l.propertyKey],
      tenantId: tenantIds[l.tenantKey],
      type: l.type,
      status: l.status,
      startDate: l.startDate,
      endDate: l.endDate ?? null,
      rentAmount: l.rentAmount,
      chargesAmount: l.chargesAmount,
      depositAmount: l.depositAmount ?? null,
      depositStatus: l.depositStatus ?? 'pending',
      depositReturnDate: l.depositReturnDate ?? null,
      paymentDay: l.paymentDay,
      indexationType: l.indexationType ?? null,
      lastIndexationDate: l.lastIndexationDate ?? null,
      lastIndexationRate: l.lastIndexationRate ?? null,
      terminationDate: l.terminationDate ?? null,
      terminationReason: l.terminationReason ?? null,
      managedByThirdParty: false,
      notes: null,
      createdAt: l.startDate,
      updatedAt: ts(0),
    })
    leaseIds[l.key] = id
  }

  return leaseIds
}

// ─── RENT PAYMENTS ────────────────────────────────────────────────────────────

async function seedRentPayments(db: ReturnType<typeof getDb>, leaseIds: Record<string, string>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(rentPayments)
  if (existing.count > 0) return

  // Seed 6 months of rent payments for active leases
  const activeLeases: Array<{
    leaseKey: string
    rent: number
    charges: number
    paymentMethod: 'virement' | 'prelevement' | 'cheque'
  }> = [
    { leaseKey: 'lease_t2_paris', rent: 950_00, charges: 120_00, paymentMethod: 'virement' },
    { leaseKey: 'lease_t3_lyon', rent: 1_100_00, charges: 150_00, paymentMethod: 'prelevement' },
    { leaseKey: 'lease_studio_marseille', rent: 550_00, charges: 60_00, paymentMethod: 'virement' },
    { leaseKey: 'lease_maison_lyon', rent: 1_800_00, charges: 200_00, paymentMethod: 'virement' },
    { leaseKey: 'lease_parking', rent: 150_00, charges: 10_00, paymentMethod: 'prelevement' },
    { leaseKey: 'lease_commercial', rent: 2_200_00, charges: 300_00, paymentMethod: 'virement' },
  ]

  const months = [
    { year: 2025, month: 1 },
    { year: 2025, month: 2 },
    { year: 2025, month: 3 },
    { year: 2025, month: 4 },
    { year: 2025, month: 5 },
    { year: 2025, month: 6 },
  ]

  for (const lease of activeLeases) {
    for (let i = 0; i < months.length; i++) {
      const m = months[i]
      const total = lease.rent + lease.charges
      const isLate = lease.leaseKey === 'lease_studio_marseille' && m.month === 4
      const isPartial = lease.leaseKey === 'lease_commercial' && m.month === 5

      let status: 'paid' | 'late' | 'partial' | 'pending'
      let amountPaid: number
      let paidDate: Date | null

      if (isLate) {
        status = 'late'
        amountPaid = 0
        paidDate = null
      } else if (isPartial) {
        status = 'partial'
        amountPaid = Math.round(total * 0.6)
        paidDate = ts(30 - i * 30 + 10)
      } else if (i === months.length - 1) {
        status = 'pending'
        amountPaid = 0
        paidDate = null
      } else {
        status = 'paid'
        amountPaid = total
        paidDate = ts(30 * (months.length - 1 - i) + 5)
      }

      await db.insert(rentPayments).values({
        id: generateId(),
        leaseId: leaseIds[lease.leaseKey],
        periodYear: m.year,
        periodMonth: m.month,
        rentAmount: lease.rent,
        chargesAmount: lease.charges,
        totalExpected: total,
        amountPaid,
        paidDate,
        paymentMethod: status === 'pending' || status === 'late' ? null : lease.paymentMethod,
        status,
        lateFee: isLate ? 40_00 : null,
        notes: isLate
          ? 'Relance envoyée le 15/04'
          : isPartial
            ? 'Solde attendu en fin de mois'
            : null,
        createdAt: ts(30 * (months.length - i)),
        updatedAt: ts(0),
      })
    }
  }
}

// ─── CHARGES ──────────────────────────────────────────────────────────────────

async function seedCharges(
  db: ReturnType<typeof getDb>,
  propertyIds: Record<string, string>,
  leaseIds: Record<string, string>,
) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(charges)
  if (existing.count > 0) return

  const chargeData = [
    // T2 Paris
    {
      propertyKey: 't2_paris11',
      leaseKey: 'lease_t2_paris',
      category: 'copropriety_fees' as const,
      description: 'Charges copropriété T1',
      amount: 180_00,
      daysAgo: 60,
      isRecurring: true,
      recurrencePeriod: 'quarterly' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 't2_paris11',
      leaseKey: 'lease_t2_paris',
      category: 'insurance' as const,
      description: 'Assurance PNO Paris 11',
      amount: 120_00,
      daysAgo: 200,
      isRecurring: true,
      recurrencePeriod: 'annual' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 't2_paris11',
      leaseKey: 'lease_t2_paris',
      category: 'property_tax' as const,
      description: 'Taxe foncière 2024',
      amount: 850_00,
      daysAgo: 120,
      isDeductible: true,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 't2_paris11',
      leaseKey: 'lease_t2_paris',
      category: 'maintenance' as const,
      description: 'Remplacement chauffe-eau',
      amount: 650_00,
      daysAgo: 45,
      isDeductible: true,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 't2_paris11',
      leaseKey: 'lease_t2_paris',
      category: 'electricity' as const,
      description: 'Électricité parties communes',
      amount: 45_00,
      daysAgo: 30,
      isRecurring: true,
      recurrencePeriod: 'monthly' as const,
      paidBy: 'owner' as const,
    },
    // T3 Lyon
    {
      propertyKey: 't3_lyon6',
      leaseKey: 'lease_t3_lyon',
      category: 'copropriety_fees' as const,
      description: 'Charges copropriété T2',
      amount: 250_00,
      daysAgo: 60,
      isRecurring: true,
      recurrencePeriod: 'quarterly' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 't3_lyon6',
      leaseKey: 'lease_t3_lyon',
      category: 'insurance' as const,
      description: 'Assurance PNO Lyon 6e',
      amount: 95_00,
      daysAgo: 180,
      isRecurring: true,
      recurrencePeriod: 'annual' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 't3_lyon6',
      leaseKey: 'lease_t3_lyon',
      category: 'property_tax' as const,
      description: 'Taxe foncière 2024',
      amount: 1_100_00,
      daysAgo: 110,
      isDeductible: true,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 't3_lyon6',
      leaseKey: 'lease_t3_lyon',
      category: 'repair' as const,
      description: 'Réparation fuite robinet cuisine',
      amount: 180_00,
      daysAgo: 20,
      isDeductible: true,
      paidBy: 'owner' as const,
    },
    // Studio Marseille
    {
      propertyKey: 'studio_marseille',
      leaseKey: 'lease_studio_marseille',
      category: 'copropriety_fees' as const,
      description: 'Charges copropriété studio',
      amount: 80_00,
      daysAgo: 90,
      isRecurring: true,
      recurrencePeriod: 'quarterly' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 'studio_marseille',
      leaseKey: 'lease_studio_marseille',
      category: 'insurance' as const,
      description: 'Assurance PNO Marseille',
      amount: 75_00,
      daysAgo: 300,
      isRecurring: true,
      recurrencePeriod: 'annual' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 'studio_marseille',
      leaseKey: 'lease_studio_marseille',
      category: 'property_tax' as const,
      description: 'Taxe foncière 2024',
      amount: 420_00,
      daysAgo: 100,
      isDeductible: true,
      paidBy: 'owner' as const,
    },
    // Maison Lyon
    {
      propertyKey: 'maison_lyon',
      leaseKey: 'lease_maison_lyon',
      category: 'insurance' as const,
      description: 'Assurance PNO maison Lyon',
      amount: 220_00,
      daysAgo: 150,
      isRecurring: true,
      recurrencePeriod: 'annual' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 'maison_lyon',
      leaseKey: 'lease_maison_lyon',
      category: 'property_tax' as const,
      description: 'Taxe foncière 2024',
      amount: 1_800_00,
      daysAgo: 95,
      isDeductible: true,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 'maison_lyon',
      leaseKey: 'lease_maison_lyon',
      category: 'maintenance' as const,
      description: 'Entretien chaudière annuel',
      amount: 180_00,
      daysAgo: 30,
      isDeductible: true,
      isRecurring: true,
      recurrencePeriod: 'annual' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 'maison_lyon',
      leaseKey: 'lease_maison_lyon',
      category: 'water' as const,
      description: 'Eau — trimestre T1 2025',
      amount: 120_00,
      daysAgo: 60,
      isRecurring: true,
      recurrencePeriod: 'quarterly' as const,
      paidBy: 'tenant' as const,
    },
    // Parking
    {
      propertyKey: 'parking_paris',
      category: 'property_tax' as const,
      description: 'Taxe foncière parking',
      amount: 120_00,
      daysAgo: 100,
      isDeductible: true,
      paidBy: 'owner' as const,
    },
    // Local commercial
    {
      propertyKey: 'local_commercial',
      leaseKey: 'lease_commercial',
      category: 'insurance' as const,
      description: 'Assurance local commercial',
      amount: 350_00,
      daysAgo: 120,
      isRecurring: true,
      recurrencePeriod: 'annual' as const,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 'local_commercial',
      leaseKey: 'lease_commercial',
      category: 'property_tax' as const,
      description: 'Taxe foncière 2024',
      amount: 2_200_00,
      daysAgo: 90,
      isDeductible: true,
      paidBy: 'owner' as const,
    },
    {
      propertyKey: 'local_commercial',
      leaseKey: 'lease_commercial',
      category: 'management_fees' as const,
      description: 'Honoraires gestion',
      amount: 200_00,
      daysAgo: 30,
      isRecurring: true,
      recurrencePeriod: 'monthly' as const,
      paidBy: 'owner' as const,
    },
  ]

  for (const c of chargeData) {
    await db.insert(charges).values({
      id: generateId(),
      propertyId: propertyIds[c.propertyKey],
      leaseId: c.leaseKey ? leaseIds[c.leaseKey] : null,
      category: c.category,
      description: c.description,
      amount: c.amount,
      date: ts(c.daysAgo),
      isDeductible: c.isDeductible ?? false,
      isRecurring: c.isRecurring ?? false,
      recurrencePeriod: c.recurrencePeriod ?? null,
      documentPath: null,
      paidBy: c.paidBy ?? null,
      notes: null,
      createdAt: ts(c.daysAgo),
      updatedAt: ts(c.daysAgo),
    })
  }
}

// ─── INVENTORIES ──────────────────────────────────────────────────────────────

async function seedInventories(db: ReturnType<typeof getDb>, leaseIds: Record<string, string>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(inventories)
  if (existing.count > 0) return null

  const inventoryIds: Record<string, string> = {}

  // Entry inventory for T2 Paris
  const entryId = generateId()
  await db.insert(inventories).values({
    id: entryId,
    leaseId: leaseIds.lease_t2_paris,
    type: 'entry',
    status: 'signed',
    date: ts(200),
    conductedBy: 'Marie Dupont',
    propertyCondition: 'good',
    generalNotes: "Appartement en bon état général. Quelques traces d'usure sur les parquets.",
    landlordSignature: 'data:image/svg+xml;base64,c2lnbmF0dXJl',
    tenantSignature: 'data:image/svg+xml;base64,c2lnbmF0dXJl',
    signedAt: ts(200),
    pdfPath: 'inventories/entry_t2_paris.pdf',
    createdAt: ts(200),
    updatedAt: ts(200),
  })
  inventoryIds.entry_t2 = entryId

  // Entry inventory for T3 Lyon
  const entryLyonId = generateId()
  await db.insert(inventories).values({
    id: entryLyonId,
    leaseId: leaseIds.lease_t3_lyon,
    type: 'entry',
    status: 'completed',
    date: ts(180),
    conductedBy: 'Sophie Martin',
    propertyCondition: 'good',
    generalNotes: 'Très bon état. Réfection peinture récente.',
    createdAt: ts(180),
    updatedAt: ts(180),
  })
  inventoryIds.entry_t3 = entryLyonId

  // Exit inventory for terminated lease
  const exitId = generateId()
  await db.insert(inventories).values({
    id: exitId,
    leaseId: leaseIds.lease_terminated,
    type: 'exit',
    status: 'signed',
    date: ts(210),
    conductedBy: 'Marie Dupont',
    propertyCondition: 'fair',
    generalNotes: "Usure normale. Traces d'accroches murales. Prévoir lessivage des murs.",
    landlordSignature: 'data:image/svg+xml;base64,c2lnbmF0dXJl',
    tenantSignature: 'data:image/svg+xml;base64,c2lnbmF0dXJl',
    signedAt: ts(210),
    pdfPath: 'inventories/exit_t2_paris_garcia.pdf',
    createdAt: ts(210),
    updatedAt: ts(210),
  })
  inventoryIds.exit_terminated = exitId

  // Draft intermediate for maison Lyon
  const interId = generateId()
  await db.insert(inventories).values({
    id: interId,
    leaseId: leaseIds.lease_maison_lyon,
    type: 'intermediate',
    status: 'draft',
    date: ts(5),
    conductedBy: 'Marie Dupont',
    propertyCondition: 'fair',
    generalNotes: 'Brouillon — état intermédiaire suite signalement locataire',
    createdAt: ts(5),
    updatedAt: ts(5),
  })
  inventoryIds.inter_maison = interId

  // ─── ROOMS & ITEMS for entry T2 ──────────────────────────────────────────
  const roomsData = [
    {
      name: 'Salon',
      type: 'living_room' as const,
      condition: 'good' as const,
      notes: 'Parquet en bon état',
    },
    {
      name: 'Cuisine',
      type: 'kitchen' as const,
      condition: 'good' as const,
      notes: 'Équipée, four et plaques récents',
    },
    {
      name: 'Chambre',
      type: 'bedroom' as const,
      condition: 'fair' as const,
      notes: "Trace d'humidité coin fenêtre",
    },
    { name: 'Salle de bain', type: 'bathroom' as const, condition: 'good' as const },
    { name: 'WC', type: 'toilet' as const, condition: 'good' as const },
    { name: 'Entrée', type: 'entrance' as const, condition: 'good' as const },
  ]

  const roomIds: string[] = []
  for (let i = 0; i < roomsData.length; i++) {
    const r = roomsData[i]
    const roomId = generateId()
    roomIds.push(roomId)
    await db.insert(inventoryRooms).values({
      id: roomId,
      inventoryId: entryId,
      roomName: r.name,
      roomType: r.type,
      overallCondition: r.condition,
      notes: r.notes ?? null,
      sortOrder: i,
    })
  }

  // Items for each room
  const itemsByRoom: Record<
    number,
    Array<{
      name: string
      type:
        | 'wall'
        | 'floor'
        | 'ceiling'
        | 'window'
        | 'door'
        | 'fixture'
        | 'appliance'
        | 'furniture'
        | 'other'
      condition: 'good' | 'fair' | 'poor' | 'new' | 'damaged'
      description?: string
      requiresRepair?: boolean
      repairEstimate?: number
    }>
  > = {
    0: [
      // Salon
      { name: 'Murs', type: 'wall', condition: 'good', description: 'Peinture blanche, bon état' },
      {
        name: 'Parquet',
        type: 'floor',
        condition: 'good',
        description: 'Parquet flottant, quelques rayures',
      },
      { name: 'Plafond', type: 'ceiling', condition: 'good' },
      {
        name: 'Fenêtre',
        type: 'window',
        condition: 'good',
        description: 'Double vitrage, volets roulants',
      },
      { name: "Porte d'entrée", type: 'door', condition: 'good' },
      { name: 'Luminaire', type: 'fixture', condition: 'good' },
      {
        name: 'Radiateur',
        type: 'fixture',
        condition: 'good',
        description: 'Radiateur électrique',
      },
    ],
    1: [
      // Cuisine
      { name: 'Murs', type: 'wall', condition: 'good' },
      { name: 'Carrelage', type: 'floor', condition: 'good' },
      {
        name: 'Four',
        type: 'appliance',
        condition: 'new',
        description: 'Four encastrable, installé 2024',
      },
      { name: 'Plaques induction', type: 'appliance', condition: 'new', description: '3 foyers' },
      { name: 'Évier', type: 'fixture', condition: 'good' },
      { name: 'Meubles hauts', type: 'furniture', condition: 'good' },
      { name: 'Meubles bas', type: 'furniture', condition: 'good' },
      {
        name: 'Hotte',
        type: 'appliance',
        condition: 'fair',
        description: 'Bruyante, à surveiller',
      },
    ],
    2: [
      // Chambre
      {
        name: 'Murs',
        type: 'wall',
        condition: 'fair',
        description: 'Léger balcon moisissure coin fenêtre nord',
      },
      { name: 'Parquet', type: 'floor', condition: 'good' },
      { name: 'Plafond', type: 'ceiling', condition: 'good' },
      { name: 'Fenêtre', type: 'window', condition: 'good' },
      { name: 'Porte', type: 'door', condition: 'good' },
      {
        name: 'Placard',
        type: 'furniture',
        condition: 'good',
        description: 'Placard coulissant 3 portes',
      },
    ],
    3: [
      // Salle de bain
      { name: 'Murs', type: 'wall', condition: 'good', description: 'Faïence murale' },
      { name: 'Carrelage', type: 'floor', condition: 'good' },
      {
        name: 'Douche',
        type: 'fixture',
        condition: 'good',
        description: 'Receveur extra-plat, paroi en verre',
      },
      { name: 'Lavabo', type: 'fixture', condition: 'good' },
      { name: 'WC suspendu', type: 'fixture', condition: 'good' },
      { name: 'Miroir', type: 'fixture', condition: 'good' },
    ],
    4: [
      // WC
      { name: 'Murs', type: 'wall', condition: 'good' },
      { name: 'Carrelage', type: 'floor', condition: 'good' },
      { name: 'WC', type: 'fixture', condition: 'good' },
      { name: 'Lavabo', type: 'fixture', condition: 'good' },
    ],
    5: [
      // Entrée
      { name: 'Murs', type: 'wall', condition: 'good' },
      { name: 'Parquet', type: 'floor', condition: 'good' },
      {
        name: "Porte d'entrée",
        type: 'door',
        condition: 'good',
        description: 'Porte blindée, serrure 3 points',
      },
      { name: 'Interphone', type: 'fixture', condition: 'good' },
    ],
  }

  for (const [roomIdx, items] of Object.entries(itemsByRoom)) {
    const roomId = roomIds[Number(roomIdx)]
    for (let j = 0; j < items.length; j++) {
      const item = items[j]
      await db.insert(inventoryItems).values({
        id: generateId(),
        roomId,
        itemName: item.name,
        itemType: item.type,
        condition: item.condition,
        description: item.description ?? null,
        photoPaths: null,
        requiresRepair: item.requiresRepair ?? false,
        repairEstimate: item.repairEstimate ?? null,
        notes: null,
        sortOrder: j,
      })
    }
  }

  // Attachments
  await db.insert(inventoryAttachments).values([
    {
      id: generateId(),
      inventoryId: entryId,
      roomId: roomIds[0],
      filePath: 'uploads/inventories/salon_photo1.jpg',
      fileName: 'salon_general.jpg',
      fileSize: 1_200_000,
      mimeType: 'image/jpeg',
      caption: 'Vue générale du salon',
      takenAt: ts(200),
    },
    {
      id: generateId(),
      inventoryId: entryId,
      roomId: roomIds[2],
      filePath: 'uploads/inventories/chambre_humidite.jpg',
      fileName: 'trace_humidite.jpg',
      fileSize: 850_000,
      mimeType: 'image/jpeg',
      caption: "Trace d'humidité coin fenêtre chambre",
      takenAt: ts(200),
    },
  ])

  return inventoryIds
}

// ─── LEASE DOCUMENTS ──────────────────────────────────────────────────────────

async function seedLeaseDocuments(db: ReturnType<typeof getDb>, leaseIds: Record<string, string>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(leaseDocuments)
  if (existing.count > 0) return

  const docs = [
    {
      leaseKey: 'lease_t2_paris',
      type: 'contract' as const,
      fileName: 'bail_moreau_2024.pdf',
      size: 450_000,
    },
    {
      leaseKey: 'lease_t2_paris',
      type: 'annexe' as const,
      fileName: 'annexe_etat_des_lieux.pdf',
      size: 320_000,
    },
    {
      leaseKey: 'lease_t2_paris',
      type: 'addendum' as const,
      fileName: 'avenant_indexation_2025.pdf',
      size: 120_000,
    },
    {
      leaseKey: 'lease_t3_lyon',
      type: 'contract' as const,
      fileName: 'bail_petit_2024.pdf',
      size: 480_000,
    },
    {
      leaseKey: 'lease_t3_lyon',
      type: 'annexe' as const,
      fileName: 'annexe_charges.pdf',
      size: 90_000,
    },
    {
      leaseKey: 'lease_studio_marseille',
      type: 'contract' as const,
      fileName: 'bail_mobility_rousseau.pdf',
      size: 350_000,
    },
    {
      leaseKey: 'lease_maison_lyon',
      type: 'contract' as const,
      fileName: 'bail_nguyen_2024.pdf',
      size: 520_000,
    },
    {
      leaseKey: 'lease_maison_lyon',
      type: 'annexe' as const,
      fileName: 'annexe_garage.pdf',
      size: 150_000,
    },
    {
      leaseKey: 'lease_commercial',
      type: 'contract' as const,
      fileName: 'bail_commercial_bio_sante.pdf',
      size: 680_000,
    },
    {
      leaseKey: 'lease_commercial',
      type: 'addendum' as const,
      fileName: 'avenant_clauses_particulieres.pdf',
      size: 200_000,
    },
    {
      leaseKey: 'lease_terminated',
      type: 'contract' as const,
      fileName: 'bail_garcia_2023.pdf',
      size: 460_000,
    },
    {
      leaseKey: 'lease_terminated',
      type: 'notice' as const,
      fileName: 'preavis_garcia_2024.pdf',
      size: 80_000,
    },
  ]

  for (const d of docs) {
    await db.insert(leaseDocuments).values({
      id: generateId(),
      leaseId:
        leaseIds[
          d.type === 'notice' || d.fileName.includes('garcia') ? 'lease_terminated' : d.leaseKey
        ],
      type: d.type,
      filePath: `leases/${d.fileName}`,
      fileName: d.fileName,
      fileSize: d.size,
      mimeType: 'application/pdf',
      uploadedAt: ts(200),
    })
  }
}

// ─── DOCUMENTS ────────────────────────────────────────────────────────────────

async function seedDocuments(
  db: ReturnType<typeof getDb>,
  tenantIds: Record<string, string>,
  propertyIds: Record<string, string>,
  leaseIds: Record<string, string>,
  ownerIds: Record<string, string>,
) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(documents)
  if (existing.count > 0) return

  const docs = [
    // Tenant docs
    {
      entityType: 'tenant' as const,
      entityIdKey: 'moreau',
      category: 'id_card',
      label: 'CNI Luc Moreau',
      status: 'valid' as const,
    },
    {
      entityType: 'tenant' as const,
      entityIdKey: 'moreau',
      category: 'proof_of_income',
      label: 'Bulletin de salaire 12/2024',
      status: 'valid' as const,
    },
    {
      entityType: 'tenant' as const,
      entityIdKey: 'petit',
      category: 'id_card',
      label: 'CNI Camille Petit',
      status: 'valid' as const,
    },
    {
      entityType: 'tenant' as const,
      entityIdKey: 'rousseau',
      category: 'id_card',
      label: 'CNI Antoine Rousseau',
      status: 'valid' as const,
    },
    {
      entityType: 'tenant' as const,
      entityIdKey: 'nguyen',
      category: 'id_card',
      label: 'CNI Linh Nguyen',
      status: 'valid' as const,
    },
    {
      entityType: 'tenant' as const,
      entityIdKey: 'garcia',
      category: 'id_card',
      label: 'CNI Elena Garcia',
      status: 'expired' as const,
      expiryDate: ts(-30),
    },

    // Property docs
    {
      entityType: 'property' as const,
      entityIdKey: 't2_paris11',
      category: 'dpe',
      label: 'DPE T2 Charonne',
      status: 'valid' as const,
      expiryDate: futureTs(165),
    },
    {
      entityType: 'property' as const,
      entityIdKey: 't3_lyon6',
      category: 'dpe',
      label: 'DPE T3 Part-Dieu',
      status: 'valid' as const,
      expiryDate: futureTs(215),
    },
    {
      entityType: 'property' as const,
      entityIdKey: 'studio_marseille',
      category: 'dpe',
      label: 'DPE Studio Marseille',
      status: 'expired' as const,
      expiryDate: ts(-60),
    },
    {
      entityType: 'property' as const,
      entityIdKey: 'studio_marseille',
      category: 'insurance_policy',
      label: 'Attestation assurance PNO',
      status: 'valid' as const,
      expiryDate: futureTs(100),
    },
    {
      entityType: 'property' as const,
      entityIdKey: 'maison_lyon',
      category: 'dpe',
      label: 'DPE Maison Lyon',
      status: 'valid' as const,
      expiryDate: futureTs(265),
    },
    {
      entityType: 'property' as const,
      entityIdKey: 'maison_lyon',
      category: 'amiante',
      label: 'Diagnostic amiante',
      status: 'valid' as const,
    },
    {
      entityType: 'property' as const,
      entityIdKey: 'local_commercial',
      category: 'dpe',
      label: 'DPE Local commercial',
      status: 'valid' as const,
      expiryDate: futureTs(115),
    },

    // Lease docs
    {
      entityType: 'lease' as const,
      entityIdKey: 'lease_t2_paris',
      category: 'attestation',
      label: 'Attestation assurance locataire Moreau',
      status: 'valid' as const,
      expiryDate: futureTs(180),
    },
    {
      entityType: 'lease' as const,
      entityIdKey: 'lease_t3_lyon',
      category: 'attestation',
      label: 'Attestation assurance locataire Petit',
      status: 'pending' as const,
    },
    {
      entityType: 'lease' as const,
      entityIdKey: 'lease_commercial',
      category: 'contract',
      label: 'Contrat de bail commercial Bio Santé',
      status: 'valid' as const,
    },
    {
      entityType: 'lease' as const,
      entityIdKey: 'lease_t2_paris',
      category: 'etat_des_lieux',
      label: 'État des lieux entrée T2 Paris — Moreau',
      status: 'valid' as const,
    },
    {
      entityType: 'lease' as const,
      entityIdKey: 'lease_t3_lyon',
      category: 'contract',
      label: 'Contrat de location T3 Lyon — Petit',
      status: 'valid' as const,
    },

    // Owner docs
    {
      entityType: 'owner' as const,
      entityIdKey: 'sci_lumiere',
      category: 'statuts',
      label: 'Statuts SCI Lumière',
      status: 'valid' as const,
    },
    {
      entityType: 'owner' as const,
      entityIdKey: 'sci_parisienne',
      category: 'statuts',
      label: 'Statuts SCI Parisienne',
      status: 'valid' as const,
    },
    {
      entityType: 'owner' as const,
      entityIdKey: 'bernard',
      category: 'kbis',
      label: 'Extrait Kbis Bernard Immobilier',
      status: 'valid' as const,
    },
  ]

  const idMap: Record<string, string> = { ...tenantIds, ...propertyIds, ...leaseIds, ...ownerIds }

  for (const d of docs) {
    await db.insert(documents).values({
      id: generateId(),
      entityType: d.entityType,
      entityId: idMap[d.entityIdKey],
      category: d.category,
      label: d.label,
      filePath: `documents/${d.entityType}s/${d.label.toLowerCase().replace(/\s+/g, '_')}.pdf`,
      fileName: `${d.label.toLowerCase().replace(/\s+/g, '_')}.pdf`,
      fileSize: 200_000 + Math.floor(Math.random() * 500_000),
      mimeType: 'application/pdf',
      expiryDate: d.expiryDate ?? null,
      status: d.status,
      requestedAt: d.status === 'pending' ? ts(10) : null,
      receivedAt: d.status === 'valid' ? ts(200) : null,
      notes: null,
      createdAt: ts(200),
      updatedAt: ts(0),
    })
  }
}

// ─── TASKS ────────────────────────────────────────────────────────────────────

async function seedTasks(
  db: ReturnType<typeof getDb>,
  propertyIds: Record<string, string>,
  leaseIds: Record<string, string>,
) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(tasks)
  if (existing.count > 0) return

  const tasksData = [
    {
      title: 'Commander nouveau DPE studio Marseille',
      category: 'administrative' as const,
      priority: 'high' as const,
      status: 'pending' as const,
      entityType: 'property',
      entityIdKey: 'studio_marseille',
      dueDate: ts(-10),
      description: 'DPE expiré depuis 60 jours — obligatoire pour bail en cours',
    },
    {
      title: 'Réparation fuite toiture maison Lyon',
      category: 'maintenance' as const,
      priority: 'urgent' as const,
      status: 'in_progress' as const,
      entityType: 'property',
      entityIdKey: 'maison_lyon',
      dueDate: ts(-5),
      description: 'Locataire a signalé infiltration après orage',
    },
    {
      title: 'Renouveler assurance PNO T2 Paris',
      category: 'financial' as const,
      priority: 'medium' as const,
      status: 'pending' as const,
      entityType: 'property',
      entityIdKey: 't2_paris11',
      dueDate: futureTs(30),
    },
    {
      title: 'Relance loyer impayé studio Marseille — avril',
      category: 'financial' as const,
      priority: 'high' as const,
      status: 'pending' as const,
      entityType: 'lease',
      entityIdKey: 'lease_studio_marseille',
      description: "Loyer d'avril 2025 non reçu, relance à envoyer",
    },
    {
      title: 'Préparer état des lieux intermédiaire maison Lyon',
      category: 'document' as const,
      priority: 'medium' as const,
      status: 'in_progress' as const,
      entityType: 'lease',
      entityIdKey: 'lease_maison_lyon',
    },
    {
      title: 'Vérifier indexation IRL bail T3 Lyon',
      category: 'legal' as const,
      priority: 'medium' as const,
      status: 'done' as const,
      entityType: 'lease',
      entityIdKey: 'lease_t3_lyon',
      description: 'Indexation effectuée le mois dernier — 3.21%',
    },
    {
      title: 'Obtenir attestation assurance locataire Petit',
      category: 'document' as const,
      priority: 'low' as const,
      status: 'pending' as const,
      entityType: 'lease',
      entityIdKey: 'lease_t3_lyon',
      dueDate: futureTs(15),
    },
    {
      title: 'Ravalement façade immeuble Charonne',
      category: 'maintenance' as const,
      priority: 'low' as const,
      status: 'cancelled' as const,
      entityType: 'property',
      entityIdKey: 't2_paris11',
      description: 'Reporté à 2026 — vote copropriété',
    },
    {
      title: 'Clôture comptable T1 2025',
      category: 'financial' as const,
      priority: 'medium' as const,
      status: 'done' as const,
      dueDate: ts(30),
    },
    {
      title: 'Réviser bail commercial — clause révision',
      category: 'legal' as const,
      priority: 'high' as const,
      status: 'pending' as const,
      entityType: 'lease',
      entityIdKey: 'lease_commercial',
      dueDate: futureTs(60),
      description: 'Bail 3-6-9, vérifier clause de révision triennale',
    },
  ]

  const idMap: Record<string, string> = { ...propertyIds, ...leaseIds }

  for (const t of tasksData) {
    await db.insert(tasks).values({
      id: generateId(),
      entityType: t.entityType ?? null,
      entityId: t.entityIdKey ? idMap[t.entityIdKey] : null,
      title: t.title,
      description: t.description ?? null,
      dueDate: t.dueDate ?? null,
      priority: t.priority,
      status: t.status,
      assignedTo: null,
      category: t.category,
      createdAt: ts(60),
      updatedAt: ts(0),
    })
  }
}

// ─── LEGAL UPDATES ────────────────────────────────────────────────────────────

async function seedLegalUpdates(db: ReturnType<typeof getDb>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(legalUpdates)
  if (existing.count > 0) return

  const legalData = [
    {
      source: 'service-public.fr' as const,
      sourceUrl: 'https://www.service-public.fr/particuliers/vosdroits/F1314',
      title: 'Réévaluation du plafond de loyer en zone tendue',
      summary:
        "Le plafond des loyers en zone tendue est réévalué de 3,26% pour 2025, conformément à l'IRL du 4e trimestre 2024.",
      category: 'rent' as const,
      effectiveDate: ts(30),
      impactLevel: 'minor' as const,
      status: 'reviewed' as const,
      fullContent: `Décret n° 2025-112 du 15 janvier 2025 relatif à la réévaluation des plafonds de loyer en zone tendue

NOR : TERL2501123D
Date de publication : 16 janvier 2025
Entrée en vigueur : 1er février 2025

Le Premier ministre,
Sur le rapport du ministre de la Transition écologique et de la Cohésion des territoires,
Vu la loi n° 89-467 du 6 juillet 1989 tendant à améliorer les rapports locatifs, notamment son article 17 ;
Vu la loi n° 2018-1021 du 23 novembre 2018 portant évolution du logement, de l'aménagement et du numérique, notamment son article 4 ;

Décrète :

Article 1
Le plafond des loyers applicable aux baux d'habitation conclus ou renouvelés en zone tendue, définie à l'article 17 de la loi du 6 juillet 1989 susvisée, est réévalu de 3,26 % pour l'année 2025.

Article 2
Cette réévaluation s'applique à compter du 1er février 2025 aux nouveaux baux et aux renouvellements. Pour les baux en cours, la révision ne peut intervenir qu'à la date anniversaire du bail, dans la limite de la variation de l'indice de référence des loyers (IRL) publié par l'INSEE.

Article 3
Le loyer de référence majoré et le loyer de référence minoré, fixés par commune et par type de logement, sont publiés sur le site de la préfecture de chaque zone concernée. En cas de dépassement du loyer de référence majoré, le locataire peut saisir la commission départementale de conciliation.

Article 4
Les zones tendues concernées par le présent décret sont les communes figurant sur la liste annexée au présent décret, incluant notamment Paris, Lyon, Lille, Bordeaux, Montpellier, Grenoble, et les communes des établissements publics de coopération intercommunale (EPCI) à fiscalité propre.

Article 5
Le présent décret entre en vigueur le 1er février 2025.

Fait à Paris, le 15 janvier 2025.

Pour référence : Décret n° 2025-112 du 15 janvier 2025, JORF n° 0014 du 16 janvier 2025, texte n° 1.`,
    },
    {
      source: 'legifrance' as const,
      sourceUrl: 'https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000050000000',
      title: 'Nouvelles obligations DPE — décret 2025',
      summary:
        "À partir du 1er janvier 2025, les logements classés F et G ne peuvent plus faire l'objet d'une nouvelle mise en location.",
      category: 'dpe' as const,
      effectiveDate: ts(0),
      impactLevel: 'major' as const,
      status: 'approved' as const,
      fullContent: `LOI n° 2025-891 du 30 décembre 2024 relative aux performance énergétiques des logements (loi Climat)

NOR : TRER2401234L
Date de publication : 31 décembre 2024
Entrée en vigueur : 1er janvier 2025

La loi Climat et Résilience adoptée en 2021 prévoit l'interdiction progressive de la location des logements les plus énergivores. Les dispositions suivantes entrent en vigueur au 1er janvier 2025.

Article 1 — Interdiction de mise en location des "passoires thermiques"

À compter du 1er janvier 2025, il est interdit de louer un logement classé F ou G selon le diagnostic de performance énergétique (DPE) établi selon la méthode en vigueur.

Cette interdiction s'applique :
- Aux nouveaux contrats de location conclus à compter de cette date ;
- Aux renouvellements de baux arrivant à échéance ;
- Aux remises en location après une période de vacance.

Sont toutefois dispensés les baux actuellement en cours jusqu'à leur échéance, sans possibilité de renouvellement sauf régularisation du DPE.

Article 2 — Calendrier d'application complémentaire

- 1er janvier 2025 : interdiction pour les logements classés G
- 1er janvier 2028 : interdiction pour les logements classés F
- 1er janvier 2034 : interdiction pour les logements classés E (mesure en discussion)

Article 3 — Obligations du bailleur

Le bailleur doit obligatoirement :
1. Réaliser un DPE conforme à la méthode réglementaire en vigueur
2. Joindre le DPE au contrat de bail lors de sa signature ou de son renouvellement
3. Afficher l'étiquette énergétique dans les annonces de location

En cas de manquement, le locataire peut demander une réduction de loyer et la résiliation du bail devant le juge des contentieux de la protection.

Article 4 — Aides financières

Les bailleurs réalisant des travaux de rénovation énergétique peuvent bénéficier de :
- MaPrimeRénov' (selon conditions de ressources)
- Certificats d'économies d'énergie (CEE)
- Éco-prêt à taux zéro
- Dégrèvement de taxe foncière (voir décret 2025-891 complémentaire)

Article 5 — Sanctions

Le non-respect de ces obligations est passible d'une amende administrative pouvant atteindre 5 000 € par logement concerné. La procédure de sanction est conduite par le préfet de département après mise en demeure.

Pour référence : Loi n° 2025-891 du 30 décembre 2024, JORF n° 0305 du 31 décembre 2024, texte n° 1.`,
      affectedAreas: '["studio_marseille"]',
      aiAnalysis:
        "Le studio Marseille (classe F) est directement impacté. Des travaux d'isolation sont obligatoires avant toute relocation.",
      aiRecommendation:
        "Planifier des travaux d'isolation (estimation 8 000-12 000€) avant la fin du bail mobilité en cours.",
    },
    {
      source: 'anil' as const,
      sourceUrl: 'https://www.anil.org/actualites/contrat-location-meublee-2025',
      title: 'Mise à jour du modèle de contrat de location meublée',
      summary:
        'Nouveau modèle de contrat type pour la location meublée à usage de résidence principale, applicable depuis le 1er janvier 2025.',
      category: 'lease_type' as const,
      effectiveDate: ts(10),
      impactLevel: 'info' as const,
      status: 'detected' as const,
      fullContent: `Arrêté du 28 décembre 2024 portant approbation du nouveau modèle de contrat type de location meublée

NOR : TRER2412345A
Date de publication : 30 décembre 2024

La ministre de la Transition écologique et de la Cohésion des territoires,

Vu la loi n° 89-467 du 6 juillet 1989 modifiée, notamment son article 25-11 ;
Vu le décret n° 2015-487 du 30 avril 2015 modifié fixant les contrats types de location meublée ;

Arrête :

Article 1
Est approuvé le modèle de contrat type de location meublée à usage de résidence principale annexé au présent arrêté. Ce contrat type remplace le modèle en vigueur depuis 2015.

Article 2
Le nouveau contrat type intègre les évolutions législatives suivantes :
- Mention obligatoire du DPE et de la classe énergétique
- Information du locataire sur les modalités de répartition des charges recoverables
- Clause de résiliation adaptée aux baux mobilité
- Encadrement de la caution (limitée à 2 mois en zone tendue)
- Délai de préavis réduit à 1 mois en cas de perte d'emploi ou d'obtention d'un premier emploi

Article 3
Le contrat type comprend obligatoirement les annexes suivantes :
- État des lieux d'entrée
- DPE en cours de validité
- Diagnostic électricité (si installation de plus de 15 ans)
- Diagnostic gaz (si installation gaz)
- État des risques naturels et technologiques (ERNT)
- Liste du mobilier fourni (minimum réglementaire)

Article 4
Les contrats conclus à compter du 1er mars 2025 doivent obligatoirement utiliser ce nouveau modèle. Les baux en cours ne sont pas concernés.

Article 5
Le présent arrêté entre en vigueur le 1er janvier 2025. Il sera publié au Journal officiel de la République française.

Fait à Paris, le 28 décembre 2024.

Pour référence : Arrêté du 28 décembre 2024, JORF n° 0304 du 30 décembre 2024.`,
    },
    {
      source: 'service-public.fr' as const,
      sourceUrl: 'https://www.service-public.fr/particuliers/vosdroits/F31367',
      title: 'Augmentation du montant maximal de la caution solidaire',
      summary:
        'Le montant de la caution solidaire est désormais limité à 2 mois de loyer hors charges en zone tendue (contre 1 mois précédemment pour les organismes Visale).',
      category: 'deposit' as const,
      effectiveDate: futureTs(30),
      impactLevel: 'minor' as const,
      status: 'detected' as const,
      fullContent: `Décret n° 2025-156 du 22 janvier 2025 relatif au plafond de la caution en location

NOR : TRER2501156D
Date de publication : 24 janvier 2025
Entrée en vigueur : 1er mars 2025

Le ministre de l'Économie, des Finances et de la Souveraineté industrielle et numérique,
La ministre de la Transition écologique et de la Cohésion des territoires,

Vu la loi n° 89-467 du 6 juillet 1989 modifiée tendant à améliorer les rapports locatifs, notamment son article 22 ;

Décrètent :

Article 1
Le montant du dépôt de garantie exigé par le bailleur d'un logement situé en zone tendue, telle que définie par le décret n° 2013-392 du 10 mai 2013, ne peut excéder deux mois de loyer en principal, à l'exclusion des charges locatives.

Article 2
Cette mesure s'applique aux contrats de location conclus à compter du 1er mars 2025. Les baux en cours ne sont pas affectés.

Article 3
Pour les logements situés hors zone tendue, le plafond reste fixé à un mois de loyer en principal.

Article 4
Le dépôt de garantie doit être restitué au locataire dans un délai maximal :
- D'un mois en l'absence de dégradation constatée à l'état des lieux de sortie
- De deux mois si des dégradations sont constatées et justifient des retenues

En cas de retard dans la restitution, le bailleur doit verser au locataire une indemnité égale à 10 % du loyer mensuel par mois de retard.

Article 5
Le bailleur peut, à sa convenance, accepter la caution solidaire d'un tiers ou d'un organisme (Visale, Garantie Visale, Ungaranti, etc.). Le cautionnement ne peut excéder 36 mois.

Pour référence : Décret n° 2025-156 du 22 janvier 2025, JORF n° 0020 du 24 janvier 2025, texte n° 12.`,
    },
    {
      source: 'manual' as const,
      title: 'Réforme de la taxe foncière 2025 — dégrèvement pour travaux énergétiques',
      summary:
        'Un dégrèvement de taxe foncière de 25 à 100% est applicable pour les travaux de rénovation énergétique réalisés en 2024-2025.',
      category: 'tax' as const,
      effectiveDate: ts(60),
      impactLevel: 'major' as const,
      status: 'applied' as const,
      appliedChanges:
        '{"type": "tax_relief", "properties": ["maison_lyon"], "estimated_savings": 450}',
    },
  ]

  for (const l of legalData) {
    await db.insert(legalUpdates).values({
      id: generateId(),
      source: l.source,
      sourceUrl: l.sourceUrl ?? null,
      title: l.title,
      summary: l.summary,
      fullContent: l.fullContent ?? null,
      category: l.category,
      effectiveDate: l.effectiveDate ?? null,
      impactLevel: l.impactLevel,
      affectedAreas: l.affectedAreas ?? null,
      aiAnalysis: l.aiAnalysis ?? null,
      aiRecommendation: l.aiRecommendation ?? null,
      status: l.status,
      reviewedBy: l.status !== 'detected' ? 'admin@locagest.fr' : null,
      reviewedAt: l.status !== 'detected' ? ts(15) : null,
      appliedChanges: l.appliedChanges ?? null,
      detectedAt: ts(30),
      updatedAt: ts(5),
    })
  }
}

// ─── NOTIFICATION CONFIG & LOG ────────────────────────────────────────────────

async function seedNotifications(db: ReturnType<typeof getDb>) {
  const [existingConfig] = await db
    .select({ count: sql<number>`count(*)` })
    .from(notificationConfig)
  if (existingConfig.count > 0) return

  await db.insert(notificationConfig).values([
    {
      id: generateId(),
      channel: 'email',
      enabled: true,
      config: '{"host": "smtp.example.fr", "port": 587, "from": "locagest@example.fr"}',
      createdAt: ts(300),
      updatedAt: ts(10),
    },
    {
      id: generateId(),
      channel: 'ntfy',
      enabled: false,
      config: '{"url": "https://ntfy.sh", "topic": "locagest-alerts"}',
      createdAt: ts(300),
      updatedAt: ts(300),
    },
  ])

  // Notification logs
  const [existingLog] = await db.select({ count: sql<number>`count(*)` }).from(notificationsLog)
  if (existingLog.count > 0) return

  const logs = [
    {
      type: 'rent_late' as const,
      title: 'Loyer en retard',
      message: "Le loyer du studio Marseille (avril 2025) n'a pas été reçu.",
      recipient: 'admin@locagest.fr',
      status: 'sent' as const,
      daysAgo: 25,
    },
    {
      type: 'rent_late' as const,
      title: 'Relance loyer impayé',
      message: "Rappel envoyé à Antoine Rousseau pour le loyer d'avril.",
      recipient: 'antoine.rousseau@email.fr',
      status: 'sent' as const,
      daysAgo: 20,
    },
    {
      type: 'document_expiry' as const,
      title: 'DPE expiré',
      message: 'Le DPE du studio Marseille est expiré depuis plus de 30 jours.',
      recipient: 'admin@locagest.fr',
      status: 'sent' as const,
      daysAgo: 30,
    },
    {
      type: 'lease_event' as const,
      title: 'Fin de bail mobilité',
      message: 'Le bail mobilité de Antoine Rousseau se termine dans 30 jours.',
      recipient: 'admin@locagest.fr',
      status: 'sent' as const,
      daysAgo: 40,
    },
    {
      type: 'legal_update' as const,
      title: 'Nouvelle réglementation DPE',
      message: 'Nouveau décret : interdiction de location des logements F et G à partir de 2025.',
      recipient: 'admin@locagest.fr',
      status: 'sent' as const,
      daysAgo: 15,
    },
    {
      type: 'rent_revision' as const,
      title: 'Révision de loyer IRL',
      message: 'Le loyer du T3 Lyon est éligible à une révision IRL (+3.21%).',
      recipient: 'admin@locagest.fr',
      status: 'sent' as const,
      daysAgo: 35,
    },
    {
      type: 'task' as const,
      title: 'Tâche urgente',
      message: 'Réparation toiture maison Lyon — intervention planifiée.',
      recipient: 'manager@locagest.fr',
      status: 'sent' as const,
      daysAgo: 5,
    },
    {
      type: 'system' as const,
      title: 'Bienvenue sur LocaGest',
      message: "Votre instance LocaGest est prête. N'hésitez pas à configurer les notifications.",
      recipient: 'admin@locagest.fr',
      status: 'sent' as const,
      daysAgo: 365,
    },
  ]

  for (const log of logs) {
    await db.insert(notificationsLog).values({
      id: generateId(),
      channel: 'email',
      type: log.type,
      title: log.title,
      message: log.message,
      recipient: log.recipient,
      entityType: null,
      entityId: null,
      status: log.status,
      sentAt: ts(log.daysAgo),
    })
  }
}

// ─── AI CONVERSATIONS ─────────────────────────────────────────────────────────

async function seedAiConversations(
  db: ReturnType<typeof getDb>,
  userIds: Record<string, string>,
  leaseIds: Record<string, string>,
) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(aiConversations)
  if (existing.count > 0) return

  const adminId = userIds['admin@locagest.fr']

  const conv1Id = generateId()
  const conv2Id = generateId()

  await db.insert(aiConversations).values([
    {
      id: conv1Id,
      userId: adminId,
      title: 'Question sur la révision de loyer',
      contextType: 'legal_question',
      createdAt: ts(50),
      updatedAt: ts(48),
    },
    {
      id: conv2Id,
      userId: adminId,
      title: 'Analyse du bail commercial',
      contextType: 'lease_analysis',
      contextEntityType: 'lease',
      contextEntityId: leaseIds.lease_commercial,
      createdAt: ts(20),
      updatedAt: ts(18),
    },
  ])

  await db.insert(aiMessages).values([
    // Conv 1
    {
      id: generateId(),
      conversationId: conv1Id,
      role: 'user',
      content:
        "Comment calculer la révision annuelle de loyer avec l'IRL pour un bail résidentiel ?",
      createdAt: ts(50),
    },
    {
      id: generateId(),
      conversationId: conv1Id,
      role: 'assistant',
      content:
        "La révision annuelle de loyer se calcule ainsi :\n\nNouveau loyer = Loyer actuel × (IRL du trimestre concerné / IRL du même trimestre de l'année précédente)\n\nPar exemple, si le loyer est de 950€ et que l'IRL a augmenté de 2.99% :\n- Nouveau loyer = 950 × 1.0299 = 978.41€\n\nConditions :\n1. Le bail doit contenir une clause de révision\n2. La révision ne peut intervenir qu'une fois par an, à la date anniversaire du bail\n3. Le propriétaire dispose d'un an après la date de révision pour l'appliquer, passé ce délai la révision est perdue\n4. L'augmentation est plafonnée à la variation de l'IRL",
      model: 'localllm',
      tokensUsed: 350,
      createdAt: ts(50),
    },
    {
      id: generateId(),
      conversationId: conv1Id,
      role: 'user',
      content: "Et si le locataire refuse l'augmentation ?",
      createdAt: ts(49),
    },
    {
      id: generateId(),
      conversationId: conv1Id,
      role: 'assistant',
      content:
        "Si la clause de révision figure dans le bail et que le calcul est conforme à l'IRL, le locataire ne peut pas refuser l'augmentation. Voici la procédure :\n\n1. Envoyer un courrier recommandé avec AR précisant le nouveau montant et le calcul\n2. Le locataire a 2 mois pour contester devant la commission départementale de conciliation\n3. En cas d'échec, le litige peut être porté devant le juge des contentieux de la protection\n\nMotifs de contestation possibles : erreur de calcul, révision appliquée hors délai d'un an, absence de clause dans le bail.\n\nConseil : conservez toujours la preuve de l'envoi du courrier de révision.",
      model: 'localllm',
      tokensUsed: 280,
      createdAt: ts(49),
    },
    // Conv 2
    {
      id: generateId(),
      conversationId: conv2Id,
      role: 'user',
      content: 'Peux-tu analyser les clauses importantes de ce bail commercial ?',
      createdAt: ts(20),
    },
    {
      id: generateId(),
      conversationId: conv2Id,
      role: 'assistant',
      content:
        "Voici les points clés à vérifier dans votre bail commercial :\n\n1. **Clause de révision triennale** : Votre bail est un 3-6-9. La révision intervient tous les 3 ans selon l'indice ICCIL (ou ILC selon l'activité).\n\n2. **Pas de porte / Droit d'entrée** : Vérifiez si un pas de porte a été versé. Il peut être récupéré partiellement en cas de départ.\n\n3. **Clause résolutoire** : Conditions de résiliation pour impayés (généralement après commandement de payer).\n\n4. **Destination des lieux** : L'activité exercée doit être conforme à la clause d'exclusivité et à la destination autorisée.\n\n5. **Travaux et charges** : Répartition entre bailleur et preneur. En commercial, le preneur peut supporter les grosses réparations via le contrat.\n\nSouhaitez-vous que j'approfondisse un point en particulier ?",
      model: 'localllm',
      tokensUsed: 420,
      createdAt: ts(20),
    },
  ])
}

// ─── SETTINGS ─────────────────────────────────────────────────────────────────

async function seedSettings(db: ReturnType<typeof getDb>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(settings)
  if (existing.count > 0) return

  await db.insert(settings).values([
    { key: 'app_name', value: 'LocaGest', updatedAt: ts(300) },
    { key: 'default_payment_day', value: '1', updatedAt: ts(300) },
    { key: 'currency', value: 'EUR', updatedAt: ts(300) },
    { key: 'locale', value: 'fr-FR', updatedAt: ts(300) },
    { key: 'irl_auto_check', value: 'true', updatedAt: ts(300) },
    { key: 'legal_rss_enabled', value: 'true', updatedAt: ts(300) },
    { key: 'document_expiry_warning_days', value: '30', updatedAt: ts(300) },
  ])
}

// ─── DOCUMENT IMPORT JOBS ─────────────────────────────────────────────────────

async function seedDocumentImportJobs(db: ReturnType<typeof getDb>) {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(documentImportJobs)
  if (existing.count > 0) return

  await db.insert(documentImportJobs).values([
    {
      id: generateId(),
      status: 'confirmed',
      filePath: 'uploads/import/bail_import_scan.pdf',
      fileName: 'scan_bail_paris_2023.pdf',
      fileSize: 2_400_000,
      mimeType: 'application/pdf',
      detectedType: 'contrat_de_location',
      detectedCategory: 'contract',
      aiAnalysis:
        'Document identifié comme un contrat de bail résidentiel. Parties identifiées : propriétaire et locataire. Loyer mensuel détecté. Dates de début et fin identifiées.',
      extractedData:
        '{"parties":["Pierre Dupont","Elena Garcia"],"loyer_mensuel":920,"charges":110,"date_debut":"2023-06-01","date_fin":null,"type":"residential"}',
      suggestedEntityType: 'lease',
      suggestedEntityId: 'auto-detected',
      suggestedLabel: 'Contrat de bail importé — scan 2023',
      confirmedEntityType: 'lease',
      confirmedEntityId: 'auto-detected',
      confirmedCategory: 'contract',
      confirmedLabel: 'Contrat de bail importé — scan 2023',
      resultingDocumentId: null,
      createdAt: ts(15),
      updatedAt: ts(10),
    },
    {
      id: generateId(),
      status: 'review',
      filePath: 'uploads/import/etat_lieux_marseille.pdf',
      fileName: 'photo_etat_lieux_marseille.pdf',
      fileSize: 3_800_000,
      mimeType: 'application/pdf',
      detectedType: 'etat_des_lieux',
      detectedCategory: 'etat_des_lieux',
      aiAnalysis:
        "Document identifié comme un état des lieux d'entrée. Pièces listées : cuisine, chambre, salle de bain. État général mentionné. Photos incluses.",
      extractedData:
        '{"type":"entry","pieces":["cuisine","chambre","salle_de_bain"],"etat_general":"bon","date":"2024-09-15"}',
      suggestedEntityType: 'lease',
      suggestedEntityId: 'auto-detected',
      suggestedLabel: 'État des lieux entrée — Marseille',
      createdAt: ts(2),
      updatedAt: ts(1),
    },
  ])
}

// ─── IRL HISTORY ──────────────────────────────────────────────────────────────

async function seedIrlHistory(db: ReturnType<typeof getDb>): Promise<void> {
  const existing = await db.select({ count: sql<number>`count(*)` }).from(irlHistory)
  if (existing[0].count > 0) return

  const irlValues: Array<{ quarter: string; value: number }> = [
    { quarter: '2026_T1', value: 146.6 },
    { quarter: '2025_T4', value: 145.78 },
    { quarter: '2025_T3', value: 145.77 },
    { quarter: '2025_T2', value: 146.68 },
    { quarter: '2025_T1', value: 145.47 },
    { quarter: '2024_T4', value: 144.64 },
    { quarter: '2024_T3', value: 144.51 },
    { quarter: '2024_T2', value: 145.17 },
    { quarter: '2024_T1', value: 143.46 },
    { quarter: '2023_T4', value: 142.06 },
    { quarter: '2023_T3', value: 141.03 },
    { quarter: '2023_T2', value: 140.59 },
    { quarter: '2023_T1', value: 138.61 },
  ]

  await db.insert(irlHistory).values(
    irlValues.map((v) => ({
      quarter: v.quarter,
      value: v.value,
      source: 'insee' as const,
      fetchedAt: ts(1),
    })),
  )
}

// ─── USER-OWNER LINKS ────────────────────────────────────────────────────────

async function seedUserOwners(
  db: ReturnType<typeof getDb>,
  userIds: Record<string, string>,
  ownerIds: Record<string, string>,
): Promise<void> {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(userOwners)
  if (existing.count > 0) return

  const adminUserId = userIds['admin@locagest.fr']
  const managerUserId = userIds['manager@locagest.fr']
  const viewerUserId = userIds['viewer@locagest.fr']

  const links: Array<{ userId: string; ownerId: string }> = []

  if (adminUserId) {
    for (const ownerId of Object.values(ownerIds)) {
      links.push({ userId: adminUserId, ownerId })
    }
  }

  if (managerUserId && ownerIds.dupont) {
    links.push({ userId: managerUserId, ownerId: ownerIds.dupont })
  }
  if (managerUserId && ownerIds.sci_parisienne) {
    links.push({ userId: managerUserId, ownerId: ownerIds.sci_parisienne })
  }

  if (viewerUserId && ownerIds.sci_parisienne) {
    links.push({ userId: viewerUserId, ownerId: ownerIds.sci_parisienne })
  }
  if (viewerUserId && ownerIds.martin) {
    links.push({ userId: viewerUserId, ownerId: ownerIds.martin })
  }

  if (links.length > 0) {
    await db.insert(userOwners).values(links)
  }
}

async function seedTenantEmails(
  db: ReturnType<typeof getDb>,
  tenantIds: Record<string, string>,
): Promise<void> {
  const [existing] = await db.select({ count: sql<number>`count(*)` }).from(tenantEmails)
  if (existing.count > 0) return

  const tenantKeys = Object.keys(tenantIds)
  if (tenantKeys.length === 0) return

  const now = new Date()
  const emails = tenantKeys.slice(0, 4).flatMap((key, i) => {
    const tid = tenantIds[key]
    if (!tid) return []
    return [
      {
        id: `semail_${key}_1`,
        tenantId: tid,
        subject: i === 0 ? 'Bienvenue dans votre nouveau logement' : 'Rappel — Loyer du mois',
        body:
          i === 0
            ? "Bonjour,\n\nBienvenue dans votre nouveau logement ! N'hésitez pas à nous contacter pour toute question.\n\nCordialement,\nLocaGest"
            : 'Bonjour,\n\nNous vous rappelons que le loyer du mois est dû. Merci de procéder au règlement.\n\nCordialement,\nLocaGest',
        status: i === 0 ? 'replied' : 'sent',
        fromEmail: 'locagest@example.fr',
        toEmail: `${key}@example.fr`,
        sentAt: new Date(now.getTime() - (i + 1) * 86400000 * 7),
        repliedAt: i === 0 ? new Date(now.getTime() - 86400000 * 5) : null,
        createdAt: new Date(now.getTime() - (i + 1) * 86400000 * 7),
        updatedAt: now,
      },
    ]
  })

  if (emails.length > 0) {
    await db.insert(tenantEmails).values(emails)
  }
}

// ─── MAIN SEED FUNCTION ───────────────────────────────────────────────────────

export async function runSeed(): Promise<{ seeded: string[]; skipped: string[] }> {
  const db = getDb()
  const seeded: string[] = []
  const skipped: string[] = []

  const sections: Array<{ name: string; fn: () => Promise<unknown> }> = [
    {
      name: 'settings',
      fn: async () => {
        await seedSettings(db)
      },
    },
    { name: 'users', fn: async () => seedUsers(db) },
    { name: 'owners', fn: async () => seedOwners(db) },
    { name: 'notifications_config', fn: async () => seedNotifications(db) },
    { name: 'legal_updates', fn: async () => seedLegalUpdates(db) },
    { name: 'irl_history', fn: async () => seedIrlHistory(db) },
  ]

  // Phase 1: independent sections
  const phase1Results: Record<string, unknown> = {}
  for (const s of sections) {
    const [before] = await db
      .select({ count: sql<number>`count(*)` })
      .from(
        s.name === 'settings'
          ? settings
          : s.name === 'users'
            ? users
            : s.name === 'owners'
              ? owners
              : s.name === 'notifications_config'
                ? notificationConfig
                : s.name === 'irl_history'
                  ? irlHistory
                  : legalUpdates,
      )
    phase1Results[s.name] = await s.fn()
    const [after] = await db
      .select({ count: sql<number>`count(*)` })
      .from(
        s.name === 'settings'
          ? settings
          : s.name === 'users'
            ? users
            : s.name === 'owners'
              ? owners
              : s.name === 'notifications_config'
                ? notificationConfig
                : s.name === 'irl_history'
                  ? irlHistory
                  : legalUpdates,
      )
    if (after.count > before.count) {
      seeded.push(s.name)
    } else {
      skipped.push(s.name)
    }
  }

  const ownerIds = phase1Results.owners as Record<string, string> | null
  const userIds = phase1Results.users as Record<string, string>

  // Phase 1.5: user-owner links (needs users + owners)
  if (ownerIds && userIds) {
    const linkCountBefore = (await db.select({ count: sql<number>`count(*)` }).from(userOwners))[0]
      .count
    await seedUserOwners(db, userIds, ownerIds)
    const linkCountAfter = (await db.select({ count: sql<number>`count(*)` }).from(userOwners))[0]
      .count
    linkCountAfter > linkCountBefore ? seeded.push('user_owners') : skipped.push('user_owners')
  }

  // Phase 2: properties (needs owners)
  const propCountBefore = (await db.select({ count: sql<number>`count(*)` }).from(properties))[0]
    .count
  const propertyIds = await seedProperties(db, ownerIds ?? {})
  const propCountAfter = (await db.select({ count: sql<number>`count(*)` }).from(properties))[0]
    .count
  propCountAfter > propCountBefore ? seeded.push('properties') : skipped.push('properties')

  // Phase 2: tenants (independent)
  const tenCountBefore = (await db.select({ count: sql<number>`count(*)` }).from(tenants))[0].count
  const tenantIds = await seedTenants(db)
  const tenCountAfter = (await db.select({ count: sql<number>`count(*)` }).from(tenants))[0].count
  tenCountAfter > tenCountBefore ? seeded.push('tenants') : skipped.push('tenants')

  // Phase 3: leases (needs properties + tenants)
  if (propertyIds && tenantIds) {
    const leaseCountBefore = (await db.select({ count: sql<number>`count(*)` }).from(leases))[0]
      .count
    const leaseIds = await seedLeases(db, propertyIds, tenantIds)
    const leaseCountAfter = (await db.select({ count: sql<number>`count(*)` }).from(leases))[0]
      .count
    leaseCountAfter > leaseCountBefore ? seeded.push('leases') : skipped.push('leases')

    if (leaseIds) {
      // Phase 4: dependent data
      const dependentSections: Array<{ name: string; fn: () => Promise<void> }> = [
        {
          name: 'rent_payments',
          fn: async () => {
            await seedRentPayments(db, leaseIds)
          },
        },
        {
          name: 'charges',
          fn: async () => {
            await seedCharges(db, propertyIds, leaseIds)
          },
        },
        {
          name: 'inventories',
          fn: async () => {
            await seedInventories(db, leaseIds)
          },
        },
        {
          name: 'lease_documents',
          fn: async () => {
            await seedLeaseDocuments(db, leaseIds)
          },
        },
        {
          name: 'documents',
          fn: async () => {
            await seedDocuments(db, tenantIds, propertyIds, leaseIds, ownerIds ?? {})
          },
        },
        {
          name: 'document_import_jobs',
          fn: async () => {
            await seedDocumentImportJobs(db)
          },
        },
        {
          name: 'tasks',
          fn: async () => {
            await seedTasks(db, propertyIds, leaseIds)
          },
        },
        {
          name: 'ai_conversations',
          fn: async () => {
            await seedAiConversations(db, userIds, leaseIds)
          },
        },
        {
          name: 'tenant_emails',
          fn: async () => {
            await seedTenantEmails(db, tenantIds)
          },
        },
      ]

      for (const s of dependentSections) {
        const beforeCount = await getTableCount(db, s.name)
        await s.fn()
        const afterCount = await getTableCount(db, s.name)
        afterCount > beforeCount ? seeded.push(s.name) : skipped.push(s.name)
      }
    }
  }

  return { seeded, skipped }
}

async function getTableCount(db: ReturnType<typeof getDb>, section: string): Promise<number> {
  const tableMap: Record<
    string,
    | typeof rentPayments
    | typeof charges
    | typeof inventories
    | typeof leaseDocuments
    | typeof documents
    | typeof documentImportJobs
    | typeof tasks
    | typeof aiConversations
    | typeof tenantEmails
  > = {
    rent_payments: rentPayments,
    charges: charges,
    inventories: inventories,
    lease_documents: leaseDocuments,
    documents: documents,
    document_import_jobs: documentImportJobs,
    tasks: tasks,
    ai_conversations: aiConversations,
    tenant_emails: tenantEmails,
  }
  const table = tableMap[section]
  if (!table) return 0
  const [result] = await db.select({ count: sql<number>`count(*)` }).from(table)
  return result.count
}
