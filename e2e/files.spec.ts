import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { Scene } from '../src/scene/types'

async function saved(page: Page): Promise<Scene> {
  await expect(page.locator('.editor')).toHaveAttribute('data-save-state', 'saved')
  return page.evaluate(
    () =>
      new Promise<Scene>((resolve) => {
        const open = indexedDB.open('sketchboard')
        open.onsuccess = () => {
          const get = open.result.transaction('scenes').objectStore('scenes').get('current')
          get.onsuccess = () => resolve(get.result ? JSON.parse(get.result) : { elements: [], files: {}, appState: {} })
        }
      }),
  )
}

const elements = async (page: Page) => (await saved(page)).elements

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

async function choose(page: Page, ...names: string[]) {
  await page.getByRole('button', { name: 'Main menu' }).click()
  for (const name of names) await page.locator('[role^="menuitem"]').filter({ hasText: name }).last().click()
}

/** A one pixel red PNG. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
  'base64',
)

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.editor')).toHaveAttribute('data-save-state', 'saved')
})

test('an arrow stays attached to the shapes it joins, and shapes take labels', async ({ page }) => {
  await draw(page, 'r', [300, 200], [400, 300])
  await draw(page, 'o', [600, 200], [700, 300])
  await draw(page, 'a', [380, 250], [620, 250])

  let [rect, ellipse, arrow] = await elements(page)
  expect(arrow).toMatchObject({ startBinding: rect.id, endBinding: ellipse.id })
  expect(arrow.x).toBeCloseTo(406)

  await page.keyboard.press('v')
  await page.mouse.click(900, 500)
  await drag(page, [650, 250], [650, 450])
  await expect.poll(async () => (await elements(page))[2].height).toBeGreaterThan(80)

  // Double-click labels a shape; Enter opens the label of the selected one
  await page.mouse.dblclick(350, 250)
  await page.getByRole('textbox', { name: 'Label' }).pressSequentially('Start')
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await elements(page))[0].text).toBe('Start')
  await page.keyboard.press('Enter')
  await page.getByRole('textbox', { name: 'Label' }).pressSequentially(' here and then carry on for a long while')
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await elements(page))[0].height).toBeGreaterThan(100)
  ;[rect, ellipse, arrow] = await elements(page)
  expect(arrow.startBinding).toBe(rect.id)
})

test('saves to a file and opens it again', async ({ page }) => {
  await draw(page, 'r', [300, 200], [400, 300])
  await draw(page, 'd', [500, 200], [600, 300])

  const download = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const file = await download
  expect(file.suggestedFilename()).toMatch(/\.excalidraw$/)
  const content = readFileSync(await file.path())
  expect(JSON.parse(content.toString()).elements).toHaveLength(2)

  await choose(page, 'Reset the canvas')
  await page.getByRole('dialog').getByRole('button', { name: 'Reset' }).click()
  await expect.poll(async () => (await elements(page)).length).toBe(0)

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open a file' }).click()
  await (await chooser).setFiles({ name: 'mine.excalidraw', mimeType: '', buffer: content })
  await expect(page.getByRole('status')).toContainText('Opened mine.excalidraw')
  expect((await elements(page)).map((el) => el.type)).toEqual(['rectangle', 'diamond'])

  const bad = page.waitForEvent('filechooser')
  await page.keyboard.press('Control+o')
  await (await bad).setFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByRole('alert')).toContainText('not a drawing file')
  expect(await elements(page)).toHaveLength(2)
})

for (const format of ['PNG', 'SVG']) {
  test(`exports ${format} that carries the drawing back`, async ({ page }) => {
    await draw(page, 'r', [300, 200], [400, 300])
    await page.keyboard.press('t')
    await page.mouse.click(300, 400)
    await page.getByRole('textbox', { name: 'Text' }).pressSequentially('<b>&"quoted"')
    await page.keyboard.press('Escape')

    await page.keyboard.press('Control+Shift+E')
    const dialog = page.getByRole('dialog', { name: 'Export image' })
    await expect(dialog.getByRole('img', { name: 'Preview of the export' })).toBeVisible()
    await dialog.getByTitle(format).click()
    await dialog.getByTitle('2x').click()
    await dialog.getByRole('switch', { name: 'Include drawing data' }).check()
    const download = page.waitForEvent('download')
    await dialog.getByRole('button', { name: `Download ${format}` }).click()
    const content = readFileSync(await (await download).path())
    await dialog.getByRole('button', { name: 'Close' }).click()

    if (format === 'SVG') {
      // It must be well formed, whatever was typed
      const errors = await page.evaluate(
        (svg) => new DOMParser().parseFromString(svg, 'image/svg+xml').getElementsByTagName('parsererror').length,
        content.toString(),
      )
      expect(errors).toBe(0)
    }

    await page.keyboard.press('Control+a')
    await page.keyboard.press('Delete')
    const chooser = page.waitForEvent('filechooser')
    await page.keyboard.press('Control+o')
    const name = `back.${format.toLowerCase()}`
    await (await chooser).setFiles({ name, mimeType: format === 'PNG' ? 'image/png' : 'image/svg+xml', buffer: content })
    await expect.poll(async () => (await elements(page)).map((el) => el.type)).toEqual(['rectangle', 'text'])
  })
}

test('copies the picture to the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await draw(page, 'r', [300, 200], [400, 300])
  await page.keyboard.press('Control+Shift+E')
  await page.getByRole('dialog').getByRole('button', { name: 'Copy' }).click()
  await expect(page.getByText('Copied to the clipboard.')).toBeAttached()
  const types = await page.evaluate(async () => (await navigator.clipboard.read()).flatMap((item) => item.types))
  expect(types).toContain('image/png')
})

test('inserts a picture that survives a reload, and changes the background', async ({ page }) => {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Insert image (I)' }).click()
  await (await chooser).setFiles({ name: 'dot.png', mimeType: 'image/png', buffer: PIXEL })
  await expect.poll(async () => (await elements(page)).map((el) => el.type)).toEqual(['image'])

  await choose(page, 'Canvas background', 'Blue')
  await expect.poll(async () => (await saved(page)).appState.background).toBe('paper-4')

  await page.reload()
  const scene = await saved(page)
  expect(Object.keys(scene.files)).toEqual([scene.elements[0].fileId])
  expect(scene.appState.background).toBe('paper-4')
})
