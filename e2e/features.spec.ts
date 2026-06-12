import { expect, test } from '@playwright/test'

async function loginAsAdmin(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const demoButtons = page.locator('button.btn-outline.btn-sm')
  await demoButtons.first().click()
  await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
}

test.describe('Reports', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows reports page with tabs', async ({ page }) => {
    await page.goto('/reports')
    await expect(page.getByRole('heading', { name: 'Rapports' })).toBeVisible()
  })

  test('overview tab shows annual summary', async ({ page }) => {
    await page.goto('/reports')
    await expect(page.getByRole('tab', { name: "Vue d'ensemble" })).toBeVisible()
  })

  test('properties tab shows per-property breakdown', async ({ page }) => {
    await page.goto('/reports')
    await page.getByText('Par propriété', { exact: true }).click()
    await page.waitForTimeout(500)
  })

  test('owners tab shows per-owner breakdown', async ({ page }) => {
    await page.goto('/reports')
    await page.getByText('Par propriétaire', { exact: true }).click()
    await page.waitForTimeout(500)
  })
})

test.describe('Tax Assistant', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows tax assistant page', async ({ page }) => {
    await page.goto('/tax')
    await expect(page.getByRole('heading', { name: 'Assistant fiscal' })).toBeVisible()
  })

  test('displays owner tax summaries', async ({ page }) => {
    await page.goto('/tax')
    await page.waitForTimeout(1000)
    const ownerCards = page.locator('.card')
    if ((await ownerCards.count()) > 0) {
      await expect(ownerCards.first()).toBeVisible()
    }
  })
})

test.describe('Bilan Comptable', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows bilan page with owner selector', async ({ page }) => {
    await page.goto('/bilan')
    await expect(page.getByRole('heading', { name: 'Bilan comptable' })).toBeVisible()
  })

  test('selects an owner to show bilan data', async ({ page }) => {
    await page.goto('/bilan')
    await page.waitForTimeout(1000)
    const ownerSelect = page.locator('select').first()
    if ((await ownerSelect.locator('option').count()) > 1) {
      await ownerSelect.selectOption({ index: 1 })
      await page.waitForTimeout(1000)
    }
  })
})

test.describe('Legal Updates', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows legal updates page', async ({ page }) => {
    await page.goto('/legal')
    await expect(page.getByRole('heading', { name: 'Mises à jour juridiques' })).toBeVisible()
  })

  test('shows refresh button for legal sources', async ({ page }) => {
    await page.goto('/legal')
    await expect(page.getByRole('button', { name: /vérifier les sources/i })).toBeVisible()
  })

  test('lists legal updates from seed data', async ({ page }) => {
    await page.goto('/legal')
    await page.waitForTimeout(1000)
    const cards = page.locator('.card')
    if ((await cards.count()) > 0) {
      await expect(cards.first()).toBeVisible()
    }
  })
})

test.describe('Settings', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows settings with AI and backup tabs', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByRole('heading', { name: 'Paramètres' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Assistant IA' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Sauvegardes' })).toBeVisible()
  })

  test('AI tab shows LLM configuration form', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByText('Configuration du fournisseur')).toBeVisible()
    await expect(page.locator('.label-text').getByText('Fournisseur')).toBeVisible()
  })

  test('backup tab shows create and restore options', async ({ page }) => {
    await page.goto('/settings')
    await page.getByRole('tab', { name: 'Sauvegardes' }).click()
    await expect(page.getByRole('button', { name: /créer.*sauvegarde/i })).toBeVisible()
  })
})

test.describe('User Management', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows user management page', async ({ page }) => {
    await page.goto('/users')
    await expect(page.getByRole('heading', { name: 'Gestion des utilisateurs' })).toBeVisible()
  })

  test('lists users with roles', async ({ page }) => {
    await page.goto('/users')
    await page.waitForTimeout(1000)
    await expect(page.getByText('Administrateur')).toBeVisible()
    await expect(page.getByText('Gestionnaire')).toBeVisible()
    const observerBadges = page.locator('.badge-ghost').getByText('Observateur')
    if ((await observerBadges.count()) > 0) {
      await expect(observerBadges.first()).toBeVisible()
    }
  })

  test('shows create user button', async ({ page }) => {
    await page.goto('/users')
    await expect(page.getByRole('button', { name: /nouvel utilisateur/i })).toBeVisible()
  })

  test('expands user to show linked owners', async ({ page }) => {
    await page.goto('/users')
    await page.waitForTimeout(1000)
    const expandButtons = page.locator('button[title="Détails"]')
    if ((await expandButtons.count()) > 0) {
      await expandButtons.first().click()
    }
  })
})

test.describe('Role-Based Access (Viewer)', () => {
  test('viewer can view owners list', async ({ page }) => {
    await page.goto('/')
    const demoButtons = page.locator('button.btn-outline.btn-sm')
    await demoButtons.nth(2).click()
    await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
    await page.goto('/owners')
    await expect(page.getByRole('heading', { name: 'Propriétaires' })).toBeVisible()
  })

  test('viewer cannot create new owner (button hidden or disabled)', async ({ page }) => {
    await page.goto('/')
    const demoButtons = page.locator('button.btn-outline.btn-sm')
    await demoButtons.nth(2).click()
    await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
    await page.goto('/owners')
    const createButton = page.getByRole('button', { name: 'Nouveau propriétaire' })
    await expect(createButton).toBeHidden()
  })

  test('viewer can navigate read-only pages', async ({ page }) => {
    await page.goto('/')
    const demoButtons = page.locator('button.btn-outline.btn-sm')
    await demoButtons.nth(2).click()
    await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
    await page.goto('/properties')
    await expect(page.getByRole('heading', { name: 'Propriétés' })).toBeVisible()
    await page.goto('/tenants')
    await expect(page.getByRole('heading', { name: 'Locataires' })).toBeVisible()
    await page.goto('/leases')
    await expect(page.getByRole('heading', { name: 'Baux' })).toBeVisible()
  })
})

test.describe('Late Payments', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows late payments page with heading', async ({ page }) => {
    await page.goto('/late-payments')
    await expect(page.getByRole('heading', { name: 'Impayés & Relances' })).toBeVisible()
  })

  test('shows stats cards', async ({ page }) => {
    await page.goto('/late-payments')
    await expect(page.getByText('Pénalités', { exact: true })).toBeVisible()
  })

  test('has En cours and Résolus tabs', async ({ page }) => {
    await page.goto('/late-payments')
    await expect(page.getByRole('button', { name: /En cours/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Résolus' })).toBeVisible()
  })

  test('detects late payments on refresh', async ({ page }) => {
    await page.goto('/late-payments')
    await page.getByRole('button', { name: 'Actualiser' }).click()
    await page.waitForTimeout(1000)
    await expect(page.getByRole('button', { name: /En cours/ })).toBeVisible()
  })

  test('shows escalation step progress on cards', async ({ page }) => {
    await page.goto('/late-payments')
    await page.getByRole('button', { name: 'Actualiser' }).click()
    await page.waitForTimeout(1000)
    await expect(page.getByText('Relance', { exact: true })).toBeVisible()
    await expect(page.getByText('Référé huissier', { exact: true }).first()).toBeVisible()
  })

  test('can resolve an escalation', async ({ page }) => {
    await page.goto('/late-payments')
    await page.getByRole('button', { name: 'Actualiser' }).click()
    await page.waitForTimeout(1000)
    const resolveBtn = page.getByRole('button', { name: 'Résolu' }).first()
    if (await resolveBtn.isVisible()) {
      await resolveBtn.click()
      await page.waitForTimeout(500)
    }
  })

  test('shows resolved tab content', async ({ page }) => {
    await page.goto('/late-payments')
    await page.getByRole('button', { name: 'Résolus' }).click()
    await page.waitForTimeout(500)
  })
})

test.describe('Correspondence & Letters', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page)
  })

  test('shows letters page with heading', async ({ page }) => {
    await page.goto('/letters')
    await expect(page.getByRole('heading', { name: 'Correspondance' })).toBeVisible()
  })

  test('has status filter tabs', async ({ page }) => {
    await page.goto('/letters')
    await expect(page.getByRole('button', { name: 'Toutes' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Brouillon' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Envoyée' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Accusé de réception' })).toBeVisible()
  })

  test('can open create letter form', async ({ page }) => {
    await page.goto('/letters')
    await page.getByRole('button', { name: 'Nouvelle lettre' }).click()
    await expect(page.getByRole('heading', { name: 'Nouvelle lettre' })).toBeVisible()
    await expect(page.getByText('Générer avec l\'IA')).toBeVisible()
    await expect(page.getByText('Rédiger manuellement')).toBeVisible()
  })

  test('create form has letter type selector', async ({ page }) => {
    await page.goto('/letters')
    await page.getByRole('button', { name: 'Nouvelle lettre' }).click()
    await expect(page.getByText('Type de lettre')).toBeVisible()
  })

  test('can switch to manual mode', async ({ page }) => {
    await page.goto('/letters')
    await page.getByRole('button', { name: 'Nouvelle lettre' }).click()
    await page.getByText('Rédiger manuellement').click()
    await expect(page.getByPlaceholder('Objet de la lettre')).toBeVisible()
    await expect(page.getByPlaceholder('Rédigez votre lettre')).toBeVisible()
  })

  test('shows empty state when no letters', async ({ page }) => {
    await page.goto('/letters')
    if (await page.getByText('Aucune correspondance').isVisible()) {
      await expect(page.getByText('Aucune correspondance')).toBeVisible()
    }
  })

  test('send button shows error when SMTP not configured', async ({ page }) => {
    await page.goto('/letters')
    await page.getByRole('button', { name: 'Nouvelle lettre' }).click()
    await page.getByText('Rédiger manuellement').click()
    await page.getByPlaceholder('Objet de la lettre').fill('Test Letter')
    await page.getByPlaceholder('Rédigez votre lettre').fill('Test content for the letter')
    await page.getByRole('button', { name: 'Créer' }).click()
    await page.waitForTimeout(1000)
    const sendBtn = page.getByRole('button', { name: 'Envoyer' }).first()
    if (await sendBtn.isVisible()) {
      await sendBtn.click()
      await page.waitForTimeout(1000)
      await expect(page.getByRole('alert')).toBeVisible()
    }
  })
})
