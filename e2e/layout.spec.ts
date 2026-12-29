import { expect, test, type Page } from '@playwright/test'

const pages = ['check', 'my-products', 'my-list', 'backup', 'about']

async function saveProduct(page: Page) {
  await page.goto('/#check')
  await page.getByLabel('Or type the ingredient list').fill('Water, Glycerin, Methylchloroisothiazolinone')
  await page.getByRole('button', { name: 'Check ingredients' }).click()
  await page.getByRole('button', { name: 'Save to My products' }).click()
  await page.getByLabel('Product name').fill('Calmleaf Daily Cream')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('Saved Calmleaf Daily Cream.')).toBeVisible()
}

test('keeps the three pages at the bottom of a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await saveProduct(page)
  await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).click()
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  for (const name of ['Check', 'My products', 'My list']) {
    const box = (await nav.getByRole('link', { name }).boundingBox())!
    expect(box.y).toBeGreaterThan(844 - 90)
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  }
  // A product belongs to My products.
  await expect(nav.getByRole('link', { name: 'My products' })).toHaveAttribute('aria-current', 'true')

  // Nothing at the end of the page, and nothing that takes focus, is hidden behind the bar.
  const bar = (await nav.boundingBox())!.y
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const footer = (await page.getByRole('contentinfo').boundingBox())!
  expect(footer.y + footer.height).toBeLessThanOrEqual(bar + 1)
  await page.evaluate(() => window.scrollTo(0, 0))
  const last = page.getByRole('button', { name: 'Copy the list' })
  await last.focus()
  const box = (await last.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(bar)
})

test('keeps the pages at the top of a wide or short window', async ({ page }) => {
  for (const size of [{ width: 1100, height: 800 }, { width: 600, height: 340 }]) {
    await page.setViewportSize(size)
    await page.goto('/#check')
    const box = (await page.getByRole('navigation').getByRole('link', { name: 'My list' }).boundingBox())!
    expect(box.y).toBeLessThan(120)
  }
})

test('fits a narrow screen with text at twice its size', async ({ page }) => {
  await saveProduct(page)
  const product = new URL((await page.getByRole('link', { name: 'Calmleaf Daily Cream' }).getAttribute('href'))!, page.url()).hash.slice(1)
  await page.setViewportSize({ width: 320, height: 700 })
  for (const link of [...pages, product]) {
    await page.goto('/#' + link)
    await page.addStyleTag({ content: ':root { font-size: 200% !important; }' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), link).toBeLessThanOrEqual(320)
  }
})

test('keeps text fields clear of the bar for a keyboard', async ({ page, browserName }) => {
  // Safari moves to links and buttons only with Alt held.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  for (const [size, text] of [[{ width: 320, height: 568 }, '100%'], [{ width: 390, height: 844 }, '200%']] as const) {
    await page.setViewportSize(size)
    for (const link of ['check', 'my-list']) {
      await page.goto('/#' + link)
      await page.reload()
      await page.addStyleTag({ content: `:root { font-size: ${text} !important; }` })
      // The whole page has to be there first, or it grows under the control that has focus.
      await expect(page.getByLabel(link === 'check' ? 'Or type the ingredient list' : 'Your own term')).toBeVisible()
      for (let step = 0; step < 25; step++) {
        await page.keyboard.press(tab)
        const hidden = await page.evaluate(async () => {
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
          const element = document.activeElement!
          const nav = document.querySelector('nav')!
          if (element === document.body || nav.contains(element) || getComputedStyle(nav).position !== 'fixed') return
          const { top, bottom } = element.getBoundingClientRect()
          const bar = nav.getBoundingClientRect().top
          // One taller than the space only has to start in view.
          return bottom > bar + 1 && top > 13 ? `${element.id || element.textContent}: ${top}-${bottom}, bar at ${bar}` : undefined
        })
        expect(hidden, `${link} at ${text}`).toBeUndefined()
      }
    }
  }
})

test('keeps a control clear of the bar when Tab is pressed as soon as the page appears', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // Runs right after the page is rendered, before any later task, as an early key press can.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      const button = [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Take a photo')
      if (!button) return
      observer.disconnect()
      document.documentElement.style.setProperty('font-size', '200%', 'important')
      const hidden = button.getBoundingClientRect().bottom - document.querySelector('nav')!.getBoundingClientRect().top
      document.documentElement.dataset.hiddenAtFirst = String(hidden)
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      button.focus()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.goto('/#check')
  const button = page.getByRole('button', { name: 'Take a photo' })
  await expect(button).toBeFocused()
  // It has to start behind the bar, or this checks nothing.
  expect(Number(await page.locator('html').getAttribute('data-hidden-at-first'))).toBeGreaterThan(0)
  const bar = (await page.getByRole('navigation').boundingBox())!.y
  await expect.poll(async () => {
    const box = (await button.boundingBox())!
    return box.y + box.height
  }).toBeLessThanOrEqual(bar)
})

test('does not move the page while a mouse button is held on a control behind the bar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  await page.goto('/#backup')
  const field = page.getByLabel('Restore from a file')
  await expect(field).toBeVisible()
  // The keyboard was used before, then the mouse.
  await page.keyboard.press('Tab')
  const bar = (await page.getByRole('navigation').boundingBox())!.y
  await field.evaluate((element, top) => window.scrollBy(0, element.getBoundingClientRect().bottom - top - 20), bar)
  const box = (await field.boundingBox())!
  expect(box.y + box.height).toBeGreaterThan(bar)
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.move(box.x + 60, box.y + 12)
  await page.mouse.down()
  await page.waitForTimeout(100)
  expect(await page.evaluate(() => window.scrollY)).toBe(before)
  const chooser = page.waitForEvent('filechooser')
  await page.mouse.up()
  await chooser
})
