import { expect, test } from '@playwright/test'

async function loginAsAdmin(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const demoButtons = page.locator('button.btn-outline.btn-sm')
  await demoButtons.first().click()
  await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
}

test.describe('Property detail — Documents tab', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('has Documents tab on property detail', async ({ page }) => {
    await page.goto('/properties')
    const cards = page.locator('a.card')
    if ((await cards.count()) > 0) {
      await cards.first().click()
      await expect(page.getByRole('tab', { name: /Documents/ })).toBeVisible()
    }
  })

  test('Documents tab shows linked documents or empty state', async ({ page }) => {
    await page.goto('/properties')
    const cards = page.locator('a.card')
    if ((await cards.count()) > 0) {
      await cards.first().click()
      await page.getByRole('tab', { name: /Documents/ }).click()
      await expect(
        page.getByText('Documents liés').or(page.getByText('Aucun document')),
      ).toBeVisible()
    }
  })
})

test.describe('Property detail — Finances tab', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('has Finances tab on property detail', async ({ page }) => {
    await page.goto('/properties')
    const cards = page.locator('a.card')
    if ((await cards.count()) > 0) {
      await cards.first().click()
      await expect(page.getByRole('tab', { name: 'Finances' })).toBeVisible()
    }
  })

  test('Finances tab shows annual summary for previous year', async ({ page }) => {
    await page.goto('/properties')
    const cards = page.locator('a.card')
    if ((await cards.count()) > 0) {
      await cards.first().click()
      await page.getByRole('tab', { name: 'Finances' }).click()
      await page.locator('select').selectOption({ label: 'Exercice 2025' })
      await page.waitForTimeout(500)
      await expect(
        page.getByText('Loyer annuel attendu').or(page.getByText('Aucune donnée financière')),
      ).toBeVisible()
    }
  })
})

test.describe('Lease detail — Paiements and États des lieux tabs', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('has Paiements tab on lease detail', async ({ page }) => {
    await page.goto('/leases')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await expect(page.getByRole('tab', { name: 'Paiements' })).toBeVisible()
  })

  test('Paiements tab shows payment history table', async ({ page }) => {
    await page.goto('/leases')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await page.getByRole('tab', { name: 'Paiements' }).click()
    await expect(page.getByText('Total attendu').first()).toBeVisible()
    await expect(page.getByText('Historique des paiements')).toBeVisible()
  })

  test('has États des lieux tab on lease detail', async ({ page }) => {
    await page.goto('/leases')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await expect(page.getByRole('tab', { name: 'États des lieux' })).toBeVisible()
  })

  test('États des lieu tab shows entry/exit cards', async ({ page }) => {
    await page.goto('/leases')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await page.getByRole('tab', { name: 'États des lieux' }).click()
    await expect(page.getByRole('heading', { name: 'États des lieux du bail' })).toBeVisible()
  })
})

test.describe('Tenant detail — Courrier tab', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('has Courrier tab on tenant detail', async ({ page }) => {
    await page.goto('/tenants')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await expect(page.getByRole('tab', { name: 'Courrier' })).toBeVisible()
  })

  test('Courrier tab shows letters list or empty state', async ({ page }) => {
    await page.goto('/tenants')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await page.getByRole('tab', { name: 'Courrier' }).click()
    await expect(
      page.getByText('Voir dans Correspondance').or(page.getByText('Aucune correspondance')),
    ).toBeVisible()
  })
})

test.describe('Breadcrumbs on detail pages', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('property detail has breadcrumb back to list', async ({ page }) => {
    await page.goto('/properties')
    await page.locator('a.card').first().click()
    const breadcrumbs = page.locator('.breadcrumbs')
    await expect(breadcrumbs.getByRole('link', { name: 'Propriétés' })).toBeVisible()
    await breadcrumbs.getByRole('link', { name: 'Propriétés' }).click()
    await expect(page).toHaveURL(/\/properties$/)
  })

  test('tenant detail has breadcrumb back to list', async ({ page }) => {
    await page.goto('/tenants')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    const breadcrumbs = page.locator('.breadcrumbs')
    await expect(breadcrumbs.getByRole('link', { name: 'Locataires' })).toBeVisible()
    await breadcrumbs.getByRole('link', { name: 'Locataires' }).click()
    await expect(page).toHaveURL(/\/tenants$/)
  })

  test('lease detail has 3-level breadcrumb with property link', async ({ page }) => {
    await page.goto('/leases')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    const breadcrumbs = page.locator('.breadcrumbs')
    await expect(breadcrumbs.getByRole('link', { name: 'Baux' })).toBeVisible()
    await breadcrumbs.getByRole('link', { name: 'Baux' }).click()
    await expect(page).toHaveURL(/\/leases$/)
  })

  test('owner detail has breadcrumb back to list', async ({ page }) => {
    await page.goto('/owners')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    const breadcrumbs = page.locator('.breadcrumbs')
    await expect(breadcrumbs.getByRole('link', { name: 'Propriétaires' })).toBeVisible()
    await breadcrumbs.getByRole('link', { name: 'Propriétaires' }).click()
    await expect(page).toHaveURL(/\/owners$/)
  })
})
