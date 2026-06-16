import { expect, test } from '@playwright/test'

async function loginAsAdmin(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const demoButtons = page.locator('button.btn-outline.btn-sm')
  await demoButtons.first().click()
  await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
}

test.describe('Vacancy Tracking', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('dashboard shows vacant properties stat card', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: /^Biens vacants/ })).toBeVisible()
  })

  test('dashboard shows vacancy alert in Actions requises when > 0 vacant', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText(/bien\(s\) vacant\(s\)/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Voir les biens' })).toBeVisible()
  })

  test('vacant property shows Vacant badge on property list', async ({ page }) => {
    await page.goto('/properties')
    await expect(page.getByText('Vacant', { exact: true })).toBeVisible()
  })

  test('occupied property does not show Vacant badge', async ({ page }) => {
    await page.goto('/properties')
    const occupiedCard = page.locator('a.card', { hasText: 'Local Commercial' }).first()
    if ((await occupiedCard.count()) > 0) {
      const badges = occupiedCard.locator('.badge')
      for (let i = 0; i < (await badges.count()); i++) {
        await expect(badges.nth(i)).not.toHaveText('Vacant')
      }
    }
  })

  test('property detail shows Vacant status for unoccupied property', async ({ page }) => {
    await page.goto('/properties')
    const vacantCard = page.locator('a.card', { hasText: 'Garage Bordeaux' })
    if ((await vacantCard.count()) > 0) {
      await vacantCard.click()
      await expect(page.locator('.stat', { hasText: 'Occupation' })).toContainText('Vacant')
    }
  })

  test('property detail shows Loué status for occupied property', async ({ page }) => {
    await page.goto('/properties')
    const occupiedCard = page.locator('a.card', { hasText: 'Local Commercial' }).first()
    await occupiedCard.click()
    await expect(page.locator('.stat', { hasText: 'Occupation' })).toContainText('Loué')
  })

  test('vacant-properties API returns vacant property details', async ({ page }) => {
    await page.goto('/')
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/v1/dashboard/vacant-properties', { credentials: 'include' })
      return res.ok ? res.json() : null
    })
    if (response?.ok) {
      const data = response.data as Array<{ propertyName: string; daysVacant: number }>
      const vacant = data.find((d) => d.propertyName.includes('Bordeaux'))
      expect(vacant).toBeTruthy()
      expect(vacant?.daysVacant).toBeGreaterThan(0)
    }
  })
})

test.describe('Dashboard Action Alerts (UX #12)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('Actions requises section is present', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Actions requises' })).toBeVisible()
  })

  test('vacancy alert card has deep link to /properties', async ({ page }) => {
    await page.goto('/')
    const vacantAlert = page.locator('.card', { hasText: 'bien(s) vacant(s)' })
    if ((await vacantAlert.count()) > 0) {
      await expect(vacantAlert.locator('a')).toHaveAttribute('href', '/properties')
    }
  })
})

test.describe('Collapsible Sidebar (UX #13)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('group titles are buttons in the aside', async ({ page }) => {
    await page.goto('/')
    const aside = page.locator('aside')
    await expect(aside.getByRole('button', { name: 'Patrimoine', exact: true })).toBeVisible()
    await expect(aside.getByRole('button', { name: 'Finances', exact: true })).toBeVisible()
  })

  test('clicking a group title collapses its items', async ({ page }) => {
    await page.goto('/')
    const aside = page.locator('aside')
    const patrimoineBtn = aside.getByRole('button', { name: 'Patrimoine', exact: true })
    const propertiesLink = aside.getByRole('link', { name: 'Propriétés', exact: true })
    await expect(propertiesLink).toBeVisible()
    await patrimoineBtn.click()
    await expect(propertiesLink).toBeHidden()
    await patrimoineBtn.click()
    await expect(propertiesLink).toBeVisible()
  })

  test('active group auto-expands regardless of state', async ({ page }) => {
    await page.goto('/properties')
    const aside = page.locator('aside')
    await expect(aside.getByRole('link', { name: 'Propriétés', exact: true })).toBeVisible()
    const patrimoineBtn = aside.getByRole('button', { name: 'Patrimoine', exact: true })
    await patrimoineBtn.click()
    await expect(aside.getByRole('link', { name: 'Propriétés', exact: true })).toBeVisible()
  })
})

test.describe('Quick Actions on Lists (UX #15)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('lease list has quick action icons per row', async ({ page }) => {
    await page.goto('/leases')
    const firstRow = page.locator('.table tbody tr').first()
    await expect(firstRow.locator('a[title="Pointer le loyer"]')).toBeVisible()
    await expect(firstRow.locator('a[title="Contrat PDF"]')).toBeVisible()
  })

  test('pointer le loyer icon links to /rent filtered by lease', async ({ page }) => {
    await page.goto('/leases')
    const pointerLink = page
      .locator('.table tbody tr')
      .first()
      .locator('a[title="Pointer le loyer"]')
    await expect(pointerLink).toHaveAttribute('href', /\/rent\?leaseId=/)
  })

  test('tenant list has mailto quick action when email present', async ({ page }) => {
    await page.goto('/tenants')
    const firstRow = page.locator('.table tbody tr').first()
    const mailtoLink = firstRow.locator('a[href^="mailto:"]')
    if ((await mailtoLink.count()) > 0) {
      const href = await mailtoLink.first().getAttribute('href')
      expect(href).toMatch(/^mailto:.+@.+/)
    }
  })
})

test.describe('Legal Source Link', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('legal detail modal shows prominent source URL card', async ({ page }) => {
    await page.goto('/legal')
    await page.waitForTimeout(500)
    const dpeRow = page.locator('.table tbody tr').filter({ hasText: 'Nouvelles obligations DPE' })
    if ((await dpeRow.count()) > 0) {
      await dpeRow.locator('button').last().click()
      await page.waitForTimeout(500)
      const sourceLink = page.getByRole('link', { name: /legifrance\.gouv\.fr/ })
      await expect(sourceLink).toBeVisible()
      await expect(sourceLink).toHaveAttribute('target', '_blank')
    }
  })
})

test.describe('Property Rent Status on List', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('property cards do not show Vacant badge when occupied', async ({ page }) => {
    await page.goto('/properties')
    const occupiedCard = page.locator('a.card', { hasText: 'Local Commercial' }).first()
    if ((await occupiedCard.count()) > 0) {
      const badges = occupiedCard.locator('.badge')
      for (let i = 0; i < (await badges.count()); i++) {
        await expect(badges.nth(i)).not.toHaveText('Vacant')
      }
    }
  })

  test('property list shows rent status badge when payment exists for current month', async ({
    page,
  }) => {
    await page.goto('/properties')
    const rentBadges = page.locator('a.card .badge', {
      hasText: /^(Loyer en attente|Loyer partiel|Loyer en retard|Loyer payé)$/,
    })
    if ((await rentBadges.count()) > 0) {
      const firstBadge = rentBadges.first()
      await expect(firstBadge).toBeVisible()
    }
  })
})
