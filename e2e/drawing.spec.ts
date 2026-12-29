import { expect, test, type Page } from '@playwright/test'
import type { Element } from '../src/scene/types'

/** The elements as autosave stored them. */
async function saved(page: Page): Promise<Element[]> {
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

const types = async (page: Page) => (await saved(page)).map((el) => el.type)

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.editor')).toHaveAttribute('data-save-state', 'saved')
})

test('every drawing tool, then undo and redo', async ({ page }) => {
  await draw(page, 'r', [300, 150], [400, 220])
  await draw(page, 'd', [450, 150], [550, 220])
  await draw(page, 'o', [600, 150], [700, 220])
  await draw(page, 'a', [300, 300], [400, 360])
  await draw(page, 'l', [450, 300], [550, 360])
  await draw(page, 'p', [600, 300], [700, 360])

  await page.keyboard.press('t')
  await page.mouse.click(320, 450)
  await page.getByRole('textbox', { name: 'Text' }).pressSequentially('hello r')
  await page.keyboard.press('Escape')

  await page.keyboard.press('n')
  await page.mouse.click(500, 450)
  await page.getByRole('textbox', { name: 'Sticky note text' }).pressSequentially('remember this')
  await page.keyboard.press('Escape')

  const all = ['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'freedraw', 'text', 'sticky']
  await expect.poll(() => types(page)).toEqual(all)
  const elements = await saved(page)
  expect(elements[6].text).toBe('hello r')
  expect(elements[7].text).toBe('remember this')

  await page.getByRole('button', { name: 'Undo' }).click()
  await page.keyboard.press('Control+z')
  await expect.poll(() => types(page)).toEqual(all.slice(0, 6))
  await page.keyboard.press('Control+Shift+z')
  await page.keyboard.press('Control+y')
  await expect.poll(() => types(page)).toEqual(all)

  await page.reload()
  await expect.poll(() => types(page)).toEqual(all)
})

test('an empty text box leaves nothing behind', async ({ page }) => {
  await page.keyboard.press('t')
  await page.mouse.click(300, 300)
  await expect(page.getByRole('textbox', { name: 'Text' })).toBeFocused()
  await page.mouse.click(600, 500)
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect.poll(() => types(page)).toEqual([])
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('resize, rotate and restyle', async ({ page }) => {
  await draw(page, 'r', [300, 250], [500, 380])
  // The south-east handle sits just outside the corner
  await drag(page, [504, 384], [604, 454])
  let [el] = await saved(page)
  expect([el.x, el.y, el.width, el.height]).toEqual([300, 250, 300, 200])

  // Rotate handle above the top edge, dragged round to the right of the shape
  await drag(page, [450, 226], [700, 350])
  await expect.poll(async () => (await saved(page))[0].angle).toBeCloseTo(Math.PI / 2)

  const panel = page.getByRole('complementary', { name: 'Properties' })
  await panel.getByRole('radio', { name: 'Blue' }).first().check()
  await panel.getByTitle('Bold').click()
  await panel.getByTitle('Round').click()
  ;[el] = await saved(page)
  expect(el).toMatchObject({ stroke: 'ink-4', strokeWidth: 4, rounded: true })

  // Focus is on a control in the panel, and the shortcuts still work
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await saved(page))[0].rounded).toBe(false)
  await page.keyboard.press('Delete')
  await expect.poll(() => types(page)).toEqual([])
})

test('multi-select, group, copy, paste, duplicate and erase', async ({ page }) => {
  await draw(page, 'r', [300, 200], [380, 260])
  await draw(page, 'o', [450, 200], [530, 260])

  await page.keyboard.press('v')
  await drag(page, [260, 160], [600, 300])
  await page.keyboard.press('Control+g')
  const grouped = await saved(page)
  expect(grouped[0].groupIds).toHaveLength(1)
  expect(grouped[0].groupIds).toEqual(grouped[1].groupIds)

  // Clicking one member and dragging moves both
  await page.mouse.click(700, 500)
  await drag(page, [300, 230], [300, 330])
  await expect.poll(async () => (await saved(page)).map((el) => el.y)).toEqual([300, 300])

  await page.keyboard.press('Control+c')
  await page.mouse.move(640, 500)
  await page.keyboard.press('Control+v')
  await expect.poll(async () => (await saved(page)).length).toBe(4)
  await page.keyboard.press('Control+d')
  await expect.poll(async () => (await saved(page)).length).toBe(6)

  // Rubbing over one member erases its whole group
  await page.keyboard.press('e')
  await drag(page, [280, 330], [320, 330])
  await expect.poll(async () => (await saved(page)).length).toBe(4)
})

test('double-click edits a sticky note, and undo restores the old words', async ({ page }) => {
  await page.keyboard.press('n')
  await page.mouse.click(400, 250)
  await page.getByRole('textbox', { name: 'Sticky note text' }).pressSequentially('first')
  await page.mouse.click(800, 500)
  await page.mouse.dblclick(450, 300)
  await page.getByRole('textbox', { name: 'Sticky note text' }).fill('second')
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await saved(page))[0].text).toBe('second')
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await saved(page))[0].text).toBe('first')
})

test('lock keeps the tool in hand', async ({ page }) => {
  await page.keyboard.press('q')
  await draw(page, 'r', [300, 200], [380, 260])
  await drag(page, [450, 200], [530, 260])
  await expect.poll(() => types(page)).toEqual(['rectangle', 'rectangle'])
})
