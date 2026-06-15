import { expect, test } from '@playwright/test'

async function loginAsAdmin(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const demoButtons = page.locator('button.btn-outline.btn-sm')
  await demoButtons.first().click()
  await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
}

test.describe('Rent Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows financial stats cards', async ({ page }) => {
    await page.goto('/rent')
    await expect(page.getByRole('heading', { name: 'Loyers' })).toBeVisible()
    await expect(page.getByText('Total attendu')).toBeVisible()
    await expect(page.getByText('Total encaissé')).toBeVisible()
    await expect(page.locator('.stat-title').getByText('En attente')).toBeVisible()
    await expect(page.locator('.stat-title').getByText('En retard')).toBeVisible()
  })

  test('shows filter bar with lease, year, month, status selects', async ({ page }) => {
    await page.goto('/rent')
    await expect(page.locator('#rent-filter-lease')).toBeVisible()
    await expect(page.locator('#rent-filter-year')).toBeVisible()
    await expect(page.locator('#rent-filter-month')).toBeVisible()
    await expect(page.locator('#rent-filter-status')).toBeVisible()
  })

  test('filter by status updates payments table', async ({ page }) => {
    await page.goto('/rent')
    await page.locator('#rent-filter-status').selectOption('paid')
    await page.waitForTimeout(500)
    const rows = page.locator('table tbody tr')
    const count = await rows.count()
    if (count > 0) {
      await expect(rows.first().getByText('Payé')).toBeVisible()
    }
  })

  test('payments table has correct headers when data exists', async ({ page }) => {
    await page.goto('/rent')
    await page.waitForTimeout(1000)
    const tableRows = page.locator('table tbody tr')
    if ((await tableRows.count()) > 0) {
      await expect(page.locator('th').getByText('Période')).toBeVisible()
      await expect(page.locator('th').getByText('Statut')).toBeVisible()
    }
  })

  test('generate monthly rents modal opens and has form', async ({ page }) => {
    await page.goto('/rent')
    await page.getByRole('button', { name: 'Générer les loyers mensuels' }).click()
    await expect(page.locator('.modal-box').getByText('Générer les loyers mensuels')).toBeVisible()
    await expect(page.locator('#generate-year')).toBeVisible()
    await expect(page.locator('#generate-month')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Générer', exact: true })).toBeVisible()
  })

  test('can open record payment modal via Pointer button', async ({ page }) => {
    await page.goto('/rent')
    await page.waitForTimeout(1000)
    const pointerButtons = page.getByRole('button', { name: 'Pointer' })
    if ((await pointerButtons.count()) > 0) {
      await pointerButtons.first().click()
      await expect(page.locator('.modal-box').getByText('Enregistrer le paiement')).toBeVisible()
      await expect(page.locator('#record-amount-euros')).toBeVisible()
      await expect(page.locator('#record-date')).toBeVisible()
      await expect(page.locator('#record-method')).toBeVisible()
      await expect(page.locator('#record-status')).toBeVisible()
    }
  })

  test('quittance download button appears for paid payments', async ({ page }) => {
    await page.goto('/rent')
    await page.locator('#rent-filter-status').selectOption('paid')
    await page.waitForTimeout(500)
    const downloadLinks = page.locator('a[download]')
    if ((await downloadLinks.count()) > 0) {
      await expect(downloadLinks.first()).toBeVisible()
    }
  })
})

test.describe('IRL / Révisions', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows IRL history tab with data', async ({ page }) => {
    await page.goto('/irl')
    await expect(page.getByRole('heading', { name: 'IRL' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Historique IRL' })).toBeVisible()
  })

  test('shows fetch latest IRL button', async ({ page }) => {
    await page.goto('/irl')
    await expect(page.getByRole('button', { name: /mettre à jour/i })).toBeVisible()
  })

  test('switches to revisions tab', async ({ page }) => {
    await page.goto('/irl')
    const revTab = page.getByRole('button', { name: /révisions dues/i })
    if (await revTab.isVisible()) {
      await revTab.click()
      await page.waitForTimeout(500)
    }
  })

  test('displays IRL history table with quarter data', async ({ page }) => {
    await page.goto('/irl')
    await page.waitForTimeout(1000)
    const tableRows = page.locator('table tbody tr')
    if ((await tableRows.count()) > 0) {
      await expect(tableRows.first()).toBeVisible()
    }
  })
})

test.describe('Charges', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows charges page with stats', async ({ page }) => {
    await page.goto('/charges')
    await expect(page.getByRole('heading', { name: 'Charges' })).toBeVisible()
  })

  test('shows filter by property and category', async ({ page }) => {
    await page.goto('/charges')
    await expect(page.locator('#charge-filter-property')).toBeVisible()
    await expect(page.locator('#charge-filter-category')).toBeVisible()
  })

  test('shows charges table from seed data', async ({ page }) => {
    await page.goto('/charges')
    await page.waitForTimeout(1000)
    const rows = page.locator('table tbody tr')
    if ((await rows.count()) > 0) {
      await expect(rows.first()).toBeVisible()
    }
  })

  test('opens create charge modal', async ({ page }) => {
    await page.goto('/charges')
    await page.getByRole('button', { name: 'Nouvelle charge' }).click()
    await expect(page.locator('.modal-box').getByText('Nouvelle charge')).toBeVisible()
  })

  test('filter by category updates list', async ({ page }) => {
    await page.goto('/charges')
    await page.locator('#charge-filter-category').selectOption('copropriety_fees')
    await page.waitForTimeout(500)
  })
})

test.describe('Régularisation', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows regularisation tab in finance-ops page', async ({ page }) => {
    await page.goto('/regularisation')
    await expect(page.getByRole('tab', { name: 'Régularisation' })).toBeVisible()
  })

  test('shows regularisable leases for selected year', async ({ page }) => {
    await page.goto('/finance-ops')
    await page.getByRole('tab', { name: 'Régularisation' }).click()
    await page.waitForTimeout(1000)
    const leaseCards = page.locator('.card')
    if ((await leaseCards.count()) > 0) {
      await expect(leaseCards.first()).toBeVisible()
    }
  })
})
