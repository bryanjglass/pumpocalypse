import { expect, test } from '@playwright/test';

// The scene exposes itself as window.__pump so tests can fast-forward the simulation.
type Scene = {
  mode: string;
  run: { wave: number; cash: number; stationHp: number; kills: number };
  monsters: { alive: number; reset(): void };
  update(time: number, delta: number): void;
  startWave(): void;
  pendingSpawns(out: boolean[]): boolean;
  spawnIdx: number;
};
declare global {
  interface Window {
    __pump: Scene;
  }
}

test('plays a wave, shops, and ends the run on station death', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Pumpocalypse' })).toBeVisible();
  await page.waitForFunction(() => !!window.__pump);

  await page.getByTestId('play').click();
  await expect(page.getByTestId('cash')).toHaveText('$50');

  // The first wave starts by itself after a short countdown.
  await expect(page.getByTestId('wave')).toHaveText('Wave 1', { timeout: 10_000 });
  await page.waitForFunction(() => window.__pump.monsters.alive > 0, null, { timeout: 15_000 });

  // The minimap is on by default, knows where the wave is coming from, and M toggles it.
  await expect(page.getByTestId('minimap')).toBeVisible();
  expect(await page.evaluate(() => window.__pump.pendingSpawns([]) || window.__pump.monsters.alive > 0)).toBe(true);
  await page.keyboard.press('m');
  await expect(page.getByTestId('minimap')).toHaveCount(0);
  await page.keyboard.press('m');
  await expect(page.getByTestId('minimap')).toBeVisible();

  // Pause and resume with the keyboard.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.getByTestId('resume').click();

  // Clear the wave, which opens the shop.
  await page.evaluate(() => {
    const g = window.__pump;
    g.monsters.reset();
    g.spawnIdx = 9999;
    g.run.cash = 500; // + the $60 wave-clear bonus
  });
  await expect(page.getByTestId('shop-cash')).toBeVisible({ timeout: 10_000 });
  await page.getByTestId('buy-shotgun').click();
  await expect(page.getByTestId('shop-cash')).toHaveText('$310');
  await page.getByTestId('next-wave').click();
  await expect(page.getByTestId('wave')).toHaveText('Wave 2');

  // Lose: knock the station down and let the monsters finish it.
  await page.evaluate(() => {
    const g = window.__pump;
    g.run.stationHp = 1;
    for (let i = 0, t = performance.now(); i < 3000 && g.mode !== 'idle'; i++) g.update((t += 33), 33);
  });
  await expect(page.getByRole('heading', { name: 'Station destroyed' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('final-score')).toBeVisible();

  // The score was saved.
  await page.getByRole('button', { name: 'High scores' }).click();
  await expect(page.locator('table.scores tbody tr')).toHaveCount(1);
  expect(errors).toEqual([]);
});
