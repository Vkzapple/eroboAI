import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const base = process.env.TEST_URL
if (!base) throw Error('Run npm run test:ui')
const channel = process.env.BROWSER_CHANNEL
const browser = await chromium
  .launch({ channel: channel || undefined, headless: true })
  .catch((error) => {
    if (channel || process.platform !== 'win32') throw error
    return chromium.launch({ channel: 'msedge', headless: true })
  })
try {
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(6000)
    await page.goto(base)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => document.querySelector('.hero video')?.readyState >= 2)
    await page.screenshot({ path: '.next/catalog-' + width + '.png' })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.locator('.meta button').first().click()
    await page.waitForSelector('.meta [aria-pressed=true]')
    await page.locator('.paper h2 button').first().click()
    const resource = page.getByRole('link', { name: 'View article source' })
    assert.match(await resource.getAttribute('href'), /^https:\/\/doi\.org\//)
    assert.equal(await resource.getAttribute('target'), '_blank')
    assert.ok((await resource.boundingBox())?.height >= 44)
    await page.locator('dialog .actions button').last().click()
    assert.match(await page.inputValue('textarea'), /doi.org/)
    await page.fill('textarea', 'Draf test')
    await page.waitForSelector('dialog p:text("Saving")')
    await page.waitForSelector('dialog p:text("Edits are saved")')
    await page.fill('textarea', 'Draf test final')
    await page.keyboard.press('Escape')
    await page.click('.collection')
    await page.click('.note')
    assert.equal(await page.inputValue('textarea'), 'Draf test final')
    await page.keyboard.press('Escape')
    await page.click('nav a:last-child')
    await page.waitForSelector('.ideas .example')
    await page.screenshot({ path: '.next/ideas-' + width + '.png' })
    await page.click('.switch button:last-child')
    await page.locator('.ideas .actions button').first().click()
    assert.match(await page.inputValue('textarea'), /doi.org/)
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('html').getAttribute('lang'), 'en')
    await page.waitForSelector('html[lang=en] .ideas')
    await page.click('.logo')
    await page.waitForSelector('html[lang=en] .hero')
    assert.equal(await page.locator('nav a').count(), 2)
    const icon = await page.locator('link[rel="icon"]').first().getAttribute('href')
    assert.ok((await page.request.get(new URL(icon, page.url()).href)).ok())
    await page.click('.topics a[href*="Robotics"]')
    await page.locator('.robots a').filter({ hasText: 'Robot soccer' }).click()
    await page.waitForSelector('.paper')
    assert.match(await page.innerText('.paper:first-of-type h2'), /soccer|robocup|football/i)
    await page.locator('.robots a').filter({ hasText: 'Rover' }).click()
    await page.waitForURL(/q=Rover/)
    assert.match(await page.innerText('.paper:first-of-type h2'), /rover/i)
    await page.click('.topics a[href*="Robotics"]')
    await page.waitForSelector('.robots')
    await page.locator('.robots a').filter({ hasText: 'Sumobot' }).click()
    await page.waitForURL(/q=Sumobot/)
    await page.screenshot({ path: '.next/robots-' + width + '.png' })
    assert.match(await page.innerText('.paper:first-of-type h2'), /sumo/i)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.locator('.robots a').filter({ hasText: 'Humanoid' }).click()
    await page.waitForURL(/q=Humanoid/)
    assert.match(await page.innerText('.paper:first-of-type h2'), /humanoid|biped/i)
    await page.click('[aria-label="Bahasa Indonesia"]')
    await page.waitForSelector('html[lang=id]')
    await page.click('.logo')
    await page.click('.fields button')
    await page.click('.fields a[href*="Machine"]')
    await page.waitForSelector('.paper')
    if (width < 780) await page.click('.mobile')
    await page.locator('.feed:visible').filter({ hasText: 'OpenAlex' }).first().click()
    await page.waitForURL(/source=OpenAlex/)
    await page.selectOption('select', 'old')
    await page.waitForURL(/sort=old/)
    assert.deepEqual(errors, [])
    console.log('PASS', width)
    await page.close()
  }
  for (const mode of ['corrupt', 'quota']) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript((mode) => {
      if (mode === 'corrupt') {
        localStorage.setItem('erobo:notes:1', 'invalid')
        localStorage.setItem('erobo:library:1', '[null,{"title":4}]')
      } else
        Storage.prototype.setItem = () => {
          throw new DOMException('Full', 'QuotaExceededError')
        }
    }, mode)
    await page.goto(base)
    await page.locator('.meta button').first().click()
    await page.waitForSelector('[role=alert]')
    assert.equal(await page.locator('.meta button').first().getAttribute('aria-pressed'), 'false')
    await page.click('.collection')
    await page.waitForSelector('.empty')
    assert.deepEqual(errors, [])
    await page.close()
    console.log('PASS', mode)
  }
} finally {
  await browser.close()
}
