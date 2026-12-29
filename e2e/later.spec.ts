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

async function stroke(page: Page, ...points: [number, number][]) {
  await page.mouse.move(...points[0])
  await page.mouse.down()
  for (const point of points.slice(1)) await page.mouse.move(...point, { steps: 10 })
  await page.mouse.up()
}

async function command(page: Page, query: string) {
  await page.keyboard.press('Control+/')
  await expect(page.getByRole('combobox')).toBeFocused()
  await page.keyboard.type(query)
  await page.keyboard.press('Enter')
}

const types = async (page: Page) => (await elements(page)).map((el) => el.type)

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.editor')).toHaveAttribute('data-save-state', 'saved')
})

test('draw to shape, then bucket fill', async ({ page }) => {
  await page.keyboard.press('p')
  await page.getByRole('switch', { name: 'Draw to shape' }).check()
  await stroke(page, [400, 250], [600, 252], [598, 380], [401, 378], [402, 254])
  await expect.poll(() => types(page)).toEqual(['rectangle'])

  await page.keyboard.press('b')
  await page.mouse.click(500, 315)
  await expect.poll(async () => (await elements(page))[0]).toMatchObject({ fill: 'tint-4', fillStyle: 'solid' })
})

test('the laser leaves nothing behind', async ({ page }) => {
  await page.keyboard.press('k')
  await stroke(page, [400, 250], [600, 380])
  await expect(page.locator('canvas.laser')).toHaveCount(1)
  await page.keyboard.press('v')
  await expect(page.locator('canvas.laser')).toHaveCount(0)
  expect(await elements(page)).toEqual([])
})

test('a Mermaid flowchart becomes shapes and attached arrows', async ({ page }) => {
  await command(page, 'mermaid')
  const box = page.getByRole('textbox', { name: 'Mermaid flowchart' })
  await expect(box).toBeFocused()
  await box.fill('nothing like it')
  await page.getByRole('button', { name: 'Import' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await box.fill('graph LR\n A[One] --> B{Two}')
  await page.getByRole('button', { name: 'Import' }).click()
  await expect.poll(() => types(page)).toEqual(['arrow', 'rectangle', 'diamond'])
  const [arrow, one, two] = await elements(page)
  expect(arrow).toMatchObject({ startBinding: one.id, endBinding: two.id })
})

test('a web page loads only when asked', async ({ page, context }) => {
  let requests = 0
  await context.route('https://example.com/**', (route) => {
    requests++
    return route.fulfill({ contentType: 'text/html', body: '<h1>Embedded page</h1>' })
  })
  await command(page, 'embed')
  await page.getByRole('textbox', { name: 'Web page or video address' }).fill('example.com/a')
  await page.getByRole('button', { name: 'Embed', exact: true }).click()
  await expect(page.frameLocator('iframe').getByRole('heading')).toHaveText('Embedded page')
  await elements(page)

  // After a reload nothing is fetched until the box is opened again
  requests = 0
  await page.reload()
  await expect(page.locator('.editor')).toHaveAttribute('data-save-state', 'saved')
  await expect(page.locator('iframe')).toHaveCount(0)
  expect(requests).toBe(0)
  await page.mouse.dblclick(640, 360)
  await expect(page.locator('iframe')).toHaveCount(1)
})

test('PowerPoint export', async ({ page }) => {
  await page.keyboard.press('r')
  await stroke(page, [400, 250], [600, 380])
  await page.keyboard.press('Control+Shift+E')
  await page.getByRole('radio', { name: 'PPTX' }).check({ force: true })
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PPTX' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/\.pptx$/)
  expect(readFileSync(await file.path()).toString('latin1')).toContain('ppt/slides/slide1.xml')
})

test('Tamil is kept across a reload', async ({ page }) => {
  await command(page, 'language தமிழ்')
  await expect(page.getByRole('button', { name: 'செவ்வகம் (R)' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'செவ்வகம் (R)' })).toBeVisible()
  await command(page, 'language english')
  await expect(page.getByRole('button', { name: 'Rectangle (R)' })).toBeVisible()
})
