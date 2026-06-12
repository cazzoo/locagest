import { expect, test } from '@playwright/test'

test.describe('Authentication', () => {
  test('shows login form for unauthenticated users', async ({ page }) => {
    await page.goto('/')
    // AuthGuard renders LoginPage inline — URL stays at /, but login form is shown
    await expect(page.getByRole('heading', { name: 'LocaGest' })).toBeVisible()
    await expect(page.getByText('Se connecter')).toBeVisible()
  })

  test('shows dev quick-login buttons in development', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('Connexion rapide')).toBeVisible()
    // Buttons show user name + role badge (e.g. "Admin Locagest" with badge)
    const demoButtons = page.locator('button.btn-outline.btn-sm')
    await expect(demoButtons).toHaveCount(3)
  })

  test('can login as admin via dev quick-login', async ({ page }) => {
    await page.goto('/')
    // Click the first demo button (admin)
    const demoButtons = page.locator('button.btn-outline.btn-sm')
    await demoButtons.first().click()
    // After login, should see the shell (sidebar + topbar)
    await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()
  })

  test('can login as manager via dev quick-login', async ({ page }) => {
    await page.goto('/')
    const demoButtons = page.locator('button.btn-outline.btn-sm')
    await demoButtons.nth(1).click()
    await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
  })

  test('can login as viewer via dev quick-login', async ({ page }) => {
    await page.goto('/')
    const demoButtons = page.locator('button.btn-outline.btn-sm')
    await demoButtons.nth(2).click()
    await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
  })

  test('can login via email/password form', async ({ page }) => {
    await page.goto('/')
    await page.locator('#email').fill('admin@locagest.fr')
    await page.locator('#password').fill('Test1234!')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()
  })

  test('shows error on invalid credentials', async ({ page }) => {
    await page.goto('/')
    await page.locator('#email').fill('admin@locagest.fr')
    await page.locator('#password').fill('wrongpassword')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page.locator('.alert-error')).toBeVisible()
  })

  test('can logout', async ({ page }) => {
    await page.goto('/')
    const demoButtons = page.locator('button.btn-outline.btn-sm')
    await demoButtons.first().click()
    await expect(page.locator('aside').getByText('LocaGest')).toBeVisible()

    // Logout is in the avatar dropdown
    await page.locator('.dropdown.dropdown-end .btn-circle.avatar').click()
    await page.getByText('Déconnexion').click()
    // After logout, login form reappears
    await expect(page.getByText('Se connecter')).toBeVisible()
  })
})
