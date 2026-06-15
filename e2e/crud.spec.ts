import { expect, test } from '@playwright/test'

async function loginAsAdmin(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const demoButtons = page.locator('button.btn-outline.btn-sm')
  await demoButtons.first().click()
  await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
}

test.describe('Owners CRUD', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('lists owners from seed data', async ({ page }) => {
    await page.goto('/owners')
    await expect(page.getByRole('heading', { name: 'Propriétaires' })).toBeVisible()
    await expect(page.locator('table tbody tr').first()).toBeVisible()
  })

  test('opens and fills owner creation modal', async ({ page }) => {
    await page.goto('/owners')
    await page.getByRole('button', { name: 'Nouveau propriétaire' }).click()
    await expect(page.locator('.modal-box').getByText('Nouveau propriétaire')).toBeVisible()
    await page.locator('#owner-name').fill('E2E Test Owner')
    await page.locator('#owner-email').fill('e2e-test@example.com')
    await expect(page.locator('#owner-name')).toHaveValue('E2E Test Owner')
  })

  test('views owner detail', async ({ page }) => {
    await page.goto('/owners')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await expect(page).toHaveURL(/\/owners\//)
  })
})

test.describe('Properties CRUD', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('lists properties from seed data', async ({ page }) => {
    await page.goto('/properties')
    await expect(page.getByRole('heading', { name: 'Propriétés' })).toBeVisible()
    await expect(page.locator('a.card').first()).toBeVisible()
  })

  test('opens and fills property creation modal', async ({ page }) => {
    await page.goto('/properties')
    await page.getByRole('button', { name: 'Nouvelle propriété' }).click()
    await expect(page.locator('.modal-box').getByText('Nouvelle propriété')).toBeVisible()
    await page.locator('#prop-name').fill('E2E Test Apartment')
    await page.locator('#prop-address').fill('42 Rue du Test')
    await page.locator('#prop-city').fill('Paris')
    await page.locator('#prop-postalCode').fill('75001')
    await expect(page.locator('#prop-name')).toHaveValue('E2E Test Apartment')
  })

  test('views property detail', async ({ page }) => {
    await page.goto('/properties')
    const cards = page.locator('a.card')
    if ((await cards.count()) > 0) {
      await cards.first().click()
      await expect(page).toHaveURL(/\/properties\//)
    }
  })
})

test.describe('Tenants CRUD', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('lists tenants from seed data', async ({ page }) => {
    await page.goto('/tenants')
    await expect(page.getByRole('heading', { name: 'Locataires' })).toBeVisible()
    await expect(page.locator('table tbody tr').first()).toBeVisible()
  })

  test('creates a new tenant', async ({ page }) => {
    await page.goto('/tenants')
    await page.getByRole('button', { name: 'Nouveau locataire' }).click()
    const modal = page.locator('.modal-box')
    await modal.locator('input[type="text"]').first().fill('Jean')
    await page.getByRole('button', { name: 'Créer' }).click()
  })

  test('views tenant detail', async ({ page }) => {
    await page.goto('/tenants')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await expect(page).toHaveURL(/\/tenants\//)
  })
})

test.describe('Leases', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('lists leases from seed data', async ({ page }) => {
    await page.goto('/leases')
    await expect(page.getByRole('heading', { name: 'Baux' })).toBeVisible()
    await expect(page.locator('table tbody tr').first()).toBeVisible()
  })

  test('views lease detail', async ({ page }) => {
    await page.goto('/leases')
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Détails' }).click()
    await expect(page).toHaveURL(/\/leases\//)
  })
})
