import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// WCAG relative-luminance contrast between an element's text and its painted background.
async function contrast(page: Page, selector: string) {
  return page.locator(selector).first().evaluate(element => {
    const rgb = (value: string) => value.match(/[\d.]+/g)!.slice(0, 4).map(Number)
    let node: Element | null = element
    let background = [0, 0, 0, 0]
    while (node && (background[3] ?? 1) === 0) {
      background = rgb(getComputedStyle(node).backgroundColor)
      if (background.length === 3) background.push(1)
      node = node.parentElement
    }
    const luminance = ([r, g, b]: number[]) => [r!, g!, b!]
      .map(channel => channel / 255)
      .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
      .reduce((sum, c, index) => sum + c * [0.2126, 0.7152, 0.0722][index]!, 0)
    const [light, dark] = [luminance(rgb(getComputedStyle(element).color)), luminance(background)].sort((a, b) => b - a)
    return (light! + 0.05) / (dark! + 0.05)
  })
}

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' })

  test('switches to a dark palette that keeps text and controls readable', async ({ page }) => {
    await page.goto('/')
    const pageBackground = await page.evaluate(() => getComputedStyle(document.body.parentElement!).backgroundColor)
    expect(pageBackground).toBe('rgb(23, 20, 27)')
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark')
    for (const selector of ['h1', '.page-intro p', 'label', 'textarea', '.field-hint', '.button.primary', '.button.secondary', 'nav a', 'footer p']) {
      expect(await contrast(page, selector), selector).toBeGreaterThanOrEqual(4.5)
    }
  })
})

test('keeps the scanner warnings and spinner colors defined', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Or type the ingredient list').fill('Active ingredient: Pramoxine 1%\nInactive ingredients: Water, Glycerin')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await expect(page.locator('.scan-unread')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  // The spinner is on screen too briefly to measure, so check the color it is drawn with.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--track'))).not.toBe('')
})

test('keeps the light palette by default', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(250, 248, 246)')
})

test('turns off motion when the device asks for less', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  // Nothing animates yet, so add an element that would, and check the rule overrides it.
  const duration = await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.transition = 'opacity 2s'
    document.body.append(probe)
    return getComputedStyle(probe).transitionDuration
  })
  expect(parseFloat(duration)).toBeLessThan(0.001)
})
