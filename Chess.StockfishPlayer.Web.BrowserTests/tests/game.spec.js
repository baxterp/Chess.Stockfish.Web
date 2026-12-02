const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
	await page.route('**/MakeMoveWithFEN', async route => {
		const request = route.request().postDataJSON();
		expect(['stockfish', 'leela']).toContain(request.engine);
		if (request.engine === 'stockfish') {
			expect(request.elo).toBeGreaterThanOrEqual(1320);
			expect(request.elo).toBeLessThanOrEqual(3190);
		}
		const fenFields = request.fenString.split(' ');
		const moveCount = fenFields[5];
		const evaluationValue = moveCount === '1' ? -35 : 35;
		const isInitialPosition = fenFields[0] === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
		const bestMove = fenFields[0] === '7k/P7/8/8/8/8/8/7K' || fenFields[0] === 'Q6k/8/8/8/8/8/8/7K'
			? 'h8-g7'
			: fenFields[1] === 'b'
			? fenFields[5] === '1' ? 'e7-e5' : fenFields[5] === '2' ? 'b8-c6' : 'e5-d4'
			: isInitialPosition ? 'e2-e4' : 'c2-c4';
		await new Promise(resolve => setTimeout(resolve, 150));
		await route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify({ bestMove, evaluationType: 'cp', evaluationValue })
		});
	});
	await page.route('**/ShowBestMove', async route => {
		const request = route.request().postDataJSON();
		expect(['stockfish', 'leela']).toContain(request.engine);
		if (request.engine === 'stockfish') {
			expect(request.elo).toBeGreaterThanOrEqual(1320);
			expect(request.elo).toBeLessThanOrEqual(3190);
		}
		await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ bestMove: 'e2-e4', evaluationType: 'cp', evaluationValue: 42 }) });
	});
	await page.route('**/EvaluatePosition', async route => {
		await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ bestMove: 'e2-e4', evaluationType: 'cp', evaluationValue: 18 }) });
	});
	await page.route('**/GenerateCommentary', async route => {
		const request = route.request().postDataJSON();
		await new Promise(resolve => setTimeout(resolve, 300));
		await route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify({ commentary: 'Generated quip about ' + request.move + '. The player has provided excellent material.' })
		});
	});
	await page.goto('/');
	await expect(page.locator('#busyOverlay')).toBeHidden();
	if (!test.info().title.includes('selected Elo') && !test.info().title.includes('full-strength') && !test.info().title.includes('plays as Black') && !test.info().title.includes('before the game is started') && !test.info().title.includes('Leela')) {
		await page.getByRole('button', { name: /Start game/ }).click();
		await expect(page.getByText(/Game started\. You are White\.|Game started\. (Stockfish|Leela Chess Zero) is playing White\./)).toBeVisible();
	}
});

test('selects Leela Chess Zero for move and best-move requests', async ({ page }) => {
	await page.locator('#engineSelect').selectOption('leela');
	await page.locator('#playerColorSelect').selectOption('b');
	await expect(page.locator('#dropdownMenuButton')).toBeEnabled();
	await expect(page.locator('#difficultyNote')).toContainText('not an Elo rating');
	await page.locator('#dropdownMenuButton').click();
	await page.getByRole('link', { name: 'Hardest - 4 seconds per move' }).click();
	const startRequest = page.waitForRequest(request => request.url().endsWith('/StartGame'));
	const engineMoveRequest = page.waitForRequest(request => request.url().endsWith('/MakeMoveWithFEN'));
	const evaluationRequest = page.waitForRequest(request => request.url().endsWith('/EvaluatePosition'));
	await page.getByRole('button', { name: /Start game/ }).click();
	await expect(page.getByText('Game started. Leela Chess Zero is playing White.')).toBeVisible();
	const receivedStart = (await startRequest).postDataJSON();
	expect(receivedStart.engine).toBe('leela');
	expect(receivedStart.leelaMoveTimeMs).toBe(4000);
	const moveRequest = (await engineMoveRequest).postDataJSON();
	const evalRequest = (await evaluationRequest).postDataJSON();
	expect(moveRequest.engine).toBe('leela');
	expect(moveRequest.leelaMoveTimeMs).toBe(4000);
	expect(evalRequest.engine).toBe('leela');
	expect(evalRequest.leelaMoveTimeMs).toBe(4000);
	await expect(page.locator('#moveHistory')).toContainText('e4');
	const bestMoveRequest = page.waitForRequest(request => request.url().endsWith('/ShowBestMove'));
	await page.getByRole('button', { name: 'Show best move' }).first().click();
	const bestRequest = (await bestMoveRequest).postDataJSON();
	expect(bestRequest.engine).toBe('leela');
	expect(bestRequest.leelaMoveTimeMs).toBe(4000);
});

test('shows Stockfish Elo choices again after switching back from Leela', async ({ page }) => {
	await page.locator('#engineSelect').selectOption('leela');
	await expect(page.locator('#difficultyNote')).toContainText('not an Elo rating');
	await expect(page.locator('#dropdownMenu')).toContainText('Hardest - 4 seconds per move');
	await page.locator('#engineSelect').selectOption('stockfish');
	await expect(page.locator('#difficultyNote')).toContainText('1320–3190');
	await expect(page.locator('#dropdownMenu')).toContainText('Medium - 2200 Elo');
	await expect(page.locator('#dropdownMenu')).not.toContainText('seconds per move');
});

test('shows a transparent board overlay before the game is started', async ({ page }) => {
	await expect(page.locator('#notStartedOverlay')).toHaveText('Game not started');
	await expect(page.locator('#notStartedOverlay')).toBeVisible();
	await page.getByRole('button', { name: /Start game/ }).click();
	await expect(page.getByText(/Game started\. You are White\.|Game started\. Stockfish is playing White\./)).toBeVisible();
	await expect(page.locator('#notStartedOverlay')).toBeHidden();
});

test('plays as Black and lets Stockfish make the opening move', async ({ page }) => {
	await page.locator('#playerColorSelect').selectOption('b');
	await page.getByRole('button', { name: /Start game/ }).click();
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#playerColorLabel')).toHaveText('Black');
	await expect.poll(async () => {
		const a8 = await page.locator('#myBoard .square-a8').boundingBox();
		const h8 = await page.locator('#myBoard .square-h8').boundingBox();
		return a8.x > h8.x;
	}).toBe(true);

	await page.locator('#myBoard .square-d7').click();
	await page.locator('#myBoard .square-d5').click();
	await expect(page.locator('#moveHistory')).toContainText('d5');
	await expect(page.locator('#moveHistory')).toContainText('c4');

	await page.getByRole('button', { name: 'Undo turn' }).click();
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#moveHistory')).not.toContainText('d5');
	await page.locator('#btnRestart').click();
	await expect(page.locator('#moveHistory')).toContainText('e4');
});

test('shows a checkmate result with the reason and winner', async ({ page }) => {
	await page.evaluate(() => {
		game.load('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3');
		board.position(game.fen());
		UpdateGameStatus();
	});

	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.locator('#gameResultTitle')).toHaveText('Defeat');
	await expect(page.locator('#gameResultReason')).toHaveText('Black wins by checkmate.');
	await expect(page.locator('#btnStart')).toBeEnabled();
	await expect(page.locator('#btnStart')).toContainText('Restart game');
	await page.getByRole('button', { name: 'Back to the board' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();

	const reloadPromise = page.waitForEvent('load');
	await page.locator('#btnStart').click();
	await reloadPromise;
	await expect(page.locator('#btnStart')).toContainText('Start game');
});

test('explains a stalemate draw', async ({ page }) => {
	await page.evaluate(() => {
		game.load('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
		board.position(game.fen());
		UpdateGameStatus();
	});

	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.locator('#gameResultTitle')).toHaveText('Draw');
	await expect(page.locator('#gameResultReason')).toContainText('stalemate');
});

test('resigning ends the game and keeps post-game analysis available', async ({ page }) => {
	await page.locator('#myBoard .square-e2').click();
	await page.locator('#myBoard .square-e4').click();
	await expect(page.locator('#moveHistory')).toContainText('e5');
	const historyBeforeResign = await page.locator('#moveHistory').innerText();
	await page.getByRole('button', { name: 'Resign' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.locator('#gameResultTitle')).toHaveText('Defeat');
	await expect(page.locator('#gameResultReason')).toHaveText('Black wins by resignation.');
	await expect(page.getByRole('button', { name: 'Analyze game' })).toBeEnabled();
	await expect(page.getByRole('button', { name: 'Resign' })).toBeDisabled();
	await expect(page.locator('#moveHistory')).toHaveText(historyBeforeResign);
	const fenAfterResign = await page.evaluate(() => game.fen());
	expect(await page.evaluate(() => TryMakePlayerMove('d2', 'd4'))).toBe(false);
	expect(await page.evaluate(() => game.fen())).toBe(fenAfterResign);
	await page.getByRole('button', { name: 'Analyze game' }).click();
	await expect(page.locator('#postGameAnalysisSummary')).toContainText('2 moves reviewed');
	await page.getByRole('button', { name: 'Back to the board' }).click();
	await page.locator('#btnRestart').click();
	await expect(page.locator('#moveHistory')).toBeEmpty();
	await expect(page.getByRole('button', { name: 'Resign' })).toBeEnabled();
});

test('offers post-game analysis and reviews each move with the selected engine', async ({ page }) => {
	const evaluationRequests = [];
	const reviewFens = [];
	page.on('request', request => {
		if (request.url().endsWith('/EvaluatePosition') && request.postDataJSON().engine === 'stockfish') {
			evaluationRequests.push(request.postDataJSON());
			reviewFens.push(request.postDataJSON().fenString);
		}
	});
	await page.evaluate(() => {
		game.reset();
		game.move({ from: 'f2', to: 'f3' });
		game.move({ from: 'e7', to: 'e5' });
		game.move({ from: 'g2', to: 'g4' });
		game.move({ from: 'd8', to: 'h4' });
		board.position(game.fen());
		UpdateGameStatus();
	});
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Game analysis' })).toBeVisible();
	await page.getByRole('button', { name: 'Analyze game' }).click();
	await expect(page.locator('#postGameAnalysisSummary')).toContainText('4 moves reviewed');
	await expect(page.locator('#postGameAnalysisMoves li')).toHaveCount(4);
	expect(evaluationRequests).toHaveLength(4);
	expect(evaluationRequests.every(request => request.engine === 'stockfish')).toBe(true);
	expect(reviewFens.every(fen => typeof fen === 'string' && fen.split(' ').length === 6)).toBe(true);
	expect(reviewFens[0]).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
	expect(reviewFens[3]).toContain(' b ');
});

test('uses Leela Chess Zero for post-game analysis when selected', async ({ page }) => {
	await page.locator('#engineSelect').selectOption('leela');
	await page.evaluate(() => {
		game.reset();
		game.move({ from: 'f2', to: 'f3' });
		game.move({ from: 'e7', to: 'e5' });
		game.move({ from: 'g2', to: 'g4' });
		game.move({ from: 'd8', to: 'h4' });
		board.position(game.fen());
		UpdateGameStatus();
	});
	await expect(page.getByRole('dialog')).toBeVisible();
	const reviewRequest = page.waitForRequest(request => request.url().endsWith('/EvaluatePosition'));
	await page.getByRole('button', { name: 'Analyze game' }).click();
	const request = (await reviewRequest).postDataJSON();
	expect(request.engine).toBe('leela');
	expect(request.fenString).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
	await expect(page.locator('#postGameAnalysisSummary')).toContainText('4 moves reviewed');
});

test('supports click-to-move, history, undo and restart', async ({ page }) => {
	await expect(page.locator('#evaluationLabel')).toHaveText(/^[+-]?\d+\.\d{2}$/);
	await expect(page.locator('#evaluationBar')).toHaveAttribute('role', 'meter');
	const engineMoveResponse = page.waitForResponse('**/MakeMoveWithFEN');
	await page.locator('#myBoard .square-e2').click();
	await page.locator('#myBoard .square-e4').click();
	await expect(page.locator('#busyOverlay')).toBeVisible();
	await expect(page.locator('#busyOverlayMessage')).toHaveText('Stockfish thinking...');
	await engineMoveResponse;
	await expect(page.locator('#busyOverlay')).toBeHidden();
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#myBoard .square-e5')).toBeVisible();
	await expect(page.locator('#moveHistory')).toContainText('e5');
	await expect(page.locator('#myBoard .square-e7')).toHaveClass(/stockfish-move-source/);
	await expect(page.locator('#myBoard .square-e5')).toHaveClass(/stockfish-move-destination/);
	await page.getByRole('button', { name: 'Undo turn' }).click();
	await expect(page.locator('#moveHistory')).toBeEmpty();
	await page.getByRole('button', { name: 'Restart' }).click();
	await expect(page.locator('#myBoard .square-e2')).toBeVisible();
});

test('keeps the busy overlay positioned over the board on desktop and mobile', async ({ page }) => {
	await page.route('**/MakeMoveWithFEN', async route => {
		await new Promise(resolve => setTimeout(resolve, 600));
		await route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify({ bestMove: 'e7-e5', evaluationType: 'cp', evaluationValue: -35 })
		});
	});

	const assertOverlayCoversBoardFrame = async () => {
		await expect(page.locator('#busyOverlay')).toBeVisible();
		const overlay = await page.locator('#busyOverlay').boundingBox();
		const frame = await page.locator('.board-frame').boundingBox();
		expect(Math.abs(overlay.x - frame.x)).toBeLessThanOrEqual(2);
		expect(Math.abs(overlay.y - frame.y)).toBeLessThanOrEqual(2);
		expect(Math.abs(overlay.width - frame.width)).toBeLessThanOrEqual(2);
		expect(Math.abs(overlay.height - frame.height)).toBeLessThanOrEqual(2);
	};

	await page.locator('#myBoard .square-e2').click();
	await page.locator('#myBoard .square-e4').click();
	await expect(page.locator('#busyOverlay')).toBeVisible();
	await assertOverlayCoversBoardFrame();

	await page.setViewportSize({ width: 390, height: 844 });
	await assertOverlayCoversBoardFrame();
	await expect(page.locator('#busyOverlay')).toBeVisible();
});

test('defaults to original chess pieces and can switch themes without resetting the game', async ({ page }) => {
	const themeSelect = page.locator('#pieceThemeSelect');
	await expect(themeSelect).toHaveValue('original');
	await expect(page.locator('#myBoard .piece-417db').first()).toHaveAttribute('src', /\/lib\/chessboard\/img\/chesspieces\/wikipedia\/bR\.png$/);

	await page.locator('#myBoard .square-e2').click();
	await page.locator('#myBoard .square-e4').click();
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#moveHistory')).toContainText('e5');

	await themeSelect.selectOption('neon-noir');
	await expect(page.locator('body')).toHaveClass(/neon-noir-theme/);
	await expect(page.locator('#myBoard .piece-417db').first()).toHaveAttribute('src', /\/lib\/ChessGTA\/pieces\//);
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#moveHistory')).toContainText('e5');
	await expect(page.locator('#myBoard .square-e4 img')).toHaveAttribute('src', /\/wP\.svg$/);
	await expect(page.locator('#myBoard .square-e5 img')).toHaveAttribute('src', /\/bP\.svg$/);

	await themeSelect.selectOption('original');
	await expect(page.locator('body')).not.toHaveClass(/neon-noir-theme/);
	await expect(page.locator('#myBoard .square-e4 img')).toHaveAttribute('src', /\/wP\.png$/);

	await themeSelect.selectOption('galactic');
	await expect(page.locator('body')).toHaveClass(/galactic-theme/);
	await expect(page.locator('#myBoard .piece-417db').first()).toHaveAttribute('src', /\/lib\/ChessStarWars\/pieces\//);
	await expect(page.locator('#myBoard .square-e4 img')).toHaveAttribute('src', /\/wP\.svg$/);
	await expect(page.locator('#myBoard .square-e5 img')).toHaveAttribute('src', /\/bP\.svg$/);
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#moveHistory')).toContainText('e5');

	await themeSelect.selectOption('roman');
	await expect(page.locator('body')).toHaveClass(/roman-theme/);
	await expect(page.locator('#myBoard .piece-417db').first()).toHaveAttribute('src', /\/lib\/ChessRome\/pieces\//);
	await expect(page.locator('#myBoard .square-e4 img')).toHaveAttribute('src', /\/wP\.svg$/);
	await expect(page.locator('#myBoard .square-e5 img')).toHaveAttribute('src', /\/bP\.svg$/);
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#moveHistory')).toContainText('e5');

	await themeSelect.selectOption('wood');
	await expect(page.locator('body')).toHaveClass(/wood-theme/);
	await expect(page.locator('#myBoard .piece-417db').first()).toHaveAttribute('src', /\/lib\/ChessWood\/pieces\//);
	await expect(page.locator('#myBoard .square-e4 img')).toHaveAttribute('src', /\/wp\.png$/);
	await expect(page.locator('#myBoard .square-e5 img')).toHaveAttribute('src', /\/bp\.png$/);

	await themeSelect.selectOption('sky');
	await expect(page.locator('body')).toHaveClass(/sky-theme/);
	await expect(page.locator('#myBoard .piece-417db').first()).toHaveAttribute('src', /\/lib\/ChessSky\/pieces\//);
	await expect(page.locator('#myBoard .square-e4 img')).toHaveAttribute('src', /\/wp\.png$/);
	await expect(page.locator('#myBoard .square-e5 img')).toHaveAttribute('src', /\/bp\.png$/);
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#moveHistory')).toContainText('e5');
});

test('defaults to dark mode and remembers the selected mode', async ({ page }) => {
	await expect(page.locator('body')).toHaveClass(/dark-mode/);
	await expect(page.locator('#pieceThemeSelect')).toHaveCSS('background-image', 'none');
	const modeToggle = page.getByRole('button', { name: 'Light mode' });
	await expect(modeToggle).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.game-card').first()).toHaveCSS('background-color', 'rgba(34, 37, 43, 0.92)');

	await modeToggle.click();
	await expect(page.locator('body')).not.toHaveClass(/dark-mode/);
	await page.reload();
	await expect(page.getByRole('button', { name: 'Dark mode' })).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('body')).not.toHaveClass(/dark-mode/);
	await page.getByRole('button', { name: 'Dark mode' }).click();
	await expect(page.locator('body')).toHaveClass(/dark-mode/);
});

test('shows best-move highlight and starts over by reloading the page', async ({ page }) => {
	await page.getByRole('button', { name: 'Show best move' }).first().click();
	await expect(page.locator('#evaluationLabel')).toHaveText('+0.42');
	await expect(page.locator('#evaluationBar')).toHaveAttribute('aria-valuenow', /[1-9]\d?/);
	await expect(page.locator('#myBoard .square-e2')).toHaveClass(/best-move-source/);
	const moveResponse = page.waitForResponse('**/MakeMoveWithFEN');
	await page.locator('#myBoard .square-d2').click();
	await page.locator('#myBoard .square-d4').click();
	await moveResponse;
	await expect(page.locator('#moveHistory li')).toHaveCount(1);
	await page.getByRole('button', { name: 'Start Over' }).click();
	await expect(page.locator('#moveHistory li')).toHaveCount(0);
});

test('makes the selected engine best move from the button below the board', async ({ page }) => {
	const bestMoveRequest = page.waitForRequest(request => request.url().endsWith('/ShowBestMove'));
	await page.getByRole('button', { name: 'Make best move' }).click();
	expect((await bestMoveRequest).postDataJSON().engine).toBe('stockfish');
	await expect(page.locator('#moveHistory')).toContainText('e4');
	await expect(page.locator('#moveHistory')).toContainText('e5');
});

test('allows underpromotion', async ({ page }) => {
	await page.evaluate(() => {
		game.load('7k/P7/8/8/8/8/8/7K w - - 0 1');
		board.position(game.fen());
	});
	await page.locator('#myBoard .square-a7').dragTo(page.locator('#myBoard .square-a8'));
	await page.getByRole('button', { name: 'Promote to knight' }).click();
	await expect.poll(() => page.evaluate(() => game.get('a8')?.type)).toBe('n');
});

test('promotes a pawn to a queen when queen is selected', async ({ page }) => {
	await page.evaluate(() => {
		game.load('7k/P7/8/8/8/8/8/7K w - - 0 1');
		board.position(game.fen());
	});
	await page.locator('#myBoard .square-a7').dragTo(page.locator('#myBoard .square-a8'));
	await expect(page.getByRole('dialog')).toBeVisible();
	const engineMoveResponse = page.waitForResponse('**/MakeMoveWithFEN');
	await page.getByRole('button', { name: 'Promote to queen' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect.poll(() => page.evaluate(() => game.get('a8')?.type)).toBe('q');
	await engineMoveResponse;
	await expect(page.locator('#moveHistory')).toContainText('a8=Q');
	await expect(page.locator('#myBoard .square-a8 img')).toHaveAttribute('src', /wQ\.png/);
});

test('uses selected Elo per request', async ({ page }) => {
	await page.locator('#dropdownMenuButton').click();
	await page.getByRole('link', { name: /Medium - 2200 Elo/ }).click();
	await page.getByRole('button', { name: /Start game/ }).click();
	await expect(page.getByText('Game started. You are White.')).toBeVisible();
	const bestMoveRequest = page.waitForRequest(request => request.url().endsWith('/ShowBestMove'));
	await page.getByRole('button', { name: 'Show best move' }).first().click();
	expect((await bestMoveRequest).postDataJSON().elo).toBe(2200);
});

test('requests full-strength Stockfish for the hardest preset', async ({ page }) => {
	await page.locator('#dropdownMenuButton').click();
	await page.getByRole('link', { name: /Full strength - ~3650/ }).click();
	await page.getByRole('button', { name: /Start game/ }).click();
	await expect(page.getByText('Game started. You are White.')).toBeVisible();
	const bestMoveRequest = page.waitForRequest(request => request.url().endsWith('/ShowBestMove'));
	await page.getByRole('button', { name: 'Show best move' }).first().click();
	const receivedRequest = (await bestMoveRequest).postDataJSON();
	expect(receivedRequest.fullStrength).toBe(true);
	expect(receivedRequest.elo).toBe(1320);
});

test('shows optional serious game commentary and updates it with moves', async ({ page }) => {
	const commentary = page.locator('#seriousAnalysisText');
	const streamOverlay = page.locator('#analysisStreamOverlay');
	const overlayToggle = page.getByRole('checkbox', { name: 'Show analysis overlay' });
	const sarcasmToggle = page.getByRole('checkbox', { name: 'Add sarcasm' });
	let commentaryRequests = 0;
	const sarcasmModes = [];
	page.on('request', request => {
		if (request.url().endsWith('/GenerateCommentary')) {
			commentaryRequests++;
			sarcasmModes.push(request.postDataJSON().addSarcasm);
		}
	});
	const seriousToggle = page.getByRole('checkbox', { name: 'Serious Game Analysis' });
	await expect(overlayToggle).not.toBeChecked();
	await expect(streamOverlay).toBeHidden();
	await seriousToggle.uncheck();
	await expect(commentary).toBeHidden();
	await expect(sarcasmToggle).not.toBeChecked();
	const requestsWhileDisabled = commentaryRequests;
	await seriousToggle.check();
	await expect(commentary).toBeVisible();
	await expect.poll(() => commentary.evaluate(element => element.scrollHeight <= element.clientHeight || getComputedStyle(element).overflowY === 'auto')).toBe(true);
	await page.locator('#myBoard .square-e2').click();
	await page.locator('#myBoard .square-e4').click();
	await expect(page.locator('#moveHistory')).toContainText('e5');
	await expect(commentary).toHaveValue('');
	expect(commentaryRequests).toBe(requestsWhileDisabled);
	await page.locator('#myBoard .square-g1').click();
	await page.locator('#myBoard .square-f3').click();
	await expect(page.locator('#moveHistory')).toContainText('Nf3');
	await expect(page.locator('#moveHistory')).toContainText('Nc6');
	await expect(commentary).toHaveValue(/Generated quip about Nc6/);
	expect(commentaryRequests).toBeGreaterThan(requestsWhileDisabled);
	await expect(streamOverlay).toBeHidden();
	await overlayToggle.check();
	await expect(commentary).toBeHidden();
	await expect(streamOverlay).toBeVisible();
	await expect(streamOverlay.locator('#analysisStreamText')).toContainText('Generated quip');
	await page.waitForTimeout(2000);
	await expect(streamOverlay).toBeVisible();
	await expect(streamOverlay).toBeHidden({ timeout: 4000 });
	await overlayToggle.uncheck();
	await expect(commentary).toBeVisible();
	await overlayToggle.check();
	const requestsAfterTwoMovesEach = commentaryRequests;
	await sarcasmToggle.check();
	await expect.poll(() => sarcasmModes.includes(true)).toBe(true);
	await expect(commentary).toHaveValue(/Generated quip about Nc6/);
	expect(commentaryRequests).toBeGreaterThan(requestsAfterTwoMovesEach);
	await expect(streamOverlay).toBeVisible();
	await expect(streamOverlay).toBeHidden({ timeout: 10000 });
	await page.locator('#myBoard .square-e2').click();
	await page.locator('#myBoard .square-d2').click();
	await page.locator('#myBoard .square-d4').click();
	await expect(commentary).toHaveValue('');
	await expect(page.locator('#moveHistory')).toContainText('d4');
	await expect(commentary).toHaveValue(/Generated quip about exd4/);
	await expect(streamOverlay).toBeVisible();
	expect(await commentary.inputValue()).not.toMatch(/GothamChess|GMHikaru|Anna Cramling|Magnus|Dina Belenkaya|Botez sisters/);
	await seriousToggle.uncheck();
	await expect(commentary).toBeHidden();
});
