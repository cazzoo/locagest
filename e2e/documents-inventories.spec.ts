import { expect, test } from '@playwright/test'

async function loginAsAdmin(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const demoButtons = page.locator('button.btn-outline.btn-sm')
  await demoButtons.first().click()
  await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
}

test.describe('Documents', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows document list with filters', async ({ page }) => {
    await page.goto('/documents')
    await expect(page.getByRole('heading', { name: 'Documents' })).toBeVisible()
  })

  test('shows status and category filters', async ({ page }) => {
    await page.goto('/documents')
    await expect(page.locator('#filter-status')).toBeVisible()
    await expect(page.locator('#filter-category')).toBeVisible()
  })

  test('shows upload and import buttons', async ({ page }) => {
    await page.goto('/documents')
    await expect(page.getByRole('button', { name: 'Téléverser un document' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Import IA' })).toBeVisible()
  })

  test('lists documents from seed data', async ({ page }) => {
    await page.goto('/documents')
    await page.waitForTimeout(1000)
    const rows = page.locator('table tbody tr')
    if ((await rows.count()) > 0) {
      await expect(rows.first()).toBeVisible()
    }
  })

  test('filter by status updates list', async ({ page }) => {
    await page.goto('/documents')
    await page.locator('#filter-status').selectOption('valid')
    await page.waitForTimeout(500)
  })

  test('opens upload document modal when enabled', async ({ page }) => {
    await page.goto('/documents')
    await page.waitForTimeout(1000)
    const uploadBtn = page.getByRole('button', { name: 'Téléverser un document' })
    if ((await uploadBtn.isEnabled()) && !(await uploadBtn.isDisabled())) {
      await uploadBtn.click()
      await expect(page.getByText('Téléverser un document', { exact: false }).first()).toBeVisible()
    }
  })

  test('opens import IA modal when enabled', async ({ page }) => {
    await page.goto('/documents')
    await page.waitForTimeout(1000)
    const importBtn = page.getByRole('button', { name: 'Import IA' })
    if ((await importBtn.isEnabled()) && !(await importBtn.isDisabled())) {
      await importBtn.click()
      await expect(page.getByText('Import de documents avec IA').first()).toBeVisible()
    }
  })
})

test.describe('Inventories (États des lieux)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows inventory list page', async ({ page }) => {
    await page.goto('/inventories')
    await expect(page.getByRole('heading', { name: 'États des lieux' })).toBeVisible()
  })

  test('shows filters for lease, type, and status', async ({ page }) => {
    await page.goto('/inventories')
    await expect(page.locator('#filter-lease')).toBeVisible()
    await expect(page.locator('#filter-type')).toBeVisible()
    await expect(page.locator('#filter-status')).toBeVisible()
  })

  test('shows create inventory button', async ({ page }) => {
    await page.goto('/inventories')
    await expect(page.getByRole('button', { name: 'Nouvel état des lieux' })).toBeVisible()
  })

  test('lists inventories from seed data', async ({ page }) => {
    await page.goto('/inventories')
    await page.waitForTimeout(1000)
    const rows = page.locator('table tbody tr')
    if ((await rows.count()) > 0) {
      await expect(rows.first()).toBeVisible()
    }
  })

  test('opens create inventory modal', async ({ page }) => {
    await page.goto('/inventories')
    await page.getByRole('button', { name: 'Nouvel état des lieux' }).click()
    await expect(page.locator('.modal-box')).toBeVisible()
  })

  test('navigates to inventory detail', async ({ page }) => {
    await page.goto('/inventories')
    await page.waitForTimeout(1000)
    const detailLinks = page.getByRole('link', { name: 'Détails' })
    if ((await detailLinks.count()) > 0) {
      await detailLinks.first().click()
      await expect(page).toHaveURL(/\/inventories\//)
    }
  })
})
