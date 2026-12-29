import { expect, test, type Page } from '@playwright/test';

async function enter(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#challenge');
  await expect(page.locator('#student-code')).toBeVisible({ timeout: 180_000 });
}

async function loadWorked(page: Page): Promise<void> {
  const disclosure = page.locator('#student-worked');
  if ((await disclosure.getAttribute('open')) === null) await disclosure.locator('summary').click();
  await page.locator('#student-load-worked').click();
}

async function runBatch(page: Page, trials = 10): Promise<number> {
  await page.locator('#student-trials').fill(String(trials));
  await page.locator('#student-run').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
  await expect(page.locator('#student-completed')).toHaveText(String(trials));
  return Number(await page.locator('#student-wins').textContent());
}

// The worked solution with its key idea removed: every leaked bit is replaced by 1 before scoring.
const CONTROL_FROM = 'rows.append(tuple(signed(value) for value in chunk[offset:offset + 9]) + (chunk[offset + 9],))';
const CONTROL_TO = 'rows.append(tuple(signed(value) for value in chunk[offset:offset + 9]) + (1,))';

test.describe('Python Challenge', () => {
  test.setTimeout(300_000);

  test('standard identity, order, final placement, lazy runtime and legacy links remain exact', async ({ page }) => {
    const pythonRequests: string[] = [];
    page.on('request', (request) => { if (request.url().includes('/pyodide/')) pythonRequests.push(request.url()); });
    await page.goto('.');
    await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
    await expect(page.locator('.cl-hero + .challenge-callout a')).toHaveText('🎯 Challenge — write your own attack in Python and measure it →');
    await expect(page.locator('main > section').last()).toHaveId('challenge');
    expect(pythonRequests).toEqual([]);
    for (const anchor of ['student-adversary', 'attack-challenge', 'challenge']) {
      await page.goto(`./#${anchor}`);
      await expect(page).toHaveURL(/#challenge$/);
      await expect(page.locator('#student-code')).toBeVisible({ timeout: 180_000 });
    }
    await expect(page.locator('#challenge h2')).toHaveText('Challenge');
    await expect(page.locator('.challenge-kind')).toHaveText('Recover');
    await expect(page.locator('.challenge-level')).toHaveText('Advanced');
    await expect(page.locator('#challenge')).toHaveAttribute('data-language', 'python');
    await expect(page.locator('input[name="student-language"]')).toHaveCount(0);
    await expect(page.locator('#student-code')).toHaveValue(/^def recover\(oracle\) -> bytes:/);
    expect(await page.locator('[data-challenge-part]').evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.challengePart))).toEqual([
      'title', 'goal', 'intro', 'reference', 'editor', 'execution', 'results', 'solution', 'share', 'kit',
    ]);
    await expect(page.locator('#student-python-kit a')).toHaveAttribute('href', 'broken-trust-python-kit.zip');
    expect(pythonRequests).toEqual([]);
  });

  test('worked Python recovers fresh toy subkeys while a fixed vector loses', async ({ page }) => {
    await enter(page);
    await loadWorked(page);
    expect(await runBatch(page)).toBeGreaterThanOrEqual(9);
    await expect(page.locator('#student-trial')).toContainText('Toy subkey recovered');
    await page.locator('#student-code').fill('def recover(oracle) -> bytes:\n    oracle.info(None)\n    oracle.relations(None)\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n');
    expect(await runBatch(page)).toBe(0);
  });

  test('the starter runs and loses, and the worked search loses without the leaked bits', async ({ page }) => {
    await enter(page);
    await expect(page.locator('#student-code')).toHaveValue(/# TODO/);
    expect(await runBatch(page)).toBe(0);
    await expect(page.locator('#student-trial')).toContainText('Candidate subkey rejected');
    await loadWorked(page);
    const worked = await page.locator('#student-code').inputValue();
    const control = worked.replace(CONTROL_FROM, CONTROL_TO);
    expect(control).not.toBe(worked);
    await page.locator('#student-code').fill(control);
    // Without the bits the score does not depend on the secret, so the answer does not either:
    // each game wins with probability at most 1/390,624, and 10 games all lose.
    expect(await runBatch(page)).toBe(0);
  });

  test('the game record shows a short summary of the relations, not 50,000 bytes', async ({ page }) => {
    await enter(page);
    await loadWorked(page);
    await page.locator('#student-step').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'step', { timeout: 180_000 });
    await expect(page.locator('#student-trace .student-query')).toHaveCount(2);
    await expect(page.locator('#student-trace .student-query').nth(1)).toContainText('5 byte strings, 50,000 bytes in all: 5,000 relations of 10 bytes each. First relation 1: a = [');
    expect((await page.locator('#student-trace').innerText()).length).toBeLessThan(1_500);
  });

  test('misuse ends the game with a message that names the broken rule', async ({ page }) => {
    await enter(page);
    const guess = '    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n';
    for (const [source, message] of [
      [`def recover(oracle) -> bytes:\n    oracle.info(1)\n${guess}`, 'Call info(None).'],
      [`def recover(oracle) -> bytes:\n    try:\n        oracle.relations()\n    except Exception:\n        pass\n${guess}`, 'Call relations(None).'],
      [`def recover(oracle) -> bytes:\n    oracle.info(None)\n    oracle.info(None)\n${guess}`, 'This game allows at most 1 calls to its public helper oracles.'],
      ['def recover(oracle) -> bytes:\n    oracle.relations(None)\n    return [1, -1, 0, 0, 0, 0, 0, 0]\n', 'byte 1 is not a whole number from 0 to 255'],
      ['def recover(oracle) -> bytes:\n    oracle.relations(None)\n    return bytes(9)\n', 'must be exactly 8 bytes, but you sent 9'],
      ['def recover(oracle) -> bytes:\n    oracle.relations(None)\n    return bytes([3, 0, 0, 0, 0, 0, 0, 0])\n', 'must be in [-2, 2]: each byte must be 0, 1, 2, 254 (-2) or 255 (-1), but byte 0 is 3.'],
      ['def recover(oracle) -> bytes:\n    oracle.relations(None)\n    return bytes(8)\n', 'The recovered vector must be nonzero'],
    ] as const) {
      await page.locator('#student-code').fill(source);
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
      await expect(page.locator('#student-state')).toContainText(message);
      await expect(page.locator('#student-completed')).toHaveText('0');
    }
    // A list of byte values and a bytearray are accepted, as in the kit.
    await page.locator('#student-code').fill('def recover(oracle) -> bytes:\n    oracle.relations(None)\n    return bytearray([255, 1, 0, 0, 0, 0, 0, 0])\n');
    expect(await runBatch(page)).toBe(0);
  });

  test('the panel fits 380 px without anything sticking out to the side', async ({ page }) => {
    await page.setViewportSize({ width: 380, height: 900 });
    await enter(page);
    await loadWorked(page);
    await page.locator('#student-step').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'step', { timeout: 180_000 });
    const outside = await page.locator('#challenge').evaluate((panel) => {
      const width = document.documentElement.clientWidth;
      const clipped = (element: Element): boolean => {
        for (let parent = element.parentElement; parent && parent !== panel; parent = parent.parentElement) {
          if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(parent).overflowX)) return true;
        }
        return false;
      };
      return [...panel.querySelectorAll('*')]
        .filter((element) => element.getClientRects().length > 0 && element.getBoundingClientRect().right > width + 0.5 && !clipped(element))
        .map((element) => `${element.tagName.toLowerCase()}#${element.id}`);
    });
    expect(outside).toEqual([]);
    const select = page.locator('#student-exercise');
    if (await select.count()) {
      const fits = await select.evaluate((element) => {
        const probe = document.createElement('span');
        const style = getComputedStyle(element);
        probe.style.font = style.font;
        probe.textContent = (element as HTMLSelectElement).selectedOptions[0]?.textContent ?? '';
        document.body.append(probe);
        const text = probe.getBoundingClientRect().width;
        probe.remove();
        return text + 40 <= element.getBoundingClientRect().width;
      });
      expect(fits).toBe(true);
    }
  });

  test('edits retire results, no-op events preserve them, reruns are fresh, and duplicate submissions are ignored', async ({ page }) => {
    await enter(page);
    await page.locator('#student-code').fill('def recover(oracle) -> bytes:\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n');
    await page.locator('#student-trials').fill('10');
    await page.locator('#student-run').click();
    const first = await page.locator('#student-state').getAttribute('data-run-id');
    await page.locator('#student-run').dispatchEvent('click');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
    await expect(page.locator('#student-batches-attempted')).toHaveText('1');
    await page.locator('#student-code').dispatchEvent('input');
    await page.locator('#student-trials').dispatchEvent('input');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete');
    await expect(page.locator('#student-state')).toHaveAttribute('data-run-id', first!);
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
    expect(await page.locator('#student-state').getAttribute('data-run-id')).not.toBe(first);
    await expect(page.locator('#student-batches-attempted')).toHaveText('2');
    await page.locator('#student-code').fill('def recover(oracle) -> bytes:\n    return b"changed"\n');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'retired');
    await expect(page.locator('#student-state')).toContainText('Run again');
  });

  test('fail-closed errors identify schemas, budgets, exceptions, timeout and oversized sharing', async ({ page }) => {
    await enter(page);
    for (const [source, message] of [
      ['def recover(oracle) -> bytes:\n    return "not bytes"\n', 'must be a byte array'],
      ['def recover(oracle) -> bytes:\n    oracle.relations(None)\n    oracle.relations(None)\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n', 'Over budget'],
      ["def recover(oracle) -> bytes:\n    raise ValueError('student boom')\n", 'student boom'],
    ] as const) {
      await page.locator('#student-code').fill(source);
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
      await expect(page.locator('#student-state')).toContainText(message);
      await expect(page.locator('#student-completed')).toHaveText('0');
    }
    await page.locator('#student-code').fill('def recover(oracle) -> bytes:\n    while True:\n        pass\n');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
    await expect(page.locator('#student-state')).toContainText('time limit');
    await page.locator('#student-code').fill('def recover(oracle) -> bytes:\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n');
    await runBatch(page);
    await page.locator('#student-code').fill(`# ${'x'.repeat(9000)}\ndef recover(oracle) -> bytes:\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n`);
    await page.locator('#student-share').click();
    await expect(page.locator('#student-share-status')).toContainText('too long to share as a link');
  });

  test('runtime-load failure names the cause, links the kit, and recovers', async ({ page }) => {
    await page.route('**/pyodide/**', (route) => route.fulfill({ status: 404, body: 'gone' }));
    await enter(page);
    await page.locator('#student-code').fill('def recover(oracle) -> bytes:\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 60_000 });
    await expect(page.locator('#student-state')).toContainText('Python could not be loaded');
    await expect(page.locator('#student-python-fallback a')).toHaveAttribute('href', 'broken-trust-python-kit.zip');
    await page.unroute('**/pyodide/**');
    await runBatch(page);
  });

  test('Share my solution stores code only in the fragment and never auto-runs it', async ({ page, context }) => {
    await enter(page);
    const source = 'def recover(oracle) -> bytes:\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n';
    await page.locator('#student-code').fill(source);
    await page.locator('#student-share').click();
    const link = await page.locator('#student-share-link').inputValue();
    const url = new URL(link);
    expect(url.search).toBe('');
    expect(url.hash.startsWith('#share=')).toBe(true);
    const second = await context.newPage();
    const requests: string[] = [];
    second.on('request', (request) => requests.push(request.url()));
    await second.goto(link);
    await expect(second.locator('#student-code')).toHaveValue(source);
    await expect(second.locator('#student-share-status')).toContainText('It has not been run');
    await expect(second.locator('#student-attempted')).toHaveText('0');
    expect(requests.some((request) => request.includes('share='))).toBe(false);
    expect(requests.some((request) => request.includes('/pyodide/'))).toBe(false);
  });
});

test('a reader who lands below the Challenge still gets its panel', async ({ page }) => {
  // On a phone the reading list alone is taller than the screen, so the end of the page is well past the
  // Challenge. An observer reports only changes, so one that watched the Challenge alone stayed silent here.
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('.');
  await expect(page.locator('.scripture-footer')).toBeAttached();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#student-code')).toHaveCount(0);
  const below = await page.evaluate(() => {
    document.querySelector('.scripture-footer')!.scrollIntoView({ block: 'end', behavior: 'instant' });
    return -document.querySelector('#challenge')!.getBoundingClientRect().bottom;
  });
  expect(below, 'the jump lands farther below the Challenge than its loading margin').toBeGreaterThan(300);
  await expect(page.locator('#student-code')).toHaveCount(1, { timeout: 60_000 });
});
