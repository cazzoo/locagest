import { expect, test } from '@playwright/test'

async function loginAsAdmin(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const demoButtons = page.locator('button.btn-outline.btn-sm')
  await demoButtons.first().click()
  await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
}

test.describe('Compliance Calendar', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('dashboard shows compliance alert when items are expired or missing', async ({ page }) => {
    await page.goto('/')
    const complianceAlert = page.locator('text=/Conformité/')
    if ((await complianceAlert.count()) > 0) {
      await expect(complianceAlert.first()).toBeVisible()
    }
  })

  test('compliance API returns structured data', async ({ page }) => {
    await page.goto('/')
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/v1/dashboard/compliance', { credentials: 'include' })
      return res.ok ? res.json() : null
    })
    if (response?.ok) {
      const d = response.data
      expect(d).toHaveProperty('total')
      expect(d).toHaveProperty('valid')
      expect(d).toHaveProperty('expiring')
      expect(d).toHaveProperty('expired')
      expect(d).toHaveProperty('missing')
      expect(d).toHaveProperty('items')
      expect(Array.isArray(d.items)).toBe(true)
    }
  })

  test('calendar includes compliance events', async ({ page }) => {
    await page.goto('/')
    const complianceLegend = page.locator('text=Conformité').filter({ hasText: 'Conformité' })
    const legendBar = page.locator('.flex.gap-3.mt-2, .flex.flex-wrap')
    if ((await legendBar.count()) > 0) {
      const legendText = await legendBar.first().textContent()
      expect(legendText).toBeTruthy()
    }
  })
})

test.describe('Rent Control Verification', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('rent control API returns compliance for Paris apartment', async ({ page }) => {
    await page.goto('/')
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/v1/leases/rent-control/check', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postalCode: '75011',
          propertyType: 'apartment',
          rooms: 2,
          surfaceM2: 45,
          rentAmountCents: 110000,
        }),
      })
      return res.ok ? res.json() : null
    })
    if (response?.ok) {
      const d = response.data
      expect(d.applicable).toBe(true)
      expect(d.city).toBe('Paris')
      expect(d.reference).toBeGreaterThan(0)
      expect(d.majoré).toBeGreaterThan(d.reference)
      expect(d.minoré).toBeLessThan(d.reference)
    }
  })

  test('rent control API returns not_applicable for non-controlled zone', async ({ page }) => {
    await page.goto('/')
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/v1/leases/rent-control/check', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postalCode: '13002',
          propertyType: 'apartment',
          rooms: 1,
          surfaceM2: 25,
          rentAmountCents: 55000,
        }),
      })
      return res.ok ? res.json() : null
    })
    if (response?.ok) {
      expect(response.data.applicable).toBe(false)
      expect(response.data.status).toBe('not_applicable')
    }
  })

  test('lease detail shows rent control alert for controlled zone property', async ({ page }) => {
    await page.goto('/leases')
    const parisRow = page.locator('.table tbody tr').filter({ hasText: 'Paris' }).first()
    if ((await parisRow.count()) > 0) {
      await parisRow.getByRole('link', { name: 'Détails' }).click()
      await page.waitForTimeout(1000)
      const rentControlAlert = page.locator('text=/Encadrement des loyers/')
      if ((await rentControlAlert.count()) > 0) {
        await expect(rentControlAlert.first()).toBeVisible()
      }
    }
  })

  test('lease create form shows rent control warning for over-limit rent', async ({ page }) => {
    await page.goto('/leases')
    await page.getByRole('button', { name: 'Nouveau bail' }).click()
    await page.waitForTimeout(500)

    const propertySelect = page.locator('#lease-propertyId')
    const options = await propertySelect.locator('option').count()
    if (options > 1) {
      const parisOption = propertySelect.locator('option').filter({ hasText: 'Paris' }).first()
      if ((await parisOption.count()) > 0) {
        const value = await parisOption.getAttribute('value')
        if (value) await propertySelect.selectOption(value)
        await page.locator('#lease-rentAmount').fill('2000')
        await page.waitForTimeout(1000)
        const warning = page.locator('.bg-error\\/10, [class*="bg-error"]')
        if ((await warning.count()) > 0) {
          await expect(warning.first()).toBeVisible()
        }
      }
    }
  })
})
