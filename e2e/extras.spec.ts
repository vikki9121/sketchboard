import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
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

async function draw(page: Page, key: string, from: [number, number], to: [number, number]) {
  await page.keyboard.press(key)
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 5 })
  await page.mouse.up()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.editor')).toHaveAttribute('data-save-state', 'saved')
})

test('Ctrl+arrow grows a flowchart, one undo step at a time', async ({ page }) => {
  await draw(page, 'r', [300, 250], [420, 330])
  await page.keyboard.press('Control+ArrowRight')
  await page.keyboard.press('Control+ArrowDown')
  const types = async () => (await elements(page)).map((el) => el.type)
  await expect.poll(types).toEqual(['rectangle', 'arrow', 'rectangle', 'arrow', 'rectangle'])
  const board = await elements(page)
  expect(board[3]).toMatchObject({ startBinding: board[2].id, endBinding: board[4].id })

  await page.keyboard.press('Control+z')
  await expect.poll(types).toEqual(['rectangle', 'arrow', 'rectangle'])
})

test('frames are presented in reading order', async ({ page }) => {
  await draw(page, 'f', [600, 200], [800, 340])
  await page.getByRole('textbox', { name: 'Frame name' }).fill('Second')
  await page.mouse.click(100, 600)
  await draw(page, 'f', [300, 200], [500, 340])
  await page.getByRole('textbox', { name: 'Frame name' }).fill('First')
  await page.keyboard.press('v')
  await page.mouse.click(100, 600)

  await page.getByRole('button', { name: 'Main menu' }).click()
  await page.getByRole('menuitem', { name: 'Present frames' }).click()
  const show = page.getByRole('dialog', { name: 'Presentation' })
  await expect(show.getByRole('img', { name: 'First' })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(show.getByRole('img', { name: 'Second' })).toBeVisible()
  await expect(show.getByRole('status')).toHaveText('2 / 2')
  await show.getByRole('button', { name: 'Stop presenting' }).click()
  await expect(show).toHaveCount(0)
})

test('presenting without frames says what to do', async ({ page }) => {
  await page.keyboard.press('Control+/')
  await page.getByRole('combobox').fill('present')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Draw a frame first')).toBeVisible()
})

test('PDF export has a page per frame', async ({ page }) => {
  await draw(page, 'f', [300, 200], [500, 340])
  await draw(page, 'r', [350, 240], [450, 300])
  await draw(page, 'f', [600, 200], [800, 340])
  await page.keyboard.press('Control+Shift+E')
  await page.getByRole('radio', { name: 'PDF' }).check({ force: true })

  const save = async () => {
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download PDF' }).click()
    const file = await download
    expect(file.suggestedFilename()).toMatch(/\.pdf$/)
    return readFileSync(await file.path())
  }
  const framed = await save()
  expect(framed.toString('latin1')).toContain('/Count 2')

  // The picture really is compressed RGB of the stated size
  const text = framed.toString('latin1')
  const match = /\/Width (\d+) \/Height (\d+)[^>]*\/Length (\d+) >>\nstream\n/.exec(text)!
  const start = match.index + match[0].length
  const rgb = inflateSync(framed.subarray(start, start + Number(match[3])))
  expect(rgb.length).toBe(Number(match[1]) * Number(match[2]) * 3)

  await page.getByRole('switch', { name: 'One page per frame' }).click()
  expect((await save()).toString('latin1')).toContain('/Count 1')
})
