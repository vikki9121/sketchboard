import { expect, test } from '@playwright/test'

test('a rectangle survives a reload', async ({ page }) => {
  await page.goto('/')
  const editor = page.locator('.editor')
  const welcome = page.getByRole('heading', { name: 'Sketchboard' })
  const remove = page.getByRole('toolbar').getByRole('button', { name: /^Delete/ })
  await expect(editor).toHaveAttribute('data-save-state', 'saved')
  await expect(welcome).toBeVisible()

  await page.getByRole('button', { name: 'Rectangle (R)' }).click()
  await page.mouse.move(300, 250)
  await page.mouse.down()
  await page.mouse.move(500, 380, { steps: 5 })
  await page.mouse.up()
  await expect(welcome).toBeHidden()
  await expect(editor).toHaveAttribute('data-save-state', 'saved')

  await page.reload()
  await expect(editor).toHaveAttribute('data-save-state', 'saved')
  await expect(welcome).toBeHidden()

  // It is where it was drawn: clicking inside selects it, so Delete turns on
  await expect(remove).toBeDisabled()
  await page.mouse.click(400, 300)
  await expect(remove).toBeEnabled()
  await remove.click()
  await expect(welcome).toBeVisible()
})
