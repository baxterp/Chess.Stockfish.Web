var board;
var userMove = false;
var game = new Chess();
var difficulty = 1320;
var fullStrength = false;
var gameStarted = false;
var gameStarting = false;
var engineThinking = false;
var touchInputInProgress = false;
var suppressNextBoardClick = false;
var mouseDownSquare = null;
var selectedSquare = null;
var divMessage = null;
var promotionPending = false;

function ShowEmptyBoard() {
  board = Chessboard('myBoard'); // Empty chess board
}

function HideOverlay() {
  $("body").LoadingOverlay("hide");
}

function ShowOverlay(message) {
  $("body").LoadingOverlay("show", {
    text: message,
    background: "rgba(48, 37, 31, 0.82)",
    imageColor: "#f0d9b5",
    textColor: "#fbf7f0",
    textClass: "loading-overlay-label",
    maxSize: 64,
    minSize: 40,
  });
}

function DisableControls() {
  $('#dropdownMenuButton').addClass('disabled').prop('disabled', true);
  $('#btnStart').addClass('disabled');
  $('#btnStart').prop("disabled", true);
  $('.show-best-move-button').prop('disabled', false);
  gameStarted = true;
}

function StartGame() {
  if (gameStarting || gameStarted)
    return;

  console.log('Start game');
  gameStarting = true;
  ShowOverlay('Loading...');

  fetch('/StartGame', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(fullStrength ? 'full' : difficulty.toString())
    })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Unable to start the game.');
      return res.json();
    })
    .then(function () {
      game.reset();
      UpdateMoveHistory();
      ClearBestMoveHighlight();
      board = Chessboard('myBoard', {
        draggable: true,
        dropOffBoard: 'snapback',
        onDragStart: onDragStart,
        onDrop: onDrop,
        position: 'start'
      });
      DisableControls();
      $('#btnRestart, #btnUndo, #btnExportPgn').prop('disabled', false);
      UpdateGameControls();
      divMessage.html('Game started. You are White.');
      RefreshEvaluation().finally(function () {
        engineThinking = false;
        $('.show-best-move-button').prop('disabled', false);
      });
    })
    .catch(function () {
      divMessage.html('Could not start the game. Please try again.');
    })
    .finally(function () {
      gameStarting = false;
      HideOverlay();
    });

}

function ItemSelected(difficultyIN) {
  if (gameStarting || gameStarted)
    return;

  fullStrength = difficultyIN === 'full';
  if (!fullStrength)
    difficulty = Number(difficultyIN);

  var labels = {
    1320: 'Easiest - 1320 Elo',
    1600: 'Easy - 1600 Elo',
    2200: 'Medium - 2200 Elo',
    3190: 'Hardest - 3190 Elo'
  };
  var label = fullStrength ? 'Full strength - ~3650 Elo (estimate)' : labels[difficulty];
  divMessage.html('Difficulty: ' + label);
  $('#dropdownMenuButton').text(label);
}

function onDragStart(source, piece) {
  return !touchInputInProgress &&
    gameStarted &&
    !engineThinking &&
    game.turn() === 'w' &&
    piece.charAt(0) === 'w';
}

function onDrop(source, target) {
  if (source !== target)
    suppressNextBoardClick = true;

  if (!TryMakePlayerMove(source, target))
    return 'snapback';
}

function TryMakePlayerMove(source, target) {
  if (!gameStarted || engineThinking || game.turn() !== 'w')
    return false;

  var piece = game.get(source);
  if (!piece || piece.color !== 'w')
    return false;

  var piece = game.get(source);
  if (piece && piece.type === 'p' && (target.charAt(1) === '8' || target.charAt(1) === '1')) {
    promotionPending = true;
    $('#promotionDialog').prop('hidden', false).find('[data-promotion="q"]').trigger('focus');
    $('#promotionDialog').data('pending-move', { from: source, to: target });
    return false;
  }

  return CompletePlayerMove(source, target);
}

function CompletePlayerMove(source, target, promotion) {
  var move = game.move({ from: source, to: target, promotion: promotion });

  if (move === null)
    return false;

  ClearTouchSelection();
  ClearBestMoveHighlight();
  UpdateMoveHistory();
  UpdateGameControls();

  var newFen = game.fen();
  if (game.game_over()) {
    $('.show-best-move-button').prop('disabled', true);
    UpdateGameStatus();
    return true;
  }

  const jsonData = {
    fenString: newFen,
    elo: difficulty,
    fullStrength: fullStrength
  };

  engineThinking = true;
  $('.show-best-move-button').prop('disabled', true);
  ShowOverlay('Stockfish thinking...');
  fetch('/MakeMoveWithFEN', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(jsonData)
    })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Stockfish request failed.');
      return res.json();
    })
    .then(function (data) {
      if (data && typeof data.bestMove === 'string') {
        UpdateEvaluation(data);
        var moveFrom = data.bestMove.substring(0, 2);
        var moveTo = data.bestMove.substring(3, 5);

        var computerMove = game.move({
          from: moveFrom,
          to: moveTo,
          promotion: data.bestMove.length > 5 ? data.bestMove.substring(5, 6).toLowerCase() : 'q'
        });

        if (computerMove === null)
          throw new Error('Stockfish returned an illegal move.');

        board.position(game.fen());
        UpdateMoveHistory();
        UpdateGameControls();
        UpdateGameStatus();
        return RefreshEvaluation();
      }
      else {
        if (!game.game_over())
          throw new Error('Stockfish did not return a move.');

        board.position(game.fen());
        UpdateMoveHistory();
        UpdateGameControls();
        UpdateGameStatus();
        UpdateEvaluation(data);
      }
    })
    .catch(function (error) {
      console.error(error);
      game.undo();
      board.position(game.fen());
      UpdateMoveHistory();
      UpdateGameControls();
      divMessage.html('Could not get a move from Stockfish. Please try again.');
    })
    .finally(function () {
      engineThinking = false;
      $('.show-best-move-button').prop('disabled', game.game_over());
      UpdateGameControls();
      HideOverlay();
    });

  return true;
}

function RestartGame() {
  if (!gameStarted || engineThinking || gameStarting)
    return;

  engineThinking = true;
  game.reset();
  board.position('start');
  ClearTouchSelection();
  ClearBestMoveHighlight();
  $('#promotionDialog').prop('hidden', true);
  UpdateMoveHistory();
  UpdateGameControls();
  $('.show-best-move-button').prop('disabled', false);
  divMessage.html('Game restarted. You are White.');
  RefreshEvaluation().finally(function () { engineThinking = false; });
}

function UndoTurn() {
  if (!gameStarted || engineThinking || game.history().length === 0)
    return;

  engineThinking = true;
  game.undo();
  if (game.turn() === 'b' && game.history().length > 0)
    game.undo();

  board.position(game.fen());
  ClearTouchSelection();
  ClearBestMoveHighlight();
  UpdateMoveHistory();
  UpdateGameControls();
  $('.show-best-move-button').prop('disabled', false);
  divMessage.html('Turn undone. You are White.');
  RefreshEvaluation().finally(function () { engineThinking = false; });
}

function UpdateMoveHistory() {
  var history = game.history();
  var items = [];
  for (var i = 0; i < history.length; i += 2) {
    var entry = (Math.floor(i / 2) + 1) + '. ' + history[i];
    if (history[i + 1]) entry += ' ' + history[i + 1];
    items.push('<li>' + entry + '</li>');
  }
  $('#moveHistory').html(items.join(''));
}

function UpdateGameControls() {
  $('#btnUndo').prop('disabled', engineThinking || game.history().length === 0);
  $('#btnExportPgn').prop('disabled', game.history().length === 0);
}

function ExportPgn() {
  if (!gameStarted || game.history().length === 0)
    return;

  var blob = new Blob([game.pgn() + '\n'], { type: 'application/vnd.chess-pgn' });
  var link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'stockfish-game.pgn';
  link.click();
  URL.revokeObjectURL(link.href);
}

function ChoosePromotion(piece) {
  var pendingMove = $('#promotionDialog').data('pending-move');
  if (!pendingMove)
    return;

  $('#promotionDialog').prop('hidden', true).removeData('pending-move');
  promotionPending = false;
  if (CompletePlayerMove(pendingMove.from, pendingMove.to, piece))
    board.position(game.fen());
}

function HandleTouchStart(event) {
  suppressNextBoardClick = false;

  if (!gameStarted || engineThinking || !event.target.closest('.square-55d63'))
    return;

  touchInputInProgress = true;
  event.preventDefault();
}

function HandleTouchEnd(event) {
  if (!touchInputInProgress)
    return;

  event.preventDefault();
  var touch = event.changedTouches[0];
  var squareElement = document.elementFromPoint(touch.clientX, touch.clientY);
  var square = squareElement && squareElement.closest('.square-55d63');

  if (square)
    HandleSquareTap(square.getAttribute('data-square'));

  touchInputInProgress = false;
  suppressNextBoardClick = true;
}

function HandleBoardClick(event) {
  if (suppressNextBoardClick) {
    suppressNextBoardClick = false;
    mouseDownSquare = null;
    return;
  }

  var square = mouseDownSquare;
  mouseDownSquare = null;

  if (!square && event.target.closest) {
    var squareElement = event.target.closest('.square-55d63');
    square = squareElement && squareElement.getAttribute('data-square');
  }

  if (square)
    HandleSquareTap(square);
}

function HandleBoardMouseDown(event) {
  suppressNextBoardClick = false;
  var squareElement = event.target.closest && event.target.closest('.square-55d63');
  mouseDownSquare = squareElement && squareElement.getAttribute('data-square');
}

function HandleSquareTap(square) {
  if (!gameStarted || engineThinking || game.turn() !== 'w')
    return;

  var piece = game.get(square);
  if (selectedSquare === null) {
    if (piece && piece.color === 'w')
      SelectTouchSquare(square);
    return;
  }

  if (square === selectedSquare) {
    ClearTouchSelection();
    return;
  }

  if (piece && piece.color === 'w') {
    SelectTouchSquare(square);
    return;
  }

  if (TryMakePlayerMove(selectedSquare, square))
    board.position(game.fen());
}

function SelectTouchSquare(square) {
  ClearTouchSelection();
  ClearBestMoveHighlight();
  selectedSquare = square;

  var selectedElement = document.querySelector('#myBoard .square-' + square);
  if (selectedElement)
    selectedElement.classList.add('touch-selected');

  game.moves({ square: square, verbose: true }).forEach(function (move) {
    var targetElement = document.querySelector('#myBoard .square-' + move.to);
    if (!targetElement)
      return;

    var isCapture = move.flags.indexOf('c') !== -1 || move.flags.indexOf('e') !== -1;
    targetElement.classList.add(isCapture ? 'touch-legal-capture' : 'touch-legal-move');
  });
}

function ShowBestMove() {
  if (!gameStarted || engineThinking || game.turn() !== 'w' || game.game_over())
    return;

  ClearTouchSelection();
  ClearBestMoveHighlight();
  engineThinking = true;
  $('.show-best-move-button').prop('disabled', true);
  ShowOverlay('Stockfish is finding the best move...');

  fetch('/ShowBestMove', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ fenString: game.fen(), elo: difficulty, fullStrength: fullStrength })
  })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Best-move request failed.');
      return res.json();
    })
    .then(function (data) {
      if (!data || typeof data.bestMove !== 'string' || data.bestMove.length < 5) {
        divMessage.html('Stockfish did not return a best move.');
        return;
      }

      UpdateEvaluation(data);
      var moveFrom = data.bestMove.substring(0, 2);
      var moveTo = data.bestMove.substring(3, 5);
      var isLegalMove = game.moves({ square: moveFrom, verbose: true })
        .some(function (move) { return move.to === moveTo; });

      if (!isLegalMove)
        throw new Error('Stockfish returned an illegal move.');

      var sourceSquare = document.querySelector('#myBoard .square-' + moveFrom);
      var destinationSquare = document.querySelector('#myBoard .square-' + moveTo);
      if (!sourceSquare || !destinationSquare)
        throw new Error('The best-move squares could not be found.');

      sourceSquare.classList.add('best-move-source');
      destinationSquare.classList.add('best-move-destination');
      divMessage.html('Best move: ' + moveFrom + ' to ' + moveTo);
    })
    .catch(function (error) {
      console.error(error);
      divMessage.html('Could not find the best move. Please try again.');
    })
    .finally(function () {
      engineThinking = false;
      $('.show-best-move-button').prop('disabled', game.game_over());
      HideOverlay();
    });
}

function RefreshEvaluation() {
  return fetch('/EvaluatePosition', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ fenString: game.fen(), elo: difficulty, fullStrength: fullStrength })
  })
    .then(function (res) {
      if (!res.ok) throw new Error('Evaluation request failed.');
      return res.json();
    })
    .then(UpdateEvaluation)
    .catch(function (error) { console.error(error); });
}

function UpdateEvaluation(result) {
  if (!result || typeof result.evaluationValue !== 'number' || !result.evaluationType) {
    $('#evaluationLabel').text('--');
    $('#evaluationFill').css('height', '50%');
    $('#evaluationBar').attr('aria-valuenow', '50');
    return;
  }

  var whiteScore = result.evaluationValue;
  var label;
  var normalizedScore;
  if (result.evaluationType === 'mate') {
    label = whiteScore > 0 ? 'M' + whiteScore : whiteScore < 0 ? '-M' + Math.abs(whiteScore) : 'M0';
    normalizedScore = whiteScore > 0 ? 1 : whiteScore < 0 ? -1 : 0;
  } else {
    var pawns = whiteScore / 100;
    label = (pawns > 0 ? '+' : '') + pawns.toFixed(2);
    normalizedScore = Math.tanh(pawns / 4);
  }

  var whitePercent = Math.max(3, Math.min(97, 50 + normalizedScore * 47));
  $('#evaluationLabel').text(label);
  $('#evaluationFill').css('height', whitePercent + '%');
  $('#evaluationBar').attr('aria-valuenow', whitePercent.toFixed(0));
}

function ClearBestMoveHighlight() {
  document.querySelectorAll('#myBoard .best-move-source, #myBoard .best-move-destination')
    .forEach(function (square) {
      square.classList.remove('best-move-source', 'best-move-destination');
    });
}

function ClearTouchSelection() {
  selectedSquare = null;
  document.querySelectorAll('#myBoard .touch-selected, #myBoard .touch-legal-move, #myBoard .touch-legal-capture')
    .forEach(function (square) {
      square.classList.remove('touch-selected', 'touch-legal-move', 'touch-legal-capture');
    });
}

function UpdateGameStatus() {
  if (game.in_checkmate()) {
    divMessage.html(game.turn() === 'w' ? 'Checkmate. Stockfish wins.' : 'Checkmate. You win.');
  } else if (game.in_draw()) {
    divMessage.html('Game drawn.');
  } else if (game.in_check()) {
    divMessage.html(game.turn() === 'w' ? 'You are in check.' : 'Stockfish is in check.');
  } else {
    divMessage.html('');
  }
}

$(function () {
  divMessage = $('#divMessage');
  var boardElement = document.getElementById('myBoard');
  boardElement.addEventListener('touchstart', HandleTouchStart, { capture: true, passive: false });
  boardElement.addEventListener('touchend', HandleTouchEnd, { capture: true, passive: false });
  document.addEventListener('click', HandleBoardClick, { capture: true });
  document.addEventListener('mousedown', HandleBoardMouseDown, { capture: true });
  boardElement.addEventListener('touchcancel', function () {
    touchInputInProgress = false;
  }, { capture: true });

  $('.dropdown').on("click", (function () {
    if (!gameStarted) $('.dropdown-menu').toggleClass('show');
  }));
  $('#promotionDialog [data-promotion]').on('click', function () {
    ChoosePromotion($(this).data('promotion'));
  });
  $('#promotionDialog').on('keydown', function (event) {
    if (event.key === 'Escape') {
      $('#promotionDialog').prop('hidden', true).removeData('pending-move');
      promotionPending = false;
    }
  });
  ShowEmptyBoard();

  if ('ResizeObserver' in window) {
    var boardResizeObserver = new ResizeObserver(function () {
      if (board) board.resize();
    });
    boardResizeObserver.observe(document.getElementById('myBoard'));
  } else {
    var resizeTimeout;
    $(window).on('resize', function () {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(function () {
        if (board) board.resize();
      }, 100);
    });
  }
});



