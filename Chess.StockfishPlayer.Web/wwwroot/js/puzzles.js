(function () {
	var puzzles = {
		mateInOne: {
			title: 'Find checkmate in one',
			difficulty: 'Beginner',
			fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1',
			from: 'g6',
			to: 'g7',
			move: 'Qg7#',
			hint: 'Move the queen one square diagonally next to the black king.',
			wrongHint: 'Find the queen move that checks the king.',
			feedback: 'Correct! Qg7 is checkmate. Puzzle solved.',
			solution: 'Solution: Qg7#. The queen is protected by the king, so it cannot be captured.'
		},
		backRankMate: {
			title: 'Find the back-rank checkmate',
			difficulty: 'Beginner',
			fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
			from: 'e1',
			to: 'e8',
			move: 'Re8#',
			hint: 'The open e-file points straight at the black king.',
			wrongHint: 'Look for a checking move along the e-file.',
			feedback: 'Correct! Re8 is checkmate. Puzzle solved.',
			solution: 'Solution: Re8#. The black king is trapped behind its own pawns.'
		},
		rookMate: {
			title: 'Find the rook checkmate',
			difficulty: 'Beginner',
			fen: '7k/5K2/8/8/8/8/8/6R1 w - - 0 1',
			from: 'g1',
			to: 'h1',
			move: 'Rh1#',
			hint: 'Use the rook to cover the h-file beside the black king.',
			wrongHint: 'Find a rook move that checks along the edge of the board.',
			feedback: 'Correct! Rh1 is checkmate. Puzzle solved.',
			solution: 'Solution: Rh1#. The white king protects the rook and controls the escape squares.'
		}
	};
	var selectedPuzzleId = 'mateInOne';
	var puzzle = puzzles[selectedPuzzleId];
	var game = new Chess(puzzle.fen);
	var board;
	var solved = false;
	var hintUsed = false;
	var solvedPuzzles = JSON.parse(localStorage.getItem('chessSolvedPuzzles') || '{}');
	var status = document.getElementById('puzzleStatus');
	var solvedCountElement = document.getElementById('puzzlesSolved');

	function setStatus(message, state) {
		status.textContent = message;
		status.dataset.state = state || 'neutral';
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

		if (source === puzzle.from && target === puzzle.to) {
			solved = true;
			if (!solvedPuzzles[selectedPuzzleId]) {
				solvedPuzzles[selectedPuzzleId] = true;
				localStorage.setItem('chessSolvedPuzzles', JSON.stringify(solvedPuzzles));
				updateSolvedCount();
			}
			updateBoard();
			setStatus(puzzle.feedback, 'success');
			return;
		}

		game.undo();
		updateBoard();
		setStatus(hintUsed ? puzzle.wrongHint : 'Not quite. Look for a forcing check.', 'error');
		return 'snapback';
	}

	function loadPuzzle(puzzleId) {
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
		document.getElementById('puzzleSelect').addEventListener('change', function () { loadPuzzle(this.value); });
		document.getElementById('puzzleHint').addEventListener('click', highlightHint);
		document.getElementById('puzzleReset').addEventListener('click', function () { loadPuzzle(selectedPuzzleId); });
		document.getElementById('puzzleSolution').addEventListener('click', showSolution);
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
