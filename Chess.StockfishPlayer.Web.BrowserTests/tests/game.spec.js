const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
	await page.route('**/MakeMoveWithFEN', async route => {
		const request = route.request().postDataJSON();
		expect(request.elo).toBeGreaterThanOrEqual(1320);
		expect(request.elo).toBeLessThanOrEqual(3190);
		await route.fulfill({ contentType: 'application/json', body: JSON.stringify('e7-e5') });
	});
	await page.route('**/ShowBestMove', async route => {
		const request = route.request().postDataJSON();
		expect(request.elo).toBeGreaterThanOrEqual(1320);
		expect(request.elo).toBeLessThanOrEqual(3190);
		await route.fulfill({ contentType: 'application/json', body: JSON.stringify('e2-e4') });
	});
	await page.goto('/');
	if (!test.info().title.includes('selected Elo')) {
		await page.getByRole('button', { name: /Start game/ }).click();
		await expect(page.getByText('Game started. You are White.')).toBeVisible();
	}
});

test('supports click-to-move, history, undo and restart', async ({ page }) => {
	await page.locator('#myBoard .square-e2').click();
	await page.locator('#myBoard .square-e4').click();
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#myBoard .square-e5')).toBeVisible();
	await page.getByRole('button', { name: 'Undo turn' }).click();
	await expect(page.locator('#moveHistory')).toBeEmpty();
	await page.getByRole('button', { name: 'Restart' }).click();
	await expect(page.locator('#myBoard .square-e2')).toBeVisible();
});

test('shows best-move highlight and exports PGN', async ({ page }) => {
	await page.getByRole('button', { name: 'Show best move' }).first().click();
	await expect(page.locator('#myBoard .square-e2')).toHaveClass(/best-move-source/);
	await page.locator('#myBoard .square-d2').click();
	await page.locator('#myBoard .square-d4').click();
	await page.waitForResponse('**/MakeMoveWithFEN');
	const downloadPromise = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export PGN' }).click();
	expect((await downloadPromise).suggestedFilename()).toBe('stockfish-game.pgn');
});

test('allows underpromotion', async ({ page }) => {
	await page.evaluate(() => {
		game.load('7k/P7/8/8/8/8/8/7K w - - 0 1');
		board.position(game.fen());
	});
	await page.locator('#myBoard .square-a7').click();
	await page.locator('#myBoard .square-a8').click();
	await page.getByRole('button', { name: 'Promote to knight' }).click();
	await expect.poll(() => page.evaluate(() => game.get('a8')?.type)).toBe('n');
});

test('uses selected Elo per request', async ({ page }) => {
	await page.locator('#dropdownMenuButton').click();
	await page.getByRole('link', { name: /Medium - 2200 Elo/ }).click();
	await page.getByRole('button', { name: /Start game/ }).click();
	await expect(page.getByText('Game started. You are White.')).toBeVisible();
	let receivedElo;
	page.once('request', request => {
		if (request.url().endsWith('/ShowBestMove')) receivedElo = request.postDataJSON().elo;
	});
	await page.getByRole('button', { name: 'Show best move' }).first().click();
	await expect.poll(() => receivedElo).toBe(2200);
});
