var board;
var userMove = false;
var game = new Chess();
var difficulty = 5;
var gameStarted = false;
var gameStarting = false;
var engineThinking = false;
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
      board = Chessboard('myBoard', {
        draggable: true,
        dropOffBoard: 'snapback',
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

  if (difficulty == 5)
    divMessage.html('Difficulty : Easy');
  else if (difficulty == 10)
    divMessage.html('Difficulty : Medium');
  else if (difficulty == 20)
    divMessage.html('Difficulty : Hard');

  $('#dropdownMenuButton').text(difficulty == 5 ? 'Easy' : difficulty == 10 ? 'Medium' : 'Hard');
}

function onDrop(source, target, piece, newPos, oldPos, orientation) {
  if (!gameStarted || engineThinking)
    return 'snapback';

  if (piece.search(/b/) !== -1) {
    return 'snapback'
  }

  var move = game.move({
    from: source,
    to: target,
    promotion: 'q' // NOTE: always promote to a queen for example simplicity
  })

  console.log('user move');
  console.log(move);

  if (move === null)
    return 'snapback';

  var newFen = game.fen();
  if (game.game_over()) {
    board.position(newFen);
    UpdateGameStatus();
    return;
  }

  const jsonData = {
    fenString: newFen
  };

  engineThinking = true;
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
      HideOverlay();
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



