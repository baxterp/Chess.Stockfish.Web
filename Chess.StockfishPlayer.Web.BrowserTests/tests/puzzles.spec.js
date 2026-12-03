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

test('rejects an incorrect drag and allows the correct mate', async ({ page }) => {
	await page.locator('#myBoard .square-g6').dragTo(page.locator('#myBoard .square-g5'));
	await expect(page.locator('#puzzleStatus')).toContainText('Not quite');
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

	await page.getByRole('button', { name: 'Reset puzzle' }).click();
	await expect(page.locator('#puzzleStatus')).toHaveText('Find the best move for White.');
	await expect(page.locator('#myBoard .square-g6 img')).toHaveCount(1);
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(0);
	await expect(page.locator('#puzzlesSolved')).toHaveText('1');
});

test('reveals the solution and prevents an additional puzzle move', async ({ page }) => {
	await page.getByRole('button', { name: 'Show solution' }).click();
	await expect(page.locator('#puzzleStatus')).toContainText('Solution: Qg7#');
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(1);

	await page.locator('#myBoard .square-g7').click();
	await page.locator('#myBoard .square-f7').click();
	await expect(page.locator('#myBoard .square-g7 img')).toHaveCount(1);
});
