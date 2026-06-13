import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Inventory, InventoryItem, InventoryRoom } from '@locagest/shared'
import PDFDocument from 'pdfkit'
import type { BilanComptable } from './bilan.ts'
import type { LeaseContractData } from './lease-contract.ts'
import type { QuittanceData } from './quittance.ts'

type RoomWithItems = InventoryRoom & { items: InventoryItem[] }

const PDF_DIR = resolve(process.cwd(), 'data', 'pdfs')

const INVENTORY_TYPE_LABELS: Record<string, string> = {
  entry: "État des lieux d'entrée",
  exit: 'État des lieux de sortie',
  intermediate: 'État des lieux intermédiaire',
}

const ROOM_TYPE_LABELS: Record<string, string> = {
  living_room: 'Salon / Séjour',
  kitchen: 'Cuisine',
  bedroom: 'Chambre',
  bathroom: 'Salle de bain',
  toilet: 'WC',
  entrance: 'Entrée / Couloir',
  balcony: 'Balcon / Terrasse',
  garage: 'Garage',
  other: 'Autre',
}

const CONDITION_LABELS: Record<string, string> = {
  new: 'Neuf',
  good: 'Bon état',
  fair: 'État correct',
  poor: 'Mauvais état',
  damaged: 'Dégradé',
}

export async function generateInventoryPdf(
  inventory: Inventory & { rooms: RoomWithItems[] },
): Promise<string> {
  await mkdir(PDF_DIR, { recursive: true })

  const fileName = `inventory-${inventory.id}.pdf`
  const filePath = resolve(PDF_DIR, fileName)

  return new Promise((resolvePromise, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
    })
    const chunks: Buffer[] = []

    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', async () => {
      const buffer = Buffer.concat(chunks)
      await writeFile(filePath, buffer)
      resolvePromise(fileName)
    })
    doc.on('error', reject)

    const pageWidth = doc.page.width - 100

    doc.fontSize(20).font('Helvetica-Bold')
    doc.text(INVENTORY_TYPE_LABELS[inventory.type] ?? inventory.type, { align: 'center' })

    doc.moveDown(0.5)
    doc.fontSize(10).font('Helvetica')
    doc.text(
      `Date: ${inventory.date ? new Date(inventory.date).toLocaleDateString('fr-FR') : 'Non définie'}`,
      { align: 'center' },
    )
    doc.text(`Réalisé par: ${inventory.conductedBy ?? 'Non renseigné'}`, { align: 'center' })
    doc.text(`Statut: ${inventory.status}`, { align: 'center' })

    if (inventory.propertyCondition) {
      doc.text(
        `État général du logement: ${CONDITION_LABELS[inventory.propertyCondition] ?? inventory.propertyCondition}`,
        { align: 'center' },
      )
    }

    doc.moveDown(1)
    doc
      .moveTo(50, doc.y)
      .lineTo(50 + pageWidth, doc.y)
      .stroke()
    doc.moveDown(0.5)

    for (const room of inventory.rooms) {
      if (doc.y > 650) doc.addPage()

      doc.fontSize(14).font('Helvetica-Bold')
      doc.text(`${room.roomName} (${ROOM_TYPE_LABELS[room.roomType] ?? room.roomType})`)

      if (room.overallCondition) {
        doc.fontSize(10).font('Helvetica')
        doc.text(
          `État général: ${CONDITION_LABELS[room.overallCondition] ?? room.overallCondition}`,
        )
      }

      if (room.notes) {
        doc.fontSize(9).font('Helvetica-Oblique')
        doc.text(`Notes: ${room.notes}`)
      }

      doc.moveDown(0.3)

      if (room.items.length > 0) {
        const tableTop = doc.y + 5
        const colWidths = [
          pageWidth * 0.25,
          pageWidth * 0.2,
          pageWidth * 0.2,
          pageWidth * 0.15,
          pageWidth * 0.2,
        ]
        const headers = ['Élément', 'Type', 'État', 'Réparation', 'Notes']

        doc.fontSize(8).font('Helvetica-Bold')
        let x = 50
        for (let i = 0; i < headers.length; i++) {
          doc.text(headers[i], x, tableTop, { width: colWidths[i], continued: false })
          x += colWidths[i]
        }

        const separatorY = tableTop + 12
        doc
          .moveTo(50, separatorY)
          .lineTo(50 + pageWidth, separatorY)
          .stroke()

        doc.font('Helvetica').fontSize(7)
        let rowY = separatorY + 4

        for (const item of room.items) {
          if (rowY > 720) {
            doc.addPage()
            rowY = 50
          }

          const repairText = item.requiresRepair
            ? `Oui${item.repairEstimate ? ` (${(item.repairEstimate / 100).toFixed(2)}€)` : ''}`
            : 'Non'

          x = 50
          const cells = [
            item.itemName,
            item.itemType,
            CONDITION_LABELS[item.condition] ?? item.condition,
            repairText,
            item.notes ?? '',
          ]

          for (let i = 0; i < cells.length; i++) {
            doc.text(cells[i], x, rowY, { width: colWidths[i], continued: false })
            x += colWidths[i]
          }
          rowY += 14
        }

        doc.y = rowY + 5
      }

      doc.moveDown(0.5)
    }

    if (inventory.generalNotes) {
      if (doc.y > 650) doc.addPage()
      doc.fontSize(12).font('Helvetica-Bold')
      doc.text('Notes générales')
      doc.fontSize(10).font('Helvetica')
      doc.text(inventory.generalNotes)
      doc.moveDown(0.5)
    }

    if (inventory.landlordSignature || inventory.tenantSignature) {
      if (doc.y > 550) doc.addPage()
      doc.moveDown(1)
      doc.fontSize(12).font('Helvetica-Bold')
      doc.text('Signatures', { align: 'center' })
      doc.moveDown(0.5)

      doc.fontSize(9).font('Helvetica')
      doc.text(
        `Signé le: ${inventory.signedAt ? new Date(inventory.signedAt).toLocaleDateString('fr-FR') : ''}`,
        { align: 'center' },
      )

      if (inventory.landlordSignature) {
        doc.moveDown(0.5)
        doc.text('Signature du bailleur:', 50, doc.y)
        doc.moveDown(0.3)
      }

      if (inventory.tenantSignature) {
        doc.moveDown(0.5)
        doc.text('Signature du locataire:', 50, doc.y)
        doc.moveDown(0.3)
      }
    }

    doc.end()
  })
}

export interface IndexationNoticeData {
  landlordName: string
  landlordAddress: string
  tenantName: string
  tenantAddress: string
  propertyAddress: string
  leaseRef: string | null
  leaseStartDate: Date
  currentRent: number
  newRent: number
  oldIrlValue: number
  oldIrlQuarter: string
  newIrlValue: number
  newIrlQuarter: string
  revisionDate: Date
  increasePercent: number
}

export async function generateIndexationNoticePdf(data: IndexationNoticeData): Promise<string> {
  await mkdir(PDF_DIR, { recursive: true })

  const fileName = `indexation-${data.leaseRef ?? 'bail'}-${Date.now()}.pdf`
  const filePath = resolve(PDF_DIR, fileName)

  return new Promise((resolvePromise, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
    })
    const chunks: Buffer[] = []

    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', async () => {
      const buffer = Buffer.concat(chunks)
      await writeFile(filePath, buffer)
      resolvePromise(fileName)
    })
    doc.on('error', reject)

    const formatDate = (d: Date): string => d.toLocaleDateString('fr-FR')
    const formatEuros = (cents: number): string => `${(cents / 100).toFixed(2)} €`

    doc.fontSize(16).font('Helvetica-Bold').text('Notification de révision de loyer', {
      align: 'center',
    })

    doc.moveDown(1)
    doc.fontSize(10).font('Helvetica')

    doc.font('Helvetica-Bold').text('Bailleur :')
    doc.font('Helvetica').text(data.landlordName)
    doc.text(data.landlordAddress)
    doc.moveDown(0.5)

    doc.font('Helvetica-Bold').text('Locataire :')
    doc.font('Helvetica').text(data.tenantName)
    doc.text(data.tenantAddress)
    doc.moveDown(0.5)

    doc.font('Helvetica-Bold').text('Logement :')
    doc.font('Helvetica').text(data.propertyAddress)
    if (data.leaseRef) {
      doc.text(`Référence bail : ${data.leaseRef}`)
    }
    doc.moveDown(1)

    doc
      .moveTo(50, doc.y)
      .lineTo(doc.page.width - 50, doc.y)
      .stroke()
    doc.moveDown(0.5)

    doc.fontSize(12).font('Helvetica-Bold').text('Objet : Révision annuelle du loyer')
    doc.moveDown(0.5)

    doc.fontSize(10).font('Helvetica')
    doc.text(
      `Conformément à l'article 17-1 de la loi du 6 juillet 1989, je vous informe que le loyer de votre logement est révisé en application de la clause d'indexation prévue dans votre contrat de location.`,
    )
    doc.moveDown(0.5)

    doc.text(
      `La révision prend effet à compter du ${formatDate(data.revisionDate)}, date anniversaire du bail.`,
    )
    doc.moveDown(1)

    doc.fontSize(11).font('Helvetica-Bold').text('Détail du calcul :')
    doc.moveDown(0.3)
    doc.fontSize(10).font('Helvetica')

    doc.text(`Loyer actuel : ${formatEuros(data.currentRent)}`)
    doc.text(
      `IRL de référence (trimestre de conclusion ou dernière révision) : ${data.oldIrlValue} (${data.oldIrlQuarter})`,
    )
    doc.text(`Nouvel IRL : ${data.newIrlValue} (${data.newIrlQuarter})`)
    doc.moveDown(0.3)

    doc.text(`Variation de l'IRL : ${data.increasePercent.toFixed(2)} %`)
    doc.text(`Nouveau loyer : ${formatEuros(data.newRent)}`)
    doc.text(`Soit une augmentation de ${formatEuros(data.newRent - data.currentRent)} par mois.`)
    doc.moveDown(1)

    doc.fontSize(11).font('Helvetica-Bold').text('Nouveau loyer applicable :')
    doc.moveDown(0.3)
    doc.fontSize(12).font('Helvetica-Bold').text(formatEuros(data.newRent), { align: 'center' })
    doc.fontSize(10).font('Helvetica').text('hors charges', { align: 'center' })
    doc.moveDown(1.5)

    doc.fontSize(10).font('Helvetica')
    doc.text(
      `Cette révision est effectuée conformément aux dispositions légales en vigueur. Le nouveau loyer sera applicable à compter du ${formatDate(data.revisionDate)}.`,
    )
    doc.moveDown(1)

    doc.text("Veuillez agréer, cher(e) locataire, l'expression de mes salutations distinguées.")
    doc.moveDown(2)

    doc.text(`Fait le ${formatDate(new Date())}`, { align: 'right' })
    doc.moveDown(0.5)
    doc.text(data.landlordName, { align: 'right' })

    doc.end()
  })
}

const formatEuros = (cents: number): string =>
  `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`

export async function generateBilanPdf(bilan: BilanComptable): Promise<Buffer> {
  return new Promise((resolvePromise, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
    })
    const chunks: Buffer[] = []

    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolvePromise(Buffer.concat(chunks)))
    doc.on('error', reject)

    const pageWidth = doc.page.width - 100

    // ── Header ──
    doc.fontSize(18).font('Helvetica-Bold').text('Bilan Comptable', { align: 'center' })
    doc.moveDown(0.3)
    doc.fontSize(11).font('Helvetica')
    doc.text(`${bilan.owner.name} — Exercice ${bilan.year}`, { align: 'center' })
    doc.moveDown(0.2)
    const typeLabels: Record<string, string> = {
      sci: 'SCI',
      indivision: 'Indivision',
      company: 'Société',
      individual: 'Particulier',
    }
    doc.text(`Type : ${typeLabels[bilan.owner.type] ?? bilan.owner.type}`, { align: 'center' })
    if (bilan.owner.capitalSocial) {
      doc.text(`Capital social : ${formatEuros(bilan.owner.capitalSocial)}`, { align: 'center' })
    }

    doc.moveDown(0.5)
    doc
      .moveTo(50, doc.y)
      .lineTo(50 + pageWidth, doc.y)
      .stroke()
    doc.moveDown(0.5)

    // ── Compte de résultat ──
    doc.fontSize(14).font('Helvetica-Bold').text('Compte de résultat')
    doc.moveDown(0.3)

    doc.fontSize(10).font('Helvetica-Bold')
    doc.text('Produits', 50, doc.y)
    doc.font('Helvetica').fontSize(9)
    for (const p of bilan.compteDeResultat.produits) {
      doc.text(`  ${p.label}`, 60, doc.y, { continued: true, width: pageWidth - 120 })
      doc.text(formatEuros(p.montant), { align: 'right' })
    }
    doc.font('Helvetica-Bold').fontSize(9)
    doc.text('Total produits', 60, doc.y, { continued: true, width: pageWidth - 120 })
    doc.text(formatEuros(bilan.compteDeResultat.totalProduits), { align: 'right' })
    doc.moveDown(0.4)

    doc.font('Helvetica-Bold').fontSize(10).text('Charges déductibles')
    doc.font('Helvetica').fontSize(9)
    for (const ch of bilan.compteDeResultat.chargesList) {
      doc.text(`  ${ch.label}`, 60, doc.y, { continued: true, width: pageWidth - 120 })
      doc.text(formatEuros(ch.montant), { align: 'right' })
    }
    doc.font('Helvetica-Bold').fontSize(9)
    doc.text('Total charges', 60, doc.y, { continued: true, width: pageWidth - 120 })
    doc.text(formatEuros(bilan.compteDeResultat.totalCharges), { align: 'right' })
    doc.moveDown(0.3)

    const isPositive = bilan.compteDeResultat.resultatNet >= 0
    doc.fontSize(11).font('Helvetica-Bold')
    doc.text(
      `Résultat net : ${isPositive ? '+' : ''}${formatEuros(bilan.compteDeResultat.resultatNet)}`,
      { align: 'center' },
    )
    doc.moveDown(0.8)

    // ── Bilan simplifié ──
    if (doc.y > 600) doc.addPage()

    doc.fontSize(14).font('Helvetica-Bold').text('Bilan simplifié')
    doc.moveDown(0.3)

    const tableTop = doc.y
    const colWidth = pageWidth / 2

    doc.fontSize(9).font('Helvetica-Bold')
    doc.text('Actif', 50, tableTop, { width: colWidth })
    doc.text('Passif', 50 + colWidth, tableTop, { width: colWidth })
    doc
      .moveTo(50, tableTop + 12)
      .lineTo(50 + pageWidth, tableTop + 12)
      .stroke()

    let rowY = tableTop + 16
    const maxRows = Math.max(bilan.bilan.actif.length, bilan.bilan.passif.length)
    for (let i = 0; i < maxRows; i++) {
      if (rowY > 720) {
        doc.addPage()
        rowY = 50
      }
      const actifItem = bilan.bilan.actif[i]
      const passifItem = bilan.bilan.passif[i]
      doc.font('Helvetica').fontSize(9)
      if (actifItem) {
        doc.text(`${actifItem.label}`, 50, rowY, { width: colWidth - 50, continued: false })
        doc.text(formatEuros(actifItem.montant), 50, rowY, { width: colWidth - 10, align: 'right' })
      }
      if (passifItem) {
        doc.text(`${passifItem.label}`, 50 + colWidth, rowY, {
          width: colWidth - 50,
          continued: false,
        })
        doc.text(formatEuros(passifItem.montant), 50 + colWidth, rowY, {
          width: colWidth - 10,
          align: 'right',
        })
      }
      rowY += 24
    }

    rowY += 4
    doc.font('Helvetica-Bold').fontSize(9)
    doc.text(`Total : ${formatEuros(bilan.bilan.totalActif)}`, 50, rowY, {
      width: colWidth,
      align: 'right',
    })
    doc.text(`Total : ${formatEuros(bilan.bilan.totalPassif)}`, 50 + colWidth, rowY, {
      width: colWidth,
      align: 'right',
    })
    doc.y = rowY + 20

    // ── Répartition SCI ──
    if (bilan.memberDistribution.length > 0) {
      if (doc.y > 600) doc.addPage()

      doc.moveDown(0.5)
      doc.fontSize(14).font('Helvetica-Bold').text('Répartition du résultat')
      doc.moveDown(0.3)

      const memberTableTop = doc.y
      doc.fontSize(9).font('Helvetica-Bold')
      doc.text('Membre', 50, memberTableTop, { width: pageWidth * 0.4 })
      doc.text('Parts', 50 + pageWidth * 0.4, memberTableTop, {
        width: pageWidth * 0.2,
        align: 'center',
      })
      doc.text('Quote-part', 50 + pageWidth * 0.6, memberTableTop, {
        width: pageWidth * 0.4,
        align: 'right',
      })
      doc
        .moveTo(50, memberTableTop + 12)
        .lineTo(50 + pageWidth, memberTableTop + 12)
        .stroke()

      let memberRowY = memberTableTop + 16
      doc.font('Helvetica')
      for (const m of bilan.memberDistribution) {
        doc.text(m.memberName, 50, memberRowY, { width: pageWidth * 0.4 })
        doc.text(`${m.ownershipPct}%`, 50 + pageWidth * 0.4, memberRowY, {
          width: pageWidth * 0.2,
          align: 'center',
        })
        doc.text(formatEuros(m.shareResult), 50 + pageWidth * 0.6, memberRowY, {
          width: pageWidth * 0.4,
          align: 'right',
        })
        memberRowY += 18
      }
      doc.y = memberRowY + 10
    }

    // ── Détail par bien ──
    if (bilan.propertyDetails.length > 0) {
      if (doc.y > 550) doc.addPage()

      doc.moveDown(0.5)
      doc.fontSize(14).font('Helvetica-Bold').text('Détail par bien')
      doc.moveDown(0.3)

      for (const prop of bilan.propertyDetails) {
        if (doc.y > 650) doc.addPage()

        doc.fontSize(10).font('Helvetica-Bold').text(prop.propertyName)
        doc.fontSize(8).font('Helvetica').text(prop.address)
        doc.moveDown(0.2)
        doc.fontSize(9)
        doc.text(`Loyers encaissés : ${formatEuros(prop.grossRent)}`)
        doc.text(`Charges déductibles : ${formatEuros(prop.totalCharges)}`)
        const propNetPositive = prop.netResult >= 0
        doc.text(`Résultat net : ${propNetPositive ? '+' : ''}${formatEuros(prop.netResult)}`)

        if (prop.chargeBreakdown.length > 0) {
          doc.moveDown(0.1)
          for (const cb of prop.chargeBreakdown) {
            doc.fontSize(8).text(`  • ${cb.category} : ${formatEuros(cb.amount)}`)
          }
        }

        doc.moveDown(0.4)
      }
    }

    // ── Footer ──
    if (doc.y > 700) doc.addPage()
    doc.moveDown(1)
    doc
      .moveTo(50, doc.y)
      .lineTo(50 + pageWidth, doc.y)
      .stroke()
    doc.moveDown(0.3)
    doc.fontSize(8).font('Helvetica-Oblique')
    doc.text(`Document généré par LocaGest le ${new Date().toLocaleDateString('fr-FR')}`, {
      align: 'center',
    })
    doc.text(
      "Ce document est fourni à titre informatif et ne remplace pas l'avis d'un expert-comptable.",
      { align: 'center' },
    )

    doc.end()
  })
}

const MONTH_LABELS = [
  '',
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
]

export async function generateQuittancePdf(data: QuittanceData): Promise<Buffer> {
  return new Promise((resolvePromise, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
    })
    const chunks: Buffer[] = []

    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolvePromise(Buffer.concat(chunks)))
    doc.on('error', reject)

    const pageWidth = doc.page.width - 100

    doc.fontSize(18).font('Helvetica-Bold').text('Quittance de loyer', { align: 'center' })
    doc.moveDown(0.3)
    doc.fontSize(11).font('Helvetica')
    doc.text(`Mois de ${MONTH_LABELS[data.periodMonth]} ${data.periodYear}`, { align: 'center' })
    doc.moveDown(0.3)
    if (data.leaseRef) {
      doc.text(`Référence bail : ${data.leaseRef}`, { align: 'center' })
    }

    doc.moveDown(0.5)
    doc
      .moveTo(50, doc.y)
      .lineTo(50 + pageWidth, doc.y)
      .stroke()
    doc.moveDown(0.5)

    const formatDate = (d: Date | null): string => {
      if (!d) return 'Non renseignée'
      return d.toLocaleDateString('fr-FR')
    }

    doc.fontSize(10).font('Helvetica-Bold').text('Bailleur :')
    doc.font('Helvetica').fontSize(9)
    doc.text(data.landlord.name)
    if (data.landlord.address) doc.text(data.landlord.address)
    if (data.landlord.email) doc.text(data.landlord.email ?? '')
    if (data.landlord.phone) doc.text(data.landlord.phone ?? '')
    doc.moveDown(0.5)

    doc.font('Helvetica-Bold').fontSize(10).text('Locataire :')
    doc.font('Helvetica').fontSize(9)
    doc.text(data.tenant.name)
    if (data.tenant.address) doc.text(data.tenant.address)
    doc.text(data.tenant.email)
    doc.moveDown(0.5)

    doc.font('Helvetica-Bold').fontSize(10).text('Logement :')
    doc.font('Helvetica').fontSize(9)
    doc.text(data.property.name)
    doc.text(`${data.property.address}, ${data.property.postalCode} ${data.property.city}`)
    doc.moveDown(0.8)

    doc
      .moveTo(50, doc.y)
      .lineTo(50 + pageWidth, doc.y)
      .stroke()
    doc.moveDown(0.5)

    doc.fontSize(12).font('Helvetica-Bold').text('Détail du paiement')
    doc.moveDown(0.3)

    const tableTop = doc.y
    doc.fontSize(9).font('Helvetica-Bold')
    doc.text('Désignation', 50, tableTop, { width: pageWidth * 0.5 })
    doc.text('Montant', 50 + pageWidth * 0.5, tableTop, { width: pageWidth * 0.5, align: 'right' })
    doc
      .moveTo(50, tableTop + 12)
      .lineTo(50 + pageWidth, tableTop + 12)
      .stroke()

    let rowY = tableTop + 16
    doc.font('Helvetica').fontSize(9)

    doc.text('Loyer hors charges', 50, rowY, { width: pageWidth * 0.5 })
    doc.text(formatEuros(data.rentAmount), 50 + pageWidth * 0.5, rowY, {
      width: pageWidth * 0.5,
      align: 'right',
    })
    rowY += 18

    if (data.chargesAmount > 0) {
      doc.text('Provision pour charges', 50, rowY, { width: pageWidth * 0.5 })
      doc.text(formatEuros(data.chargesAmount), 50 + pageWidth * 0.5, rowY, {
        width: pageWidth * 0.5,
        align: 'right',
      })
      rowY += 18
    }

    doc
      .moveTo(50, rowY)
      .lineTo(50 + pageWidth, rowY)
      .stroke()
    rowY += 4
    doc.font('Helvetica-Bold').fontSize(10)
    doc.text('Total payé', 50, rowY, { width: pageWidth * 0.5 })
    doc.text(formatEuros(data.amountPaid), 50 + pageWidth * 0.5, rowY, {
      width: pageWidth * 0.5,
      align: 'right',
    })
    rowY += 24

    doc.font('Helvetica').fontSize(9)
    doc.text(`Date de paiement : ${formatDate(data.paidDate)}`, 50, rowY)
    rowY += 14
    doc.text(`Mode de paiement : ${data.paymentMethod ?? 'Non renseigné'}`, 50, rowY)
    doc.y = rowY + 20

    doc.moveDown(1)
    doc
      .moveTo(50, doc.y)
      .lineTo(50 + pageWidth, doc.y)
      .stroke()
    doc.moveDown(0.5)

    doc.fontSize(9).font('Helvetica')
    doc.text(
      'Je soussigné(e), propriétaire du logement désigné ci-dessus, reconnaît avoir reçu de la part du locataire la somme indiquée ci-dessus en paiement du loyer et des charges pour la période susvisée et en donne quittance, sous réserve de tous mes droits.',
    )
    doc.moveDown(1.5)

    doc.text(
      `Fait à ${data.landlord.address ? data.landlord.address.split(',').pop()?.trim() : '_______________'}, le ${new Date().toLocaleDateString('fr-FR')}`,
    )
    doc.moveDown(1)

    doc.text('Signature du bailleur :', { align: 'right' })
    doc.moveDown(2)
    doc.font('Helvetica-Bold').text(data.landlord.name, { align: 'right' })

    doc.moveDown(1.5)
    doc.fontSize(7).font('Helvetica-Oblique')
    doc.text(`Document généré par LocaGest le ${new Date().toLocaleDateString('fr-FR')}`, {
      align: 'center',
    })

    doc.end()
  })
}

const LEASE_TYPE_CLAUSE_TITLES: Record<string, string> = {
  residential: 'CONTRAT DE LOCATION NUE',
  commercial: 'CONTRAT DE BAIL COMMERCIAL',
  seasonal: 'CONTRAT DE LOCATION SAISONNIÈRE',
  mobility: 'CONTRAT DE BAIL MOBILITÉ',
}

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartment: 'Appartement',
  house: 'Maison',
  garage: 'Garage',
  parking: 'Parking',
  commercial: 'Local commercial',
}

const OWNER_TYPE_LABELS: Record<string, string> = {
  individual: 'Particulier',
  sci: 'SCI',
  indivision: 'Indivision',
  company: 'Société',
}

export async function generateLeaseContractPdf(data: LeaseContractData): Promise<string> {
  await mkdir(PDF_DIR, { recursive: true })
  const fileName = `lease-contract-${data.leaseRef ?? Date.now()}.pdf`
  const filePath = resolve(PDF_DIR, fileName)

  return new Promise((resolvePromise, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 60, left: 50, right: 50 },
    })
    const chunks: Buffer[] = []

    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', async () => {
      const buffer = Buffer.concat(chunks)
      await writeFile(filePath, buffer)
      resolvePromise(fileName)
    })
    doc.on('error', reject)

    const fmtDate = (d: Date): string => d.toLocaleDateString('fr-FR')
    const fmtEuros = (cents: number): string =>
      `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`

    const ensureSpace = (needed: number) => {
      if (doc.y > 750 - needed) doc.addPage()
    }

    const sectionTitle = (text: string) => {
      ensureSpace(40)
      doc.moveDown(0.5)
      doc
        .moveTo(50, doc.y)
        .lineTo(doc.page.width - 50, doc.y)
        .stroke()
      doc.moveDown(0.3)
      doc.fontSize(11).font('Helvetica-Bold').text(text.toUpperCase())
      doc.moveDown(0.3)
      doc.font('Helvetica').fontSize(9)
    }

    const labelValue = (label: string, value: string | null | undefined) => {
      if (value == null) return
      doc.fontSize(9).font('Helvetica-Bold').text(`${label} : `, { continued: true })
      doc.font('Helvetica').text(value)
    }

    doc
      .fontSize(16)
      .font('Helvetica-Bold')
      .text(LEASE_TYPE_CLAUSE_TITLES[data.leaseType] ?? 'CONTRAT DE LOCATION', {
        align: 'center',
      })
    doc.moveDown(0.3)
    if (data.leaseRef) {
      doc.fontSize(10).font('Helvetica').text(`Référence : ${data.leaseRef}`, { align: 'center' })
    }
    doc.moveDown(1)

    sectionTitle('Article 1 — Parties')

    doc.font('Helvetica-Bold').fontSize(9).text('Le Bailleur :')
    doc.font('Helvetica').fontSize(9)
    doc.text(`  ${data.landlord.name}`)
    if (data.landlord.address) doc.text(`  ${data.landlord.address}`)
    labelValue('  Forme juridique', OWNER_TYPE_LABELS[data.landlord.type] ?? data.landlord.type)
    if (data.landlord.siret) doc.text(`  SIRET : ${data.landlord.siret}`)
    if (data.landlord.capitalSocial) {
      doc.text(`  Capital social : ${fmtEuros(data.landlord.capitalSocial)}`)
    }
    if (data.landlord.email) doc.text(`  Email : ${data.landlord.email}`)
    if (data.landlord.phone) doc.text(`  Tél : ${data.landlord.phone}`)

    doc.moveDown(0.5)
    doc.font('Helvetica-Bold').text('Le Locataire :')
    doc.font('Helvetica')
    doc.text(`  ${data.tenant.firstName} ${data.tenant.lastName}`)
    if (data.tenant.address) doc.text(`  ${data.tenant.address}`)
    if (data.tenant.email) doc.text(`  Email : ${data.tenant.email}`)
    if (data.tenant.phone) doc.text(`  Tél : ${data.tenant.phone}`)
    if (data.tenant.birthDate) doc.text(`  Né(e) le : ${fmtDate(data.tenant.birthDate)}`)
    if (data.tenant.nationality) doc.text(`  Nationalité : ${data.tenant.nationality}`)

    sectionTitle('Article 2 — Objet du contrat')

    doc.fontSize(9).font('Helvetica')
    doc.text(
      'Le bailleur donne en location au locataire, qui accepte, le logement désigné ci-après :',
    )
    doc.moveDown(0.3)
    labelValue('Adresse', data.property.address)
    if (data.property.addressComplement) labelValue('Complément', data.property.addressComplement)
    labelValue('Ville', `${data.property.postalCode} ${data.property.city}`)
    labelValue('Type', PROPERTY_TYPE_LABELS[data.property.type] ?? data.property.type)
    if (data.property.surfaceM2) labelValue('Surface', `${data.property.surfaceM2} m²`)
    if (data.property.rooms) labelValue('Pièces', `${data.property.rooms}`)
    if (data.property.bedrooms) labelValue('Chambres', `${data.property.bedrooms}`)
    if (data.property.floor) labelValue('Étage', `${data.property.floor}`)
    if (data.property.dpeClass) labelValue('Classe DPE', data.property.dpeClass)
    if (data.property.cadastralReference) {
      labelValue('Référence cadastrale', data.property.cadastralReference)
    }

    sectionTitle('Article 3 — Durée')

    doc.fontSize(9).font('Helvetica')
    doc.text(`Date de prise d'effet : ${fmtDate(data.startDate)}`)

    if (data.endDate) {
      doc.text(`Date de fin : ${fmtDate(data.endDate)}`)
    }

    doc.moveDown(0.3)
    if (data.leaseType === 'residential') {
      doc.text(
        'Conformément à la loi du 6 juillet 1989, la durée du bail est de 3 ans minimum lorsque le bailleur est une personne physique, et de 6 ans lorsque le bailleur est une personne morale.',
      )
    } else if (data.leaseType === 'mobility') {
      doc.text(
        'Le bail mobilité est conclu pour une durée maximale de 10 mois, non renouvelable. Il est soumis aux dispositions de la loi Élan du 23 novembre 2018.',
      )
    } else if (data.leaseType === 'commercial') {
      doc.text(
        'Le bail commercial est conclu pour une durée de 9 ans conformément au statut des baux commerciaux (décret du 30 septembre 1953).',
      )
    }

    sectionTitle('Article 4 — Loyer et charges')

    doc.fontSize(9).font('Helvetica')
    doc.text(`Loyer mensuel hors charges : ${fmtEuros(data.rentAmount)}`)
    doc.text(`Provision pour charges : ${fmtEuros(data.chargesAmount)}`)
    doc.text(`Loyer charges comprises : ${fmtEuros(data.rentAmount + data.chargesAmount)}`)
    doc.text(`Échéance de paiement : le ${data.paymentDay} de chaque mois`)

    doc.moveDown(0.3)
    doc.text(
      "Le loyer est payable d'avance. En cas de retard de paiement, une indemnité forfaitaire de recouvrement sera due conformément à l'article 4 de la loi du 6 juillet 1989.",
    )

    if (data.indexationType === 'irl') {
      doc.moveDown(0.3)
      doc.text(
        "Le loyer sera révisé chaque année à la date anniversaire du bail, en fonction de l'Indice de Référence des Loyers (IRL) publié par l'INSEE.",
      )
    }

    sectionTitle('Article 5 — Dépôt de garantie')

    doc.fontSize(9).font('Helvetica')
    if (data.depositAmount != null && data.depositAmount > 0) {
      doc.text(`Montant du dépôt de garantie : ${fmtEuros(data.depositAmount)}`)
      doc.moveDown(0.3)
      doc.text(
        "Le dépôt de garantie est versé à la signature du bail. Il sera restitué dans un délai d'un mois (ou deux mois en cas de constatation de dégradations) à compter de la restitution des clés.",
      )
    } else {
      doc.text("Aucun dépôt de garantie n'est prévu.")
    }

    sectionTitle('Article 6 — Usage des lieux')

    doc.fontSize(9).font('Helvetica')
    doc.text(
      "Les locaux sont loués à usage d'habitation et à titre de résidence principale du locataire. Ce dernier s'engage à les occuper personnellement et à ne pas sous-louer sans l'accord écrit du bailleur.",
    )

    sectionTitle('Article 7 — État des lieux')

    doc.fontSize(9).font('Helvetica')
    doc.text(
      "Un état des lieux d'entrée sera établi contradictoirement entre les parties à la remise des clés. Un état des lieux de sortie sera établi lors de la restitution des clés.",
    )

    sectionTitle('Article 8 — Charges et réparations')

    doc.fontSize(9).font('Helvetica')
    doc.text(
      'Les charges locatives sont récupérées par le bailleur sous forme de provisions mensuelles, avec régularisation annuelle. Le locataire est tenu aux réparations locatives prévues par la loi (décret du 26 août 1987).',
    )

    sectionTitle('Article 9 — Assurance')

    doc.fontSize(9).font('Helvetica')
    doc.text(
      'Le locataire est tenu de souscrire une assurance couvrant les risques locatifs. Il devra en justifier auprès du bailleur lors de la remise des clés, puis chaque année à la demande du bailleur.',
    )

    if (data.managedByThirdParty && data.thirdPartyManagerName) {
      sectionTitle('Article 10 — Mandataire')

      doc.fontSize(9).font('Helvetica')
      doc.text(`La gestion du présent bail est confiée à : ${data.thirdPartyManagerName}`)
      if (data.thirdPartyManagerFeesPct) {
        doc.text(`Frais de gestion : ${data.thirdPartyManagerFeesPct} % du loyer hors charges`)
      }
    }

    if (data.notes) {
      sectionTitle('Clauses particulières')
      doc.fontSize(9).font('Helvetica').text(data.notes)
    }

    ensureSpace(120)
    sectionTitle('Signatures')

    doc.moveDown(1)
    doc.fontSize(9).font('Helvetica')
    doc.text(`Fait à _________________, le ${fmtDate(new Date())}`)
    doc.moveDown(1.5)

    doc.text('Le Bailleur', 50, doc.y)
    doc.moveDown(2)
    doc.text('_________________________', 50, doc.y)
    doc.moveDown(0.3)
    doc.text(data.landlord.name, 50, doc.y)

    doc.moveDown(1.5)
    doc.text('Le Locataire', 50, doc.y)
    doc.moveDown(2)
    doc.text('_________________________', 50, doc.y)
    doc.moveDown(0.3)
    doc.text(`${data.tenant.firstName} ${data.tenant.lastName}`, 50, doc.y)

    doc.moveDown(2)
    doc.fontSize(7).font('Helvetica-Oblique')
    doc.text(
      `Document généré par LocaGest le ${new Date().toLocaleDateString('fr-FR')} — ${LEASE_TYPE_CLAUSE_TITLES[data.leaseType] ?? 'Contrat de location'}`,
      { align: 'center' },
    )

    doc.end()
  })
}

export async function generateDepositReturnPdf(data: {
  landlordName: string
  landlordAddress: string
  tenantName: string
  tenantAddress: string
  propertyName: string
  propertyAddress: string
  leaseStartDate: Date
  leaseEndDate: Date | null
  depositAmount: number
  deductions: { category: string; description: string; amount: number }[]
  totalDeductions: number
  netReturn: number
  returnDate: Date
  hasDeductions: boolean
}): Promise<string> {
  await mkdir(PDF_DIR, { recursive: true })
  const fileName = `deposit-return-${Date.now()}.pdf`
  const filePath = resolve(PDF_DIR, fileName)

  return new Promise((resolvePromise, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
    })
    const chunks: Buffer[] = []

    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', async () => {
      const buffer = Buffer.concat(chunks)
      await writeFile(filePath, buffer)
      resolvePromise(fileName)
    })
    doc.on('error', reject)

    const fmtEuro = (cents: number) => `${(cents / 100).toFixed(2)} €`
    const fmtDate = (d: Date | null) => (d ? new Date(d).toLocaleDateString('fr-FR') : 'N/A')

    doc.fontSize(18).font('Helvetica-Bold')
    doc.text('Accusé de restitution du dépôt de garantie', { align: 'center' })
    doc.moveDown(1)

    doc.fontSize(10).font('Helvetica')
    doc.text(`Fait le ${fmtDate(data.returnDate)}`, { align: 'right' })
    doc.moveDown(1)

    doc.font('Helvetica-Bold').text('Bailleur :')
    doc.font('Helvetica').text(data.landlordName)
    doc.text(data.landlordAddress)
    doc.moveDown(0.5)

    doc.font('Helvetica-Bold').text('Locataire :')
    doc.font('Helvetica').text(data.tenantName)
    doc.text(data.tenantAddress)
    doc.moveDown(0.5)

    doc.font('Helvetica-Bold').text('Logement :')
    doc.font('Helvetica').text(`${data.propertyName} — ${data.propertyAddress}`)
    doc.moveDown(0.5)

    doc.font('Helvetica-Bold').text('Bail :')
    doc
      .font('Helvetica')
      .text(`Du ${fmtDate(data.leaseStartDate)} au ${fmtDate(data.leaseEndDate)}`)
    doc.moveDown(1)

    doc.font('Helvetica-Bold').fontSize(11)
    doc.text(`Dépôt de garantie encaissé : ${fmtEuro(data.depositAmount)}`)
    doc.moveDown(0.5)

    if (data.hasDeductions) {
      doc.fontSize(10).font('Helvetica-Bold').text('Retenues :')
      doc.moveDown(0.3)

      doc.font('Helvetica').fontSize(9)
      for (const d of data.deductions) {
        doc.text(`• ${d.category} — ${d.description} : ${fmtEuro(d.amount)}`)
      }

      doc.moveDown(0.3)
      doc.font('Helvetica-Bold').fontSize(10)
      doc.text(`Total retenues : ${fmtEuro(data.totalDeductions)}`, { align: 'right' })
      doc.moveDown(0.5)
    }

    doc.font('Helvetica-Bold').fontSize(12)
    doc.text(`Montant restitué : ${fmtEuro(data.netReturn)}`, { align: 'center' })
    doc.moveDown(2)

    doc.fontSize(10).font('Helvetica')
    doc.text('Signature du bailleur :')
    doc.moveDown(2)
    doc.text('_________________________')
    doc.moveDown(2)
    doc.text('Signature du locataire :')
    doc.moveDown(2)
    doc.text('_________________________')

    doc.moveDown(2)
    doc.fontSize(7).font('Helvetica-Oblique')
    doc.text(`Document généré par LocaGest le ${new Date().toLocaleDateString('fr-FR')}`, {
      align: 'center',
    })

    doc.end()
  })
}
