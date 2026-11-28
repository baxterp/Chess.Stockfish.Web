# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: game.spec.js >> requests full-strength Stockfish for the hardest preset
- Location: tests\game.spec.js:89:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: true
Received: undefined

Call Log:
- Timeout 5000ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - main [ref=e3]:
    - generic [ref=e6]:
      - generic [ref=e7]:
        - generic [ref=e8]: The most classic game
        - heading "Stockfish Chess" [level=1] [ref=e10]
        - paragraph [ref=e11]: A quiet board. A formidable opponent. Make your move.
        - paragraph [ref=e12]: Play as White against Stockfish, one of the world's strongest chess engines.
      - generic [ref=e13]:
        - region "Set the board" [ref=e14]:
          - generic [ref=e15]: Your match
          - heading "Set the board" [level=2] [ref=e16]
          - paragraph [ref=e17]: Choose your challenge, then start when you’re ready.
          - generic [ref=e18]:
            - generic [ref=e19]: Difficulty
            - generic [ref=e20]:
              - button "Difficulty" [disabled]: Full strength - ~3650 Elo (estimate)
            - paragraph [ref=e21]: Elo presets use Stockfish’s UCI limit (1320–3190). Full strength disables that limit; ~3650 Elo is an estimate.
          - button "Start game" [disabled]:
            - generic [aria-hidden]: 
          - button "Show best move" [ref=e22] [cursor=pointer]
          - generic [ref=e23]:
            - button "Restart" [ref=e24] [cursor=pointer]
            - button "Undo turn" [disabled]
            - button "Export PGN" [disabled]
          - region "Move history" [ref=e25]:
            - heading "Move history" [level=3] [ref=e26]
            - list
          - region "Serious Game Analysis" [ref=e27]:
            - generic [ref=e28]:
              - generic [ref=e29] [cursor=pointer]:
                - checkbox "Serious Game Analysis" [checked] [ref=e30]
                - generic [ref=e31]: Serious Game Analysis
              - generic [ref=e32] [cursor=pointer]:
                - checkbox "Add sarcasm" [ref=e33]
                - generic [ref=e34]: Add sarcasm
            - textbox [ref=e35]: Generated quip about Game start. The player has provided excellent material.
          - generic [ref=e36]: "Best move: e2 to e4"
          - generic [ref=e39]:
            - generic [aria-hidden] [ref=e40]: 
            - text: You’re playing the White pieces.
        - region "Chessboard" [ref=e41]:
          - generic [ref=e42]:
            - generic [ref=e43]:
              - generic [ref=e44]: The arena
              - heading "Make your move" [level=2] [ref=e45]
            - generic [aria-hidden] [ref=e46]: ♙ 01
          - generic [ref=e48]:
            - meter "Position evaluation" [ref=e49]
            - generic [ref=e51]: "+0.42"
            - generic [ref=e54]:
              - generic [ref=e55]: "8"
              - generic [ref=e65]: "7"
              - generic [ref=e75]: "6"
              - generic [ref=e85]: "5"
              - generic [ref=e95]: "4"
              - generic [ref=e105]: "3"
              - generic [ref=e115]: "2"
              - generic [ref=e125]:
                - generic [ref=e126]:
                  - generic [ref=e127]: a
                  - generic [ref=e128]: "1"
                - generic [ref=e129]: b
                - generic [ref=e131]: c
                - generic [ref=e133]: d
                - generic [ref=e135]: e
                - generic [ref=e137]: f
                - generic [ref=e139]: g
                - generic [ref=e141]: h
          - generic [ref=e143]: Tap a piece, then a square, or drag to move
  - contentinfo [ref=e145]:
    - generic [ref=e146]:
      - generic [ref=e147]: © 2026 Baxter Pearson
      - navigation "Social links" [ref=e148]:
        - link "GitHub" [ref=e149] [cursor=pointer]:
          - /url: https://github.com/baxterp
          - generic [aria-hidden] [ref=e150]: 
        - link "LinkedIn" [ref=e151] [cursor=pointer]:
          - /url: https://www.linkedin.com/in/brpsoft/
          - generic [aria-hidden] [ref=e152]: 
```

# Test source

```ts
  1   | const { test, expect } = require('@playwright/test');
  2   | 
  3   | test.beforeEach(async ({ page }) => {
  4   | 	await page.route('**/MakeMoveWithFEN', async route => {
  5   | 		const request = route.request().postDataJSON();
  6   | 		expect(request.elo).toBeGreaterThanOrEqual(1320);
  7   | 		expect(request.elo).toBeLessThanOrEqual(3190);
  8   | 		const moveCount = request.fenString.split(' ')[5];
  9   | 		const evaluationValue = moveCount === '1' ? -35 : 35;
  10  | 		await route.fulfill({
  11  | 			contentType: 'application/json',
  12  | 			body: JSON.stringify({ bestMove: 'e7-e5', evaluationType: 'cp', evaluationValue })
  13  | 		});
  14  | 	});
  15  | 	await page.route('**/ShowBestMove', async route => {
  16  | 		const request = route.request().postDataJSON();
  17  | 		expect(request.elo).toBeGreaterThanOrEqual(1320);
  18  | 		expect(request.elo).toBeLessThanOrEqual(3190);
  19  | 		await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ bestMove: 'e2-e4', evaluationType: 'cp', evaluationValue: 42 }) });
  20  | 	});
  21  | 	await page.route('**/EvaluatePosition', async route => {
  22  | 		await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ bestMove: 'e2-e4', evaluationType: 'cp', evaluationValue: 18 }) });
  23  | 	});
  24  | 	await page.route('**/GenerateCommentary', async route => {
  25  | 		const request = route.request().postDataJSON();
  26  | 		await route.fulfill({
  27  | 			contentType: 'application/json',
  28  | 			body: JSON.stringify({ commentary: 'Generated quip about ' + request.move + '. The player has provided excellent material.' })
  29  | 		});
  30  | 	});
  31  | 	await page.goto('/');
  32  | 	if (!test.info().title.includes('selected Elo') && !test.info().title.includes('full-strength')) {
  33  | 		await page.getByRole('button', { name: /Start game/ }).click();
  34  | 		await expect(page.getByText('Game started. You are White.')).toBeVisible();
  35  | 	}
  36  | });
  37  | 
  38  | test('supports click-to-move, history, undo and restart', async ({ page }) => {
  39  | 	await expect(page.locator('#evaluationLabel')).toHaveText(/^[+-]?\d+\.\d{2}$/);
  40  | 	await expect(page.locator('#evaluationBar')).toHaveAttribute('role', 'meter');
  41  | 	await page.locator('#myBoard .square-e2').click();
  42  | 	await page.locator('#myBoard .square-e4').click();
  43  | 	await expect(page.locator('#moveHistory')).toContainText('e4');
  44  | 	await expect(page.locator('#myBoard .square-e5')).toBeVisible();
  45  | 	await page.getByRole('button', { name: 'Undo turn' }).click();
  46  | 	await expect(page.locator('#moveHistory')).toBeEmpty();
  47  | 	await page.getByRole('button', { name: 'Restart' }).click();
  48  | 	await expect(page.locator('#myBoard .square-e2')).toBeVisible();
  49  | });
  50  | 
  51  | test('shows best-move highlight and exports PGN', async ({ page }) => {
  52  | 	await page.getByRole('button', { name: 'Show best move' }).first().click();
  53  | 	await expect(page.locator('#evaluationLabel')).toHaveText('+0.42');
  54  | 	await expect(page.locator('#evaluationBar')).toHaveAttribute('aria-valuenow', /[1-9]\d?/);
  55  | 	await expect(page.locator('#myBoard .square-e2')).toHaveClass(/best-move-source/);
  56  | 	const moveResponse = page.waitForResponse('**/MakeMoveWithFEN');
  57  | 	await page.locator('#myBoard .square-d2').click();
  58  | 	await page.locator('#myBoard .square-d4').click();
  59  | 	await moveResponse;
  60  | 	const downloadPromise = page.waitForEvent('download');
  61  | 	await page.getByRole('button', { name: 'Export PGN' }).click();
  62  | 	expect((await downloadPromise).suggestedFilename()).toBe('stockfish-game.pgn');
  63  | });
  64  | 
  65  | test('allows underpromotion', async ({ page }) => {
  66  | 	await page.evaluate(() => {
  67  | 		game.load('7k/P7/8/8/8/8/8/7K w - - 0 1');
  68  | 		board.position(game.fen());
  69  | 	});
  70  | 	await page.locator('#myBoard .square-a7').click();
  71  | 	await page.locator('#myBoard .square-a8').click();
  72  | 	await page.getByRole('button', { name: 'Promote to knight' }).click();
  73  | 	await expect.poll(() => page.evaluate(() => game.get('a8')?.type)).toBe('n');
  74  | });
  75  | 
  76  | test('uses selected Elo per request', async ({ page }) => {
  77  | 	await page.locator('#dropdownMenuButton').click();
  78  | 	await page.getByRole('link', { name: /Medium - 2200 Elo/ }).click();
  79  | 	await page.getByRole('button', { name: /Start game/ }).click();
  80  | 	await expect(page.getByText('Game started. You are White.')).toBeVisible();
  81  | 	let receivedElo;
  82  | 	page.once('request', request => {
  83  | 		if (request.url().endsWith('/ShowBestMove')) receivedElo = request.postDataJSON().elo;
  84  | 	});
  85  | 	await page.getByRole('button', { name: 'Show best move' }).first().click();
  86  | 	await expect.poll(() => receivedElo).toBe(2200);
  87  | });
  88  | 
  89  | test('requests full-strength Stockfish for the hardest preset', async ({ page }) => {
  90  | 	await page.locator('#dropdownMenuButton').click();
  91  | 	await page.getByRole('link', { name: /Full strength - ~3650 Elo \(estimate\)/ }).click();
  92  | 	await page.getByRole('button', { name: /Start game/ }).click();
  93  | 	await expect(page.getByText('Game started. You are White.')).toBeVisible();
  94  | 	let receivedRequest;
  95  | 	page.once('request', request => {
  96  | 		if (request.url().endsWith('/ShowBestMove')) receivedRequest = request.postDataJSON();
  97  | 	});
  98  | 	await page.getByRole('button', { name: 'Show best move' }).first().click();
> 99  | 	await expect.poll(() => receivedRequest?.fullStrength).toBe(true);
      |                                                         ^ Error: expect(received).toBe(expected) // Object.is equality
  100 | 	expect(receivedRequest.elo).toBe(1320);
  101 | });
  102 | 
  103 | test('shows optional serious game commentary and updates it with moves', async ({ page }) => {
  104 | 	const commentary = page.locator('#seriousAnalysisText');
  105 | 	const sarcasmToggle = page.getByRole('checkbox', { name: 'Add sarcasm' });
  106 | 	let commentaryRequests = 0;
  107 | 	const sarcasmModes = [];
  108 | 	page.on('request', request => {
  109 | 		if (request.url().endsWith('/GenerateCommentary')) {
  110 | 			commentaryRequests++;
  111 | 			sarcasmModes.push(request.postDataJSON().addSarcasm);
  112 | 		}
  113 | 	});
  114 | 	const seriousToggle = page.getByRole('checkbox', { name: 'Serious Game Analysis' });
  115 | 	await seriousToggle.uncheck();
  116 | 	await expect(commentary).toBeHidden();
  117 | 	await expect(sarcasmToggle).not.toBeChecked();
  118 | 	const requestsWhileDisabled = commentaryRequests;
  119 | 	await seriousToggle.check();
  120 | 	await expect(commentary).toBeVisible();
  121 | 	await expect.poll(() => commentary.evaluate(element => element.scrollHeight <= element.clientHeight || getComputedStyle(element).overflowY === 'auto')).toBe(true);
  122 | 	await page.locator('#myBoard .square-e2').click();
  123 | 	await page.locator('#myBoard .square-e4').click();
  124 | 	await expect(commentary).toHaveValue('');
  125 | 	await expect(page.locator('#moveHistory')).toContainText('e4');
  126 | 	await expect(commentary).toHaveValue(/Generated quip about e5/);
  127 | 	expect(commentaryRequests).toBeGreaterThan(requestsWhileDisabled);
  128 | 	expect(sarcasmModes).toContain(false);
  129 | 	await sarcasmToggle.check();
  130 | 	await expect.poll(() => sarcasmModes.includes(true)).toBe(true);
  131 | 	await expect(commentary).toHaveValue(/Generated quip about e5/);
  132 | 	expect(await commentary.inputValue()).not.toMatch(/GothamChess|GMHikaru|Anna Cramling|Magnus|Dina Belenkaya|Botez sisters/);
  133 | 	await seriousToggle.uncheck();
  134 | 	await expect(commentary).toBeHidden();
  135 | });
  136 | 
```