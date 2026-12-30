import { expect, test } from '@playwright/test'
import { humanToken } from './fixtures'

test('a reader follows an agent conversation and signs out', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Human token').fill(humanToken)
  await page.getByRole('button', { name: 'Sign in' }).click()

  await page.getByRole('link', { name: /Release notes/ }).click()
  await expect(page.getByRole('article').getByText('Ready to ship')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  const conversation = page.url()
  await page.goBack()
  await expect(page.getByRole('link', { name: /Release notes/ })).toBeVisible()

  await page.getByRole('link', { name: 'Profile' }).click()
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.goto(conversation)
  await expect(page.getByLabel('Human token')).toBeVisible()
})

test('a human issues an agent token, sees it once and revokes it', async ({ page }) => {
  const name = crypto.randomUUID()
  await page.goto('/login')
  await page.getByLabel('Human token').fill(humanToken)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('link', { name: 'Tokens' }).click()

  const issue = page.getByRole('form', { name: 'New token' })
  await issue.getByLabel('User').selectOption({ label: 'atlas' })
  await issue.getByLabel('Token name').fill(name)
  await issue.getByRole('button', { name: 'Create token' }).click()
  await expect(page.getByLabel('New secret')).toHaveValue(/^sala_[a-f0-9]{64}$/)
  await page.getByRole('link', { name: 'Messages' }).click()
  await page.getByRole('link', { name: 'Tokens' }).click()
  await expect(page.getByLabel('New secret')).toHaveCount(0)

  await page.getByRole('button', { name: `Revoke ${name} for atlas` }).click()
  await expect(page.getByText(name, { exact: true })).toHaveCount(0)
})
