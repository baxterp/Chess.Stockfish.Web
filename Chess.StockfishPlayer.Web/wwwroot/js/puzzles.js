(function () {
	var puzzles = {
		mateInOne: {
			title: 'Find checkmate in one',
			difficulty: 'Easy',
			fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1',
			from: 'g6',
			to: 'g7',
			hint: 'Move the queen one square diagonally next to the black king.',
			wrongHint: 'Find the queen move that checks the king.',
			feedback: 'Correct! Qg7 is checkmate. Puzzle solved.',
			solution: 'Solution: Qg7#. The queen is protected by the king, so it cannot be captured.'
		},
		backRankMate: {
			title: 'Find the back-rank checkmate',
			difficulty: 'Easy',
			fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
			from: 'e1',
			to: 'e8',
			hint: 'The open e-file points straight at the black king.',
			wrongHint: 'Look for a checking move along the e-file.',
			feedback: 'Correct! Re8 is checkmate. Puzzle solved.',
			solution: 'Solution: Re8#. The black king is trapped behind its own pawns.'
		},
		rookMate: {
			title: 'Find the rook checkmate',
			difficulty: 'Easy',
			fen: '7k/5K2/8/8/8/8/8/6R1 w - - 0 1',
			from: 'g1',
			to: 'h1',
			hint: 'Use the rook to cover the h-file beside the black king.',
			wrongHint: 'Find a rook move that checks along the edge of the board.',
			feedback: 'Correct! Rh1 is checkmate. Puzzle solved.',
			solution: 'Solution: Rh1#. The white king protects the rook and controls the escape squares.'
		},
		queenSideMate: {
			title: 'Find the queenside checkmate',
			difficulty: 'Medium',
			fen: 'k7/8/1QK5/8/8/8/8/8 w - - 0 1',
			from: 'b6',
			to: 'b7',
			hint: 'Bring the queen beside the king on the b-file.',
			wrongHint: 'Look for a queen move that checks along the diagonal.',
			feedback: 'Correct! Qb7 is checkmate. Puzzle solved.',
			solution: 'Solution: Qb7#. The white king protects the queen and every escape square is covered.'
		},
		cornerMate: {
			title: 'Find the corner checkmate',
			difficulty: 'Medium',
			fen: '8/8/8/8/8/1QK5/8/k7 w - - 0 1',
			from: 'b3',
			to: 'b2',
			hint: 'Move the queen one square toward the lower corner.',
			wrongHint: 'The queen can cover both escape squares from b2.',
			feedback: 'Correct! Qb2 is checkmate. Puzzle solved.',
			solution: 'Solution: Qb2#. The queen checks diagonally and the king protects it.'
		},
		rookFileMate: {
			title: 'Find the long-file checkmate',
			difficulty: 'Hard',
			fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1',
			from: 'a1',
			to: 'a8',
			hint: 'Use the open a-file to deliver check along the eighth rank.',
			wrongHint: 'The rook can reach the far rank in one move.',
			feedback: 'Correct! Ra8 is checkmate. Puzzle solved.',
			solution: 'Solution: Ra8#. The rook seals the eighth rank while the king covers h7.'
		},
		rookRankMate: {
			title: 'Find the back-rank rook mate',
			difficulty: 'Hard',
			fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1',
			from: 'h1',
			to: 'h8',
			hint: 'Bring the rook to the eighth rank.',
			wrongHint: 'The rook can check across the black king’s rank.',
			feedback: 'Correct! Rh8 is checkmate. Puzzle solved.',
			solution: 'Solution: Rh8#. The white king protects the escape square on a7.'
		}
	};
	var selectedPuzzleId = 'mateInOne';
	var puzzle = puzzles[selectedPuzzleId];
	var game = new Chess(puzzle.fen);
	var board;
	var solved = false;
	var hintUsed = false;
	var selectedSquare = null;
	var suppressNextClick = false;
	var pointerDownSquare = null;
	var mouseDownSquare = null;
	var solvedPuzzles = JSON.parse(localStorage.getItem('chessSolvedPuzzles') || '{}');
	var status = document.getElementById('puzzleStatus');
	var solvedCountElement = document.getElementById('puzzlesSolved');

	function setStatus(message, state) {
		status.textContent = message;
		status.dataset.state = state || 'neutral';
	}

	function showCompletionDialog(reason) {
		document.getElementById('puzzleResultReason').textContent = reason;
		document.getElementById('puzzleResultDialog').hidden = false;
		document.getElementById('puzzleResultContinue').focus();
	}

	function dismissCompletionDialog() {
		document.getElementById('puzzleResultDialog').hidden = true;
		document.getElementById('puzzleHint').focus();
	}

	function setDarkMode(enabled, persist) {
		document.body.classList.toggle('dark-mode', enabled);
		var toggle = document.getElementById('themeModeToggle');
		toggle.setAttribute('aria-pressed', String(enabled));
		toggle.querySelector('span').textContent = enabled ? 'Light mode' : 'Dark mode';
		toggle.querySelector('i').className = 'fa-solid ' + (enabled ? 'fa-sun' : 'fa-moon');
		if (persist)
			localStorage.setItem('chessSiteMode', enabled ? 'dark' : 'normal');
	}

	function updateBoard() {
		board.position(game.fen());
	}

	function clearSelection() {
		selectedSquare = null;
		document.querySelectorAll('#myBoard .touch-selected, #myBoard .touch-legal-move, #myBoard .touch-legal-capture')
			.forEach(function (square) {
				square.classList.remove('touch-selected', 'touch-legal-move', 'touch-legal-capture');
			});
	}

	function selectSquare(square) {
		clearSelection();
		selectedSquare = square;
		var selectedElement = document.querySelector('#myBoard .square-' + square);
		if (selectedElement)
			selectedElement.classList.add('touch-selected');

		game.moves({ square: square, verbose: true }).forEach(function (move) {
			var targetElement = document.querySelector('#myBoard .square-' + move.to);
			if (targetElement)
				targetElement.classList.add(move.flags.indexOf('c') !== -1 || move.flags.indexOf('e') !== -1 ? 'touch-legal-capture' : 'touch-legal-move');
		});
	}

	function handleSquareTap(square) {
		if (solved)
			return;

		var piece = game.get(square);
		if (selectedSquare === null) {
			if (piece && piece.color === game.turn())
				selectSquare(square);
			return;
		}

		if (square === selectedSquare) {
			clearSelection();
			return;
		}

		if (piece && piece.color === game.turn()) {
			selectSquare(square);
			return;
		}

		var source = selectedSquare;
		clearSelection();
		var move = game.move({ from: source, to: square, promotion: 'q' });
		if (!move)
			return;

		game.undo();
		var result = onDrop(source, square);
		if (result !== 'snapback')
			board.position(game.fen());
	}

	function handlePointerDown(event) {
		if (event.pointerType !== 'touch')
			return;

		var square = event.target.closest('#myBoard .square-55d63');
		pointerDownSquare = square ? square.getAttribute('data-square') : null;
	}

	function handlePointerUp(event) {
		if (event.pointerType !== 'touch' || pointerDownSquare === null)
			return;

		var sourceSquare = pointerDownSquare;
		pointerDownSquare = null;
		var targetSquare = event.target.closest('#myBoard .square-55d63');
		if (!targetSquare) {
			var targetElement = document.elementFromPoint(event.clientX, event.clientY);
			targetSquare = targetElement && targetElement.closest('#myBoard .square-55d63');
		}
		var target = targetSquare && targetSquare.getAttribute('data-square');
		if (target)
			handleSquareTap(target);
		else if (sourceSquare === selectedSquare)
			clearSelection();

		suppressNextClick = true;
		window.setTimeout(function () { suppressNextClick = false; }, 400);
	}

	function updateSolvedCount() {
		solvedCountElement.textContent = String(Object.keys(solvedPuzzles).filter(function (id) { return solvedPuzzles[id]; }).length);
	}

	function onDragStart(source, piece) {
		return !solved && piece.charAt(0) === 'w';
	}

	function onDrop(source, target) {
		var move = game.move({ from: source, to: target, promotion: 'q' });
		if (!move)
			return 'snapback';

		if (source === puzzle.from && target === puzzle.to && game.in_checkmate()) {
			solved = true;
			if (!solvedPuzzles[selectedPuzzleId]) {
				solvedPuzzles[selectedPuzzleId] = true;
				localStorage.setItem('chessSolvedPuzzles', JSON.stringify(solvedPuzzles));
				updateSolvedCount();
			}
			updateBoard();
			setStatus(puzzle.feedback, 'success');
			showCompletionDialog(puzzle.feedback);
			return;
		}

		game.undo();
		updateBoard();
		setStatus(hintUsed ? puzzle.wrongHint : 'Not quite. Look for a forcing check.', 'error');
		return 'snapback';
	}

	function loadPuzzle(puzzleId) {
		clearSelection();
		selectedPuzzleId = puzzleId;
		puzzle = puzzles[selectedPuzzleId];
		game = new Chess(puzzle.fen);
		solved = false;
		hintUsed = false;
		document.getElementById('puzzleTitle').textContent = puzzle.title;
		document.querySelector('.puzzle-difficulty').textContent = puzzle.difficulty;
		document.getElementById('puzzleTurn').textContent = game.turn() === 'w' ? 'White to move' : 'Black to move';
		board.orientation(game.turn() === 'w' ? 'white' : 'black');
		updateBoard();
		setStatus('Find the best move for ' + (game.turn() === 'w' ? 'White' : 'Black') + '.', 'neutral');
		document.getElementById('puzzleResultDialog').hidden = true;
	}

	function highlightHint() {
		hintUsed = true;
		var square = document.querySelector('#myBoard .square-' + puzzle.to);
		if (square) {
			square.classList.add('puzzle-hint-square');
			window.setTimeout(function () { square.classList.remove('puzzle-hint-square'); }, 1200);
		}
		setStatus('Hint: ' + puzzle.hint, 'neutral');
	}

	function showSolution() {
		if (solved)
			return;
		game.move({ from: puzzle.from, to: puzzle.to });
		solved = true;
		if (!solvedPuzzles[selectedPuzzleId]) {
			solvedPuzzles[selectedPuzzleId] = true;
			localStorage.setItem('chessSolvedPuzzles', JSON.stringify(solvedPuzzles));
			updateSolvedCount();
		}
		updateBoard();
		setStatus(puzzle.solution, 'success');
		showCompletionDialog(puzzle.solution);
	}

	function initializePuzzle() {
		var savedMode = localStorage.getItem('chessSiteMode');
		setDarkMode(savedMode !== 'normal', false);
		document.getElementById('themeModeToggle').addEventListener('click', function () {
			setDarkMode(!document.body.classList.contains('dark-mode'), true);
		});
		updateSolvedCount();
		board = Chessboard('myBoard', {
			position: puzzle.fen,
			draggable: true,
			dropOffBoard: 'snapback',
			onDragStart: onDragStart,
			onDrop: onDrop
		});
		var boardElement = document.getElementById('myBoard');
		boardElement.addEventListener('pointerdown', handlePointerDown, { capture: true });
		boardElement.addEventListener('pointerup', handlePointerUp, { capture: true });
		boardElement.addEventListener('pointercancel', function () {
			pointerDownSquare = null;
			clearSelection();
		}, { capture: true });
		document.addEventListener('mousedown', function (event) {
			var square = event.target.closest && event.target.closest('#myBoard .square-55d63');
			mouseDownSquare = square && boardElement.contains(square) ? square.getAttribute('data-square') : null;
		}, true);
		document.addEventListener('click', function (event) {
			if (suppressNextClick) {
				suppressNextClick = false;
				mouseDownSquare = null;
				return;
			}
			var square = event.target.closest('#myBoard .square-55d63');
			var squareName = mouseDownSquare || (square && boardElement.contains(square) ? square.getAttribute('data-square') : null);
			mouseDownSquare = null;
			if (squareName)
				handleSquareTap(squareName);
		}, true);
		document.getElementById('puzzleSelect').addEventListener('change', function () { loadPuzzle(this.value); });
		document.getElementById('puzzleHint').addEventListener('click', highlightHint);
		document.getElementById('puzzleReset').addEventListener('click', function () { loadPuzzle(selectedPuzzleId); });
		document.getElementById('puzzleSolution').addEventListener('click', showSolution);
		document.getElementById('puzzleResultContinue').addEventListener('click', dismissCompletionDialog);
		document.getElementById('puzzleResultDialog').addEventListener('keydown', function (event) {
			if (event.key === 'Escape')
				dismissCompletionDialog();
		});
		if ('ResizeObserver' in window) {
			new ResizeObserver(function () { board.resize(); }).observe(document.getElementById('myBoard'));
		} else {
			window.addEventListener('resize', function () { board.resize(); });
		}
	}

	if (document.readyState === 'loading')
		document.addEventListener('DOMContentLoaded', initializePuzzle);
	else
		initializePuzzle();
}());
