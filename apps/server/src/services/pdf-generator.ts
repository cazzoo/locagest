import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Inventory, InventoryItem, InventoryRoom } from '@locagest/shared'
import PDFDocument from 'pdfkit'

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
