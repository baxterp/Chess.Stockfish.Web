var board;
var userMove = false;
var game = new Chess();
var difficulty = 0;
var gameStarted = false;
var gameStarting = false;
var engineThinking = false;
var touchInputInProgress = false;
var suppressNextBoardClick = false;
var mouseDownSquare = null;
var selectedSquare = null;
var divMessage = null;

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

  const jsonData = {
    difficulty: difficulty.toString()
  };

  fetch('/StartGame', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(jsonData.difficulty)
    })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Unable to start the game.');
      return res.json();
    })
    .then(function () {
      game.reset();
      ClearBestMoveHighlight();
      board = Chessboard('myBoard', {
        draggable: true,
        dropOffBoard: 'snapback',
        onDragStart: onDragStart,
        onDrop: onDrop,
        position: 'start'
      });
      DisableControls();
      divMessage.html('Game started. You are White.');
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

  difficulty = Number(difficultyIN);

  if (difficulty == 0)
    divMessage.html('Difficulty : Easiest - 1350');
  else if (difficulty == 5)
    divMessage.html('Difficulty : Easy');
  else if (difficulty == 10)
    divMessage.html('Difficulty : Medium');
  else if (difficulty == 20)
    divMessage.html('Difficulty : Hardest - 3650');

  $('#dropdownMenuButton').text(difficulty == 0 ? 'Easiest - 1350' : difficulty == 5 ? 'Easy' : difficulty == 10 ? 'Medium' : 'Hardest - 3650');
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

  var move = game.move({
    from: source,
    to: target,
    promotion: 'q' // NOTE: always promote to a queen for example simplicity
  });

  if (move === null)
    return false;

  ClearTouchSelection();
  ClearBestMoveHighlight();

  var newFen = game.fen();
  if (game.game_over()) {
    $('.show-best-move-button').prop('disabled', true);
    UpdateGameStatus();
    return true;
  }

  const jsonData = {
    fenString: newFen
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
        body: JSON.stringify(jsonData.fenString)
    })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Stockfish request failed.');
      return res.json();
    })
    .then(function (data) {
      if (data != null) {
        var moveFrom = data.substring(0, 2);
        var moveTo = data.substring(3, 5);

        var computerMove = game.move({
          from: moveFrom,
          to: moveTo,
          promotion: 'q' // NOTE: always promote to a queen for example simplicity
        });

        if (computerMove === null)
          throw new Error('Stockfish returned an illegal move.');

        board.position(game.fen());
        UpdateGameStatus();
      }
      else {
        if (!game.game_over())
          throw new Error('Stockfish did not return a move.');

        board.position(game.fen());
        UpdateGameStatus();
      }
    })
    .catch(function (error) {
      console.error(error);
      game.undo();
      board.position(game.fen());
      divMessage.html('Could not get a move from Stockfish. Please try again.');
    })
    .finally(function () {
      engineThinking = false;
      $('.show-best-move-button').prop('disabled', game.game_over());
      HideOverlay();
    });

  return true;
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
    body: JSON.stringify(game.fen())
  })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Best-move request failed.');
      return res.json();
    })
    .then(function (data) {
      if (typeof data !== 'string' || data.length < 5) {
        divMessage.html('Stockfish did not return a best move.');
        return;
      }

      var moveFrom = data.substring(0, 2);
      var moveTo = data.substring(3, 5);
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



