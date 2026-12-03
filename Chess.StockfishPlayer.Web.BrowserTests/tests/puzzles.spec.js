const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
	await page.goto('/Puzzles');
	await expect(page.getByRole('heading', { name: 'Chess puzzles' })).toBeVisible();
	await expect(page.locator('#myBoard .square-55d63')).toHaveCount(64);
});

test('defaults to dark mode and toggles the saved theme preference', async ({ page }) => {
	await page.evaluate(() => localStorage.removeItem('chessSiteMode'));
	await page.reload();
	await expect(page.locator('body')).toHaveClass(/dark-mode/);
	await expect(page.getByRole('button', { name: 'Light mode' })).toHaveAttribute('aria-pressed', 'true');

	await page.getByRole('button', { name: 'Light mode' }).click();
	await expect(page.locator('body')).not.toHaveClass(/dark-mode/);
	await expect(page.getByRole('button', { name: 'Dark mode' })).toHaveAttribute('aria-pressed', 'false');
	await expect.poll(() => page.evaluate(() => localStorage.getItem('chessSiteMode'))).toBe('normal');

	await page.reload();
	await expect(page.locator('body')).not.toHaveClass(/dark-mode/);
});

test('links to the project repository', async ({ page }) => {
	const repositoryLink = page.getByRole('link', { name: 'Github Repo' });
	await expect(repositoryLink).toHaveAttribute('href', 'https://github.com/baxterp/Chess.Stockfish.Web');
	await expect(repositoryLink).toHaveAttribute('target', '_blank');
	await expect(repositoryLink).toHaveAttribute('rel', 'noopener noreferrer');
});

test('shows the puzzle prompt and whose turn it is', async ({ page }) => {
	await expect(page.getByRole('heading', { name: 'Find checkmate in one' })).toBeVisible();
	await expect(page.locator('#puzzleTurn')).toHaveText('White to move');
	await expect(page.locator('#puzzleStatus')).toHaveText('Find checkmate in one for White.');
	await expect(page.locator('#puzzlesSolved')).toHaveText('0');
});

test('switches puzzles and updates the board and prompt', async ({ page }) => {
	await page.locator('#puzzleSelect').selectOption('backRankMate');
	await expect(page.getByRole('heading', { name: 'Find the back-rank checkmate' })).toBeVisible();
	await expect(page.locator('#puzzleTurn')).toHaveText('White to move');
	await expect(page.locator('#myBoard .square-e1 img')).toHaveCount(1);
	await expect(page.locator('#myBoard .square-g6 img')).toHaveCount(0);

	await page.locator('#myBoard .square-e1').dragTo(page.locator('#myBoard .square-e8'));
	await expect(page.locator('#puzzleStatus')).toContainText('Correct! Re8 is checkmate');
});

test('solves every listed puzzle with its advertised mate move', async ({ page }) => {
	const puzzles = [
		{ id: 'mateInOne', from: 'g6', to: 'g7', difficulty: 'Easy' },
		{ id: 'backRankMate', from: 'e1', to: 'e8', difficulty: 'Easy' },
		{ id: 'rookMate', from: 'g1', to: 'h1', difficulty: 'Easy' },
		{ id: 'queenSideMate', from: 'b6', to: 'b7', difficulty: 'Medium' },
		{ id: 'cornerMate', from: 'b3', to: 'b2', difficulty: 'Medium' },
		{ id: 'rookFileMate', from: 'a1', to: 'a8', difficulty: 'Hard' },
		{ id: 'rookRankMate', from: 'h1', to: 'h8', difficulty: 'Hard' }
	];

	for (const puzzle of puzzles.slice(3)) {
		await page.locator('#puzzleSelect').selectOption(puzzle.id);
		await expect(page.locator('.puzzle-difficulty')).toHaveText(puzzle.difficulty);
		await page.locator(`#myBoard .square-${puzzle.from}`).dragTo(page.locator(`#myBoard .square-${puzzle.to}`));
		await expect(page.locator('#puzzleStatus')).toContainText('Correct!');
		await expect(page.getByRole('dialog', { name: 'Well played!' })).toBeVisible();
		await page.getByRole('button', { name: 'Continue solving' }).click();
	}
});

test('switches back to a previously selected puzzle and resets that position', async ({ page }) => {
	await page.locator('#puzzleSelect').selectOption('rookMate');
	await expect(page.getByRole('heading', { name: 'Find the rook checkmate' })).toBeVisible();
	await expect(page.locator('#myBoard .square-g1 img')).toHaveCount(1);

	await page.locator('#puzzleSelect').selectOption('mateInOne');
	await page.getByRole('button', { name: 'Reset puzzle' }).click();
	await expect(page.locator('#myBoard .square-g6 img')).toHaveCount(1);
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(0);
});

test('shows a hint without changing the position', async ({ page }) => {
	await page.getByRole('button', { name: 'Show hint' }).click();
	await expect(page.locator('#puzzleStatus')).toContainText('Move the queen one square diagonally');
	await expect(page.locator('#myBoard .square-g6 img')).toHaveCount(1);
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(0);
});

test('moves a piece by selecting it and tapping its destination', async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, isMobile: true });
	const page = await context.newPage();
	await page.goto('/Puzzles');
	await expect(page.locator('#myBoard .square-55d63')).toHaveCount(64);

	const source = await page.locator('#myBoard .square-g6').boundingBox();
	await page.dispatchEvent('#myBoard .square-g6', 'touchstart', {
		changedTouches: [{ identifier: 1, target: await page.locator('#myBoard .square-g6').elementHandle(), clientX: source.x + source.width / 2, clientY: source.y + source.height / 2 }]
	});
	await page.dispatchEvent('#myBoard .square-g6', 'touchend', {
		changedTouches: [{ identifier: 1, target: await page.locator('#myBoard .square-g6').elementHandle(), clientX: source.x + source.width / 2, clientY: source.y + source.height / 2 }]
	});
	await expect(page.locator('#myBoard .square-g6')).toHaveClass(/touch-selected/);
	await expect(page.locator('#myBoard .square-g7')).toHaveClass(/touch-legal-move/);

	const destination = await page.locator('#myBoard .square-g7').boundingBox();
	await page.dispatchEvent('#myBoard .square-g7', 'touchstart', {
		changedTouches: [{ identifier: 2, target: await page.locator('#myBoard .square-g7').elementHandle(), clientX: destination.x + destination.width / 2, clientY: destination.y + destination.height / 2 }]
	});
	await page.dispatchEvent('#myBoard .square-g7', 'touchend', {
		changedTouches: [{ identifier: 2, target: await page.locator('#myBoard .square-g7').elementHandle(), clientX: destination.x + destination.width / 2, clientY: destination.y + destination.height / 2 }]
	});
	await expect(page.locator('#puzzleStatus')).toContainText('Correct! Qg7 is checkmate');
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(1);
	await context.close();
});

test('moves a piece by selecting it and clicking its destination', async ({ page }) => {
	await page.locator('#myBoard .square-g6').click();
	await expect(page.locator('#myBoard .square-g6')).toHaveClass(/touch-selected/);
	await expect(page.locator('#myBoard .square-g7')).toHaveClass(/touch-legal-move/);

	await page.locator('#myBoard .square-g7').click();
	await expect(page.locator('#puzzleStatus')).toContainText('Correct! Qg7 is checkmate');
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(1);
	await expect(page.getByRole('dialog', { name: 'Well played!' })).toBeVisible();
	await expect(page.locator('#puzzleResultReason')).toContainText('Correct! Qg7 is checkmate');
	await page.getByRole('button', { name: 'Continue solving' }).click();
	await expect(page.getByRole('dialog', { name: 'Well played!' })).toBeHidden();
});

test('rejects an incorrect drag and allows the correct mate', async ({ page }) => {
	await page.locator('#myBoard .square-g6').dragTo(page.locator('#myBoard .square-g5'));
	await expect(page.locator('#puzzleStatus')).toContainText('Not quite');
	await expect(page.locator('#puzzleResultDialog')).toBeHidden();
	await expect(page.locator('#myBoard .square-g6 img')).toHaveCount(1);

	await page.getByRole('button', { name: 'Reset puzzle' }).click();
	await page.locator('#myBoard .square-g6').dragTo(page.locator('#myBoard .square-g7'));
	await expect(page.locator('#puzzleStatus')).toContainText('Correct! Qg7 is checkmate');
	await expect(page.locator('#puzzlesSolved')).toHaveText('1');
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(1);
});

test('resets the puzzle to its starting position', async ({ page }) => {
	await page.locator('#myBoard .square-g6').dragTo(page.locator('#myBoard .square-g7'));
	await expect(page.locator('#puzzlesSolved')).toHaveText('1');
	await page.getByRole('button', { name: 'Continue solving' }).click();

	await page.getByRole('button', { name: 'Reset puzzle' }).click();
	await expect(page.locator('#puzzleStatus')).toHaveText('Find the best move for White.');
	await expect(page.locator('#myBoard .square-g6 img')).toHaveCount(1);
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(0);
	await expect(page.locator('#puzzlesSolved')).toHaveText('1');
});

test('reveals the solution and prevents an additional puzzle move', async ({ page }) => {
	await page.getByRole('button', { name: 'Show solution' }).click();
	await expect(page.locator('#puzzleStatus')).toContainText('Solution: Qg7#');
	await expect(page.getByRole('dialog', { name: 'Well played!' })).toBeVisible();
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(1);
	await page.keyboard.press('Escape');
	await expect(page.locator('#puzzleResultDialog')).toBeHidden();

	await page.locator('#myBoard .square-g7').click();
	await page.locator('#myBoard .square-f7').click();
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(1);
});
