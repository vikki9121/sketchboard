import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { Element } from '../src/scene/types'

async function elements(page: Page): Promise<Element[]> {
  await expect(page.locator('.editor')).toHaveAttribute('data-save-state', 'saved')
  return page.evaluate(
    () =>
      new Promise<Element[]>((resolve) => {
        const open = indexedDB.open('sketchboard')
        open.onsuccess = () => {
          const get = open.result.transaction('scenes').objectStore('scenes').get('current')
          get.onsuccess = () => resolve(get.result ? JSON.parse(get.result).elements : [])
        }
      }),
  )
}

async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 5 })
  await page.mouse.up()
}

async function draw(page: Page, key: string, from: [number, number], to: [number, number]) {
  await page.keyboard.press(key)
  await drag(page, from, to)
}

async function command(page: Page, query: string) {
  await page.keyboard.press('Control+/')
  await expect(page.getByRole('combobox')).toBeFocused()
  await page.keyboard.type(query)
  await page.keyboard.press('Enter')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.editor')).toHaveAttribute('data-save-state', 'saved')
})

test('a frame takes its contents with it', async ({ page }) => {
  await draw(page, 'r', [400, 250], [460, 300])
  await draw(page, 'f', [350, 200], [600, 400])
  await page.getByRole('textbox', { name: 'Frame name' }).fill('Intro')
  await expect.poll(async () => (await elements(page)).map((el) => el.type)).toEqual(['frame', 'rectangle'])

  // By its border
  await drag(page, [600, 250], [700, 290])
  await expect.poll(async () => (await elements(page)).map((el) => [el.x, el.y])).toEqual([
    [450, 240],
    [500, 290],
  ])
})

test('the grid snaps drawing and moving', async ({ page }) => {
  await page.keyboard.press("Control+'")
  await draw(page, 'r', [307, 212], [396, 287])
  const [el] = await elements(page)
  for (const value of [el.x, el.y, el.width, el.height]) expect(value % 20).toBe(0)

  await drag(page, [350, 250], [363, 263])
  await expect.poll(async () => (await elements(page))[0].x % 20).toBe(0)
})

test('command palette and find', async ({ page }) => {
  await command(page, 'tool sticky')
  await page.mouse.click(400, 250)
  await page.getByRole('textbox', { name: 'Sticky note text' }).pressSequentially('quarterly goals')
  await page.keyboard.press('Escape')

  // Far away from the note, then brought back by searching
  await page.keyboard.press('h')
  await drag(page, [900, 500], [100, 100])
  await page.keyboard.press('Control+f')
  const box = page.getByRole('textbox', { name: 'Find text on the board' })
  await expect(box).toBeFocused()
  await box.fill('GOALS')
  await expect(page.getByRole('status')).toHaveText('1 found')
  await box.press('Enter')
  await expect(page.getByRole('complementary', { name: 'Properties' })).toBeVisible()
  await page.getByRole('button', { name: 'Close sidebar' }).click()

  // The note is now in the middle of the window
  await page.keyboard.press('Delete')
  await expect.poll(async () => (await elements(page)).length).toBe(0)

  await page.keyboard.press('Control+/')
  await page.getByRole('combobox').fill('zzz')
  await expect(page.getByText('No command matches that.')).toBeVisible()
})

test('links go to another element or to a web address', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await context.route('https://example.com/**', (route) => route.fulfill({ body: 'ok' }))
  await draw(page, 'r', [300, 200], [400, 300])
  await draw(page, 'o', [700, 450], [800, 550])
  await page.getByRole('button', { name: 'Copy link to element' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())

  await page.keyboard.press('v')
  await page.mouse.click(350, 250)
  await page.keyboard.press('Control+k')
  const input = page.getByRole('textbox', { name: 'Web address or element link' })
  await input.fill('javascript:alert(1)')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Use a web or mail address')).toBeVisible()
  await input.fill(copied)
  await page.keyboard.press('Enter')
  const [rectangle, ellipse] = await elements(page)
  expect(rectangle.link).toBe(`#element:${ellipse.id}`)

  // The badge sits above and right of the box
  await page.mouse.click(414, 186)
  // Now the ellipse is selected
  await page.keyboard.press('Delete')
  await expect.poll(async () => (await elements(page)).map((el) => el.type)).toEqual(['rectangle'])

  await page.keyboard.press('Control+a')
  await page.keyboard.press('Delete')
  await draw(page, 'r', [300, 200], [400, 300])
  await page.keyboard.press('Control+k')
  await input.fill('example.com/docs')
  await page.keyboard.press('Enter')
  const popup = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Open link' }).click()
  expect((await popup).url()).toBe('https://example.com/docs')
})

test('the library keeps shapes across reloads and files', async ({ page }) => {
  await draw(page, 'r', [300, 200], [400, 300])
  await page.getByRole('button', { name: 'Library and find' }).click()
  await page.getByRole('button', { name: 'Add selection' }).click()
  const item = page.getByRole('button', { name: 'Insert rectangle item' })
  await expect(item.locator('img')).toBeVisible()
  await elements(page)

  await page.reload()
  await page.getByRole('button', { name: 'Library and find' }).click()
  await item.click()
  await expect.poll(async () => (await elements(page)).length).toBe(2)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const content = readFileSync(await (await download).path())
  await page.getByRole('button', { name: 'Remove rectangle item' }).click()
  await expect(item).toHaveCount(0)

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import' }).click()
  await (await chooser).setFiles({ name: 'mine.excalidrawlib', mimeType: '', buffer: content })
  await expect(item).toHaveCount(1)
})

test('the minimap moves the view', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await draw(page, 'r', [300, 200], [400, 300])
  await command(page, 'minimap')
  const minimap = page.getByLabel('Minimap. Click to move the view.')
  const before = await page.screenshot()
  await minimap.click({ position: { x: 20, y: 20 } })
  expect(await page.screenshot()).not.toEqual(before)
  expect(errors).toEqual([])
})

test('opens without a network once visited', async ({ page, context }) => {
  await draw(page, 'r', [300, 200], [400, 300])
  await elements(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.reload()
  await expect.poll(async () => (await elements(page)).length).toBe(1)
  await expect(page.getByRole('toolbar')).toBeVisible()
  await page.goto('/design')
  await expect(page.getByRole('heading', { name: 'Components' })).toBeVisible()
})
