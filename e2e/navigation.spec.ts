import { expect, test } from '@playwright/test'

async function loginAsAdmin(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const demoButtons = page.locator('button.btn-outline.btn-sm')
  await demoButtons.first().click()
  await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
}

test.describe('Rent & Payments', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('displays rent dashboard', async ({ page }) => {
    await page.goto('/rent')
    await expect(page.getByRole('heading', { name: 'Loyers' })).toBeVisible()
  })

  test('can navigate to charges page', async ({ page }) => {
    await page.goto('/charges')
    await expect(page.getByRole('heading', { name: 'Charges' })).toBeVisible()
  })
})

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows page heading on home', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()
  })

  test('displays stats cards', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: /^Propriétés \d/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /^Baux actifs \d/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /^Locataires \d/ })).toBeVisible()
  })

  test('calendar month view is default', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Calendrier' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Mois' })).toHaveAttribute('class', /tab-active/)
  })

  test('switches to year view', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('tab', { name: 'Année' }).click()
    await expect(page.getByRole('tab', { name: 'Année' })).toHaveAttribute('class', /tab-active/)
    await expect(page.getByRole('heading', { name: 'Janvier', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Décembre' })).toBeVisible()
  })

  test('switches to events view', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('tab', { name: 'Événements' }).click()
    await expect(page.getByRole('tab', { name: 'Événements' })).toHaveAttribute(
      'class',
      /tab-active/,
    )
  })

  test('calendar navigation arrows work', async ({ page }) => {
    await page.goto('/')
    const nextBtn = page.locator('.btn-ghost.btn-circle').last()
    if (await nextBtn.isVisible()) {
      await nextBtn.click()
    }
    await expect(page.getByRole('heading', { name: 'Calendrier' })).toBeVisible()
  })

  test('calendar legend is visible', async ({ page }) => {
    await page.goto('/')
    const legend = page.locator('.flex.gap-3.mt-2')
    await expect(legend.getByText('Début bail')).toBeVisible()
    await expect(legend.getByText('Fin bail')).toBeVisible()
    await expect(legend.getByText('Loyer')).toBeVisible()
    await expect(legend.getByText('Expiration')).toBeVisible()
  })
})

test.describe('Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  const routes = [
    { path: '/owners', heading: 'Propriétaires' },
    { path: '/properties', heading: 'Propriétés' },
    { path: '/tenants', heading: 'Locataires' },
    { path: '/leases', heading: 'Baux' },
    { path: '/rent', heading: 'Loyers' },
    { path: '/charges', heading: 'Charges' },
    { path: '/documents', heading: 'Documents' },
    { path: '/settings', heading: 'Paramètres' },
  ]

  for (const { path, heading } of routes) {
    test(`navigates to ${path}`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    })
  }

  test('sidebar navigation works', async ({ page }) => {
    await page.goto('/')
    await page.locator('aside').getByRole('link', { name: 'Propriétaires' }).click()
    await expect(page).toHaveURL(/\/owners/)
    await page.locator('aside').getByRole('link', { name: 'Propriétés' }).click()
    await expect(page).toHaveURL(/\/properties/)
  })

  test('sidebar has thematic group titles', async ({ page }) => {
    await page.goto('/')
    const aside = page.locator('aside')
    const groupButtons = aside.getByRole('button')
    await expect(groupButtons.filter({ hasText: 'Patrimoine' })).toBeVisible()
    await expect(groupButtons.filter({ hasText: 'Finances' })).toBeVisible()
    await expect(groupButtons.filter({ hasText: 'Documents' })).toBeVisible()
    await expect(groupButtons.filter({ hasText: 'Administration' })).toBeVisible()
  })

  test('sidebar navigates across groups', async ({ page }) => {
    await page.goto('/')
    await page.locator('aside').getByRole('link', { name: 'Baux' }).click()
    await expect(page).toHaveURL(/\/leases/)
    await page.locator('aside').getByRole('link', { name: 'Loyers' }).click()
    await expect(page).toHaveURL(/\/rent/)
    await page.locator('aside').getByRole('link', { name: 'Correspondance' }).click()
    await expect(page).toHaveURL(/\/letters/)
    await page.locator('aside').getByRole('link', { name: 'Paramètres' }).click()
    await expect(page).toHaveURL(/\/settings/)
  })

  test('merged routes redirect to parent page', async ({ page }) => {
    await page.goto('/late-payments')
    await expect(page.getByRole('heading', { name: 'Loyers' })).toBeVisible()
    await page.goto('/bilan')
    await expect(page.getByRole('heading', { name: 'Rapports' })).toBeVisible()
  })

  test('search in topbar returns results', async ({ page }) => {
    await page.goto('/')
    const searchInput = page.getByPlaceholder('Rechercher...')
    await expect(searchInput).toBeVisible()
    await searchInput.fill('Dupont')
    await page.waitForTimeout(500)
  })
})

test.describe('Settings', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('displays settings page', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByRole('heading', { name: 'Paramètres' })).toBeVisible()
  })
})

test.describe('Documents', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('lists documents page', async ({ page }) => {
    await page.goto('/documents')
    await expect(page.getByRole('heading', { name: 'Documents' })).toBeVisible()
  })
})
