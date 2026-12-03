var board;
var userMove = false;
var game = new Chess();
var difficulty = 1320;
var fullStrength = false;
var gameStarted = false;
var gameResigned = false;
var gameStarting = false;
var engineThinking = false;
var touchInputInProgress = false;
var suppressNextBoardClick = false;
var mouseDownSquare = null;
var selectedSquare = null;
var divMessage = null;
var promotionPending = false;
var lastEvaluation = null;
var lastCommentaryKey = null;
var commentaryRequestId = 0;
var analysisStreamTimer = null;
var analysisStreamDismissTimer = null;
var playerColor = 'w';
var selectedEngine = 'stockfish';
var leelaMoveTimeMs = 1000;
var leelaDifficultyOptions = [
  { value: '250', label: 'Easiest - 0.25 seconds per move' },
  { value: '500', label: 'Easy - 0.5 seconds per move' },
  { value: '1000', label: 'Medium - 1 second per move' },
  { value: '2000', label: 'Hard - 2 seconds per move' },
  { value: '4000', label: 'Hardest - 4 seconds per move' }
];

function SelectedEngineName() {
  return selectedEngine === 'leela' ? 'Leela Chess Zero' : 'Stockfish';
}

function EngineRequestData() {
  return { engine: selectedEngine, fenString: game.fen(), elo: difficulty, fullStrength: fullStrength, leelaMoveTimeMs: leelaMoveTimeMs };
}

function UpdateDifficultyOptions() {
  var dropdown = $('#dropdownMenu').empty();
  if (selectedEngine === 'leela') {
    leelaDifficultyOptions.forEach(function (option) {
      $('<a>', { class: 'dropdown-item', href: "javascript:ItemSelected('" + option.value + "')", text: option.label }).appendTo(dropdown);
    });
    var selectedOption = leelaDifficultyOptions.find(function (option) { return Number(option.value) === leelaMoveTimeMs; }) || leelaDifficultyOptions[2];
    leelaMoveTimeMs = Number(selectedOption.value);
    $('#dropdownMenuButton').text(selectedOption.label).prop('disabled', false);
    $('#difficultyNote').text('Leela difficulty controls search time per move, not an Elo rating.');
    if (divMessage)
      divMessage.html(selectedOption.label);
    return;
  }

  dropdown.append(
    $('<a>', { class: 'dropdown-item', href: "javascript:ItemSelected('1320')", text: 'Easiest - 1320 Elo' }),
    $('<a>', { class: 'dropdown-item', href: "javascript:ItemSelected('1600')", text: 'Easy - 1600 Elo' }),
    $('<a>', { class: 'dropdown-item', href: "javascript:ItemSelected('2200')", text: 'Medium - 2200 Elo' }),
    $('<a>', { class: 'dropdown-item', href: "javascript:ItemSelected('full')", text: 'Full strength - ~3650' })
  );
  var stockfishLabel = fullStrength ? 'Full strength - ~3650 Elo' : {
    1320: 'Easiest - 1320 Elo',
    1600: 'Easy - 1600 Elo',
    2200: 'Medium - 2200 Elo',
    3190: 'Hardest - 3190 Elo'
  }[difficulty];
  $('#dropdownMenuButton').text(stockfishLabel).prop('disabled', false);
  $('#difficultyNote').text('Elo presets use Stockfish’s UCI limit (1320–3190). Full strength disables that limit; ~3650 Elo is an estimate.');
  if (divMessage)
    divMessage.html('Difficulty: ' + stockfishLabel);
}

function CreateChessboard(position, draggable) {
  var selectedTheme = $('#pieceThemeSelect').val();
  var pieceTheme = selectedTheme === 'neon-noir'
    ? '/lib/ChessGTA/pieces/{piece}.svg'
    : selectedTheme === 'galactic'
      ? '/lib/ChessStarWars/pieces/{piece}.svg'
      : selectedTheme === 'roman'
        ? '/lib/ChessRome/pieces/{piece}.svg'
        : selectedTheme === 'wood'
          ? function (piece) { return '/lib/ChessWood/pieces/' + piece.toLowerCase() + '.png'; }
          : selectedTheme === 'sky'
            ? function (piece) { return '/lib/ChessSky/pieces/' + piece.toLowerCase() + '.png'; }
            : '/lib/chessboard/img/chesspieces/wikipedia/{piece}.png';
  var options = {
    position: position,
    pieceTheme: pieceTheme,
    orientation: playerColor === 'b' ? 'black' : 'white'
  };

  if (draggable) {
    options.draggable = true;
    options.dropOffBoard = 'snapback';
    options.onDragStart = onDragStart;
    options.onDrop = onDrop;
  }

  return Chessboard('myBoard', options);
}

function ShowEmptyBoard() {
  board = CreateChessboard('start', false);
}

function ApplyPieceTheme(recreateBoard) {
  var selectedTheme = $('#pieceThemeSelect').val();
  document.body.classList.toggle('neon-noir-theme', selectedTheme === 'neon-noir');
  document.body.classList.toggle('galactic-theme', selectedTheme === 'galactic');
  document.body.classList.toggle('roman-theme', selectedTheme === 'roman');
  document.body.classList.toggle('wood-theme', selectedTheme === 'wood');
  document.body.classList.toggle('sky-theme', selectedTheme === 'sky');

  if (recreateBoard !== false && board)
    board = CreateChessboard(game.fen(), gameStarted);
}

function ChangePieceTheme() {
  ApplyPieceTheme(true);
}

function PlayerColorName() {
  return playerColor === 'b' ? 'Black' : 'White';
}

function SetDarkMode(enabled) {
  document.body.classList.toggle('dark-mode', enabled);
  $('#themeModeToggle')
    .attr('aria-pressed', enabled.toString())
    .find('span').text(enabled ? 'Light mode' : 'Dark mode');
  $('#themeModeToggle i')
    .toggleClass('fa-moon', !enabled)
    .toggleClass('fa-sun', enabled);
  localStorage.setItem('chessSiteMode', enabled ? 'dark' : 'normal');
}

function HideOverlay() {
  $('#busyOverlay').prop('hidden', true).removeClass('is-visible');
}

function ShowOverlay(message) {
  $('#busyOverlayMessage').text(message);
  $('#busyOverlay').prop('hidden', false).addClass('is-visible');
}

function DisableControls() {
  $('#notStartedOverlay').prop('hidden', true);
  $('#dropdownMenuButton').addClass('disabled').prop('disabled', true);
  $('#engineSelect').prop('disabled', true);
  $('#playerColorSelect').prop('disabled', true);
  $('#btnStart').addClass('disabled');
  $('#btnStart').prop("disabled", true);
  $('#btnResign').prop('disabled', false);
  $('.show-best-move-button').prop('disabled', false);
  gameStarted = true;
}

function StartGame() {
  if (game.game_over() || gameResigned) {
    window.location.reload();
    return;
  }

  if (gameStarting || gameStarted)
    return;

  console.log('Start game');
  playerColor = $('#playerColorSelect').val() || 'w';
  $('#playerColorLabel').text(PlayerColorName());
  gameStarting = true;
  ShowOverlay('Loading...');

  fetch('/StartGame', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ engine: selectedEngine, elo: difficulty, fullStrength: fullStrength, leelaMoveTimeMs: leelaMoveTimeMs })
    })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Unable to start the game.');
      return res.json();
    })
    .then(function () {
      game.reset();
      gameResigned = false;
      ApplyPieceTheme(false);
      UpdateMoveHistory();
      ClearBestMoveHighlight();
      board = CreateChessboard('start', true);
      DisableControls();
      $('#btnRestart, #btnUndo').prop('disabled', false);
      UpdateGameControls();
      divMessage.html(playerColor === 'w' ? 'Game started. You are White.' : 'Game started. ' + SelectedEngineName() + ' is playing White.');
      UpdateSeriousAnalysis();
      if (playerColor === 'b')
        return RequestStockfishMove(false);

      return RefreshEvaluation().finally(function () {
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

  if (selectedEngine === 'leela') {
    leelaMoveTimeMs = Number(difficultyIN);
    var leelaOption = leelaDifficultyOptions.find(function (option) { return Number(option.value) === leelaMoveTimeMs; });
    if (!leelaOption)
      return;
    $('#dropdownMenuButton').text(leelaOption.label);
    divMessage.html(leelaOption.label);
    return;
  }

  fullStrength = difficultyIN === 'full';
  if (!fullStrength)
    difficulty = Number(difficultyIN);

  var labels = {
    1320: 'Easiest - 1320 Elo',
    1600: 'Easy - 1600 Elo',
    2200: 'Medium - 2200 Elo',
    3190: 'Hardest - 3190 Elo'
  };
  var label = fullStrength ? 'Full strength - ~3650 Elo' : labels[difficulty];
  divMessage.html('Difficulty: ' + label);
  $('#dropdownMenuButton').text(label);
}

function onDragStart(source, piece) {
  return !touchInputInProgress &&
    gameStarted &&
    !gameResigned &&
    !engineThinking &&
    game.turn() === playerColor &&
    piece.charAt(0) === playerColor;
}

function onDrop(source, target) {
  if (source !== target)
    suppressNextBoardClick = true;

  if (!TryMakePlayerMove(source, target))
    return 'snapback';
}

function TryMakePlayerMove(source, target) {
  if (!gameStarted || gameResigned || engineThinking || game.turn() !== playerColor)
    return false;

  var piece = game.get(source);
  if (!piece || piece.color !== playerColor)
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
  if (gameResigned)
    return false;

  var move = game.move({ from: source, to: target, promotion: promotion });

  if (move === null)
    return false;

  board.position(game.fen(), false);
  ClearTouchSelection();
  ClearBestMoveHighlight();
  UpdateMoveHistory();
  UpdateGameControls();
  ClearSeriousAnalysisForNextMove();

  if (game.game_over()) {
    $('.show-best-move-button').prop('disabled', true);
    UpdateGameStatus();
    return true;
  }

  RequestStockfishMove(true);

  return true;
}

function RequestStockfishMove(undoPlayerMoveOnFailure) {
  engineThinking = true;
  $('.show-best-move-button').prop('disabled', true);
  ShowOverlay(SelectedEngineName() + ' thinking...');
  return fetch('/MakeMoveWithFEN', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(Object.assign(EngineRequestData(), { moveCount: game.history().length }))
  })
    .then(function (res) {
      if (!res.ok)
        throw new Error(SelectedEngineName() + ' request failed.');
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
          throw new Error(SelectedEngineName() + ' returned an illegal move.');

        board.position(game.fen());
        HighlightStockfishMove(computerMove.from, computerMove.to);
        UpdateMoveHistory();
        UpdateGameControls();
        UpdateGameStatus();
        UpdateSeriousAnalysis();
        return RefreshEvaluation();
      }
      else {
        if (!game.game_over())
          throw new Error(SelectedEngineName() + ' did not return a move.');

        board.position(game.fen());
        UpdateMoveHistory();
        UpdateGameControls();
        UpdateGameStatus();
        UpdateEvaluation(data);
      }
    })
    .catch(function (error) {
      console.error(error);
      if (undoPlayerMoveOnFailure)
        game.undo();
      board.position(game.fen());
      UpdateMoveHistory();
      UpdateGameControls();
      divMessage.html('Could not get a move from ' + SelectedEngineName() + '. Please try again.');
      UpdateSeriousAnalysis();
    })
    .finally(function () {
      engineThinking = false;
      $('.show-best-move-button').prop('disabled', game.game_over());
      UpdateGameControls();
      HideOverlay();
    });

}

function RestartGame() {
  if (!gameStarted || engineThinking || gameStarting)
    return;

  $('#gameResultDialog').prop('hidden', true);
  engineThinking = true;
  game.reset();
  gameResigned = false;
  $('#btnResign').prop('disabled', false);
  board.position('start');
  ClearTouchSelection();
  ClearBestMoveHighlight();
  $('#promotionDialog').prop('hidden', true);
  UpdateMoveHistory();
  UpdateGameControls();
  $('.show-best-move-button').prop('disabled', false);
  divMessage.html(playerColor === 'w' ? 'Game restarted. You are White.' : 'Game restarted. ' + SelectedEngineName() + ' is playing White.');
  lastEvaluation = null;
  UpdateSeriousAnalysis();
  if (playerColor === 'b') {
    RequestStockfishMove(false);
    return;
  }
  RefreshEvaluation().finally(function () { engineThinking = false; });
}

function UndoTurn() {
  if (!gameStarted || gameResigned || engineThinking || game.history().length === 0)
    return;

  engineThinking = true;
  game.undo();
  if (game.turn() !== playerColor && game.history().length > 0)
    game.undo();

  board.position(game.fen());
  ClearTouchSelection();
  ClearBestMoveHighlight();
  UpdateMoveHistory();
  UpdateGameControls();
  $('.show-best-move-button').prop('disabled', false);
  divMessage.html('Turn undone. You are ' + PlayerColorName() + '.');
  UpdateSeriousAnalysis();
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
  var minimumUndoMoves = playerColor === 'b' ? 2 : 1;
  $('#btnUndo').prop('disabled', gameResigned || engineThinking || game.history().length < minimumUndoMoves);
  $('#btnResign').prop('disabled', !gameStarted || gameResigned || game.game_over());
}

function ResignGame() {
  if (!gameStarted || gameResigned || game.game_over() || engineThinking)
    return;

  gameResigned = true;
  engineThinking = false;
  $('#btnResign').prop('disabled', true);
  $('#btnUndo').prop('disabled', true);
  $('.show-best-move-button').prop('disabled', true);
  $('#promotionDialog').prop('hidden', true).removeData('pending-move');
  promotionPending = false;
  HideOverlay();
  UpdateGameStatus();
}

function ChoosePromotion(piece) {
  var pendingMove = $('#promotionDialog').data('pending-move');
  if (!pendingMove)
    return;

  $('#promotionDialog').prop('hidden', true).removeData('pending-move');
  promotionPending = false;
  CompletePlayerMove(pendingMove.from, pendingMove.to, piece);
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
  if (!gameStarted || engineThinking || game.turn() !== playerColor)
    return;

  var piece = game.get(square);
  if (selectedSquare === null) {
    if (piece && piece.color === playerColor)
      SelectTouchSquare(square);
    return;
  }

  if (square === selectedSquare) {
    ClearTouchSelection();
    return;
  }

  if (piece && piece.color === playerColor) {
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
  if (!gameStarted || gameResigned || engineThinking || game.turn() !== playerColor || game.game_over())
    return;

  ClearTouchSelection();
  ClearBestMoveHighlight();
  engineThinking = true;
  $('.show-best-move-button').prop('disabled', true);
  ShowOverlay(SelectedEngineName() + ' is finding the best move...');

  fetch('/ShowBestMove', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(EngineRequestData())
  })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Best-move request failed.');
      return res.json();
    })
    .then(function (data) {
      if (!data || typeof data.bestMove !== 'string' || data.bestMove.length < 5) {
        divMessage.html(SelectedEngineName() + ' did not return a best move.');
        return;
      }

      UpdateEvaluation(data);
      var moveFrom = data.bestMove.substring(0, 2);
      var moveTo = data.bestMove.substring(3, 5);
      var isLegalMove = game.moves({ square: moveFrom, verbose: true })
        .some(function (move) { return move.to === moveTo; });

      if (!isLegalMove)
        throw new Error(SelectedEngineName() + ' returned an illegal move.');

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

function MakeBestMove() {
  if (!gameStarted || gameResigned || engineThinking || game.turn() !== playerColor || game.game_over())
    return;

  ClearTouchSelection();
  ClearBestMoveHighlight();
  engineThinking = true;
  $('.show-best-move-button').prop('disabled', true);
  ShowOverlay(SelectedEngineName() + ' is making the best move...');

  fetch('/ShowBestMove', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(EngineRequestData())
  })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Best-move request failed.');
      return res.json();
    })
    .then(function (data) {
      if (!data || typeof data.bestMove !== 'string' || data.bestMove.length < 5)
        throw new Error(SelectedEngineName() + ' did not return a best move.');

      var moveFrom = data.bestMove.substring(0, 2);
      var moveTo = data.bestMove.substring(3, 5);
      var promotion = data.bestMove.length > 5 ? data.bestMove.substring(5, 6).toLowerCase() : 'q';
      var isLegalMove = game.moves({ square: moveFrom, verbose: true })
        .some(function (move) { return move.to === moveTo && (!move.promotion || move.promotion === promotion); });
      if (!isLegalMove)
        throw new Error(SelectedEngineName() + ' returned an illegal move.');

      var move = game.move({ from: moveFrom, to: moveTo, promotion: promotion });
      if (!move)
        throw new Error(SelectedEngineName() + ' returned an invalid move.');

      board.position(game.fen(), false);
      UpdateEvaluation(data);
      UpdateMoveHistory();
      UpdateGameControls();
      UpdateGameStatus();
      UpdateSeriousAnalysis();
      if (!game.game_over())
        return RequestStockfishMove(false);
    })
    .catch(function (error) {
      console.error(error);
      divMessage.html('Could not make the best move. Please try again.');
    })
    .finally(function () {
      engineThinking = false;
      $('.show-best-move-button').prop('disabled', game.game_over());
      UpdateGameControls();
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
    body: JSON.stringify(EngineRequestData())
  })
    .then(function (res) {
      if (!res.ok) throw new Error('Evaluation request failed.');
      return res.json();
    })
    .then(UpdateEvaluation)
    .catch(function (error) { console.error(error); });
}

function UpdateEvaluation(result) {
  lastEvaluation = result && typeof result.evaluationValue === 'number' && result.evaluationType
    ? { type: result.evaluationType, value: result.evaluationValue }
    : null;

  if (!result || typeof result.evaluationValue !== 'number' || !result.evaluationType) {
    $('#evaluationLabel').text('--');
    $('#evaluationFill').css('--evaluation-percent', '50%');
    $('#evaluationBar').attr('aria-valuenow', '50');
    UpdateSeriousAnalysis();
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
  $('#evaluationFill').css('--evaluation-percent', whitePercent + '%');
  $('#evaluationBar').attr('aria-valuenow', whitePercent.toFixed(0));
  UpdateSeriousAnalysis();
}

function UpdateSeriousAnalysis() {
  if (!$('#seriousAnalysisToggle').prop('checked'))
    return;

  if (game.history().length < 4) {
    commentaryRequestId++;
    lastCommentaryKey = null;
    $('#seriousAnalysisText').val('');
    ClearAnalysisStream();
    ResizeSeriousAnalysis();
    return;
  }

  var currentFen = game.fen();
  var evaluationKey = lastEvaluation ? lastEvaluation.type + ':' + lastEvaluation.value : 'unknown';
  var commentaryKey = currentFen + '|' + evaluationKey + '|' + $('#addSarcasmToggle').prop('checked');
  if (commentaryKey === lastCommentaryKey)
    return;

  lastCommentaryKey = commentaryKey;
  $('#seriousAnalysisText').val('');
  ClearAnalysisStream();
  RequestAiCommentary(currentFen, commentaryKey);
}

function ClearAnalysisStream() {
  if (analysisStreamTimer !== null) {
    clearTimeout(analysisStreamTimer);
    analysisStreamTimer = null;
  }
  if (analysisStreamDismissTimer !== null) {
    clearTimeout(analysisStreamDismissTimer);
    analysisStreamDismissTimer = null;
  }
  $('#analysisStreamOverlay').prop('hidden', true);
  $('#analysisStreamText').text('');
}

function StreamAnalysisText(text) {
  ClearAnalysisStream();
  if (!text || !$('#seriousAnalysisToggle').prop('checked') || !$('#analysisOverlayToggle').prop('checked'))
    return;

  var overlay = document.getElementById('analysisStreamOverlay');
  var output = document.getElementById('analysisStreamText');
  var index = 0;
  function dismissAfterMessage() {
    analysisStreamDismissTimer = setTimeout(function () {
      overlay.hidden = true;
      analysisStreamDismissTimer = null;
    }, 3000);
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    overlay.hidden = false;
    output.textContent = text;
    dismissAfterMessage();
    return;
  }
  overlay.hidden = false;

  function typeNextCharacter() {
    if (index >= text.length) {
      analysisStreamTimer = null;
      dismissAfterMessage();
      return;
    }

    output.textContent += text.charAt(index++);
    analysisStreamTimer = setTimeout(typeNextCharacter, 28);
  }

  typeNextCharacter();
}

function ClearSeriousAnalysisForNextMove() {
  ClearAnalysisStream();
  if ($('#seriousAnalysisToggle').prop('checked')) {
    commentaryRequestId++;
    lastCommentaryKey = null;
    $('#seriousAnalysisText').val('');
    ClearAnalysisStream();
    ResizeSeriousAnalysis();
  }
}

function RequestAiCommentary(fen, commentaryKey) {
  var requestId = ++commentaryRequestId;
  var moves = game.history({ verbose: true });
  var lastMove = moves.length ? moves[moves.length - 1].san : 'Game start';
  var evaluation = lastEvaluation
    ? lastEvaluation.type === 'mate'
      ? 'White perspective: mate in ' + lastEvaluation.value
      : 'White perspective: ' + (lastEvaluation.value / 100).toFixed(2) + ' pawns'
    : 'Not yet available';
  var gameState = game.in_checkmate()
    ? 'Checkmate'
    : game.in_draw()
      ? 'Draw'
      : game.in_check()
        ? 'Check; ' + (game.turn() === 'w' ? 'White' : 'Black') + ' to move'
        : (game.turn() === 'w' ? 'White' : 'Black') + ' to move';

  fetch('/GenerateCommentary', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      move: lastMove,
      evaluation: evaluation,
      gameState: gameState,
      addSarcasm: $('#addSarcasmToggle').prop('checked')
    })
  })
    .then(function (res) {
      if (!res.ok)
        throw new Error('Commentary request failed.');
      return res.json();
    })
    .then(function (result) {
      if (requestId !== commentaryRequestId || fen !== game.fen() ||
          commentaryKey !== lastCommentaryKey || !$('#seriousAnalysisToggle').prop('checked'))
        return;

      if (result && typeof result.commentary === 'string' && result.commentary.trim()) {
        var commentary = result.commentary.trim();
        $('#seriousAnalysisText').val(commentary);
        StreamAnalysisText(commentary);
        ResizeSeriousAnalysis();
      } else {
        var emptyResponse = 'ChatGPT did not return a commentary response.';
        $('#seriousAnalysisText').val(emptyResponse);
        StreamAnalysisText(emptyResponse);
      }
    })
    .catch(function () {
      if (requestId === commentaryRequestId && fen === game.fen() && commentaryKey === lastCommentaryKey)
        $('#seriousAnalysisText').val('ChatGPT commentary is unavailable right now.');
      ResizeSeriousAnalysis();
    });
}

function ResizeSeriousAnalysis() {
  var textarea = document.getElementById('seriousAnalysisText');
  if (!textarea || textarea.hidden)
    return;

  textarea.style.height = 'auto';
  var maxHeight = parseFloat(window.getComputedStyle(textarea).maxHeight);
  var height = Math.min(textarea.scrollHeight, maxHeight);
  textarea.style.height = height + 'px';
  textarea.style.overflowY = textarea.scrollHeight > maxHeight ? 'auto' : 'hidden';
}

function ClearBestMoveHighlight() {
  document.querySelectorAll('#myBoard .best-move-source, #myBoard .best-move-destination, #myBoard .stockfish-move-source, #myBoard .stockfish-move-destination')
    .forEach(function (square) {
      square.classList.remove('best-move-source', 'best-move-destination', 'stockfish-move-source', 'stockfish-move-destination');
    });
}

function HighlightStockfishMove(source, destination) {
  ClearBestMoveHighlight();
  var sourceSquare = document.querySelector('#myBoard .square-' + source);
  var destinationSquare = document.querySelector('#myBoard .square-' + destination);
  if (sourceSquare)
    sourceSquare.classList.add('stockfish-move-source');
  if (destinationSquare)
    destinationSquare.classList.add('stockfish-move-destination');
}

function ClearTouchSelection() {
  selectedSquare = null;
  document.querySelectorAll('#myBoard .touch-selected, #myBoard .touch-legal-move, #myBoard .touch-legal-capture')
    .forEach(function (square) {
      square.classList.remove('touch-selected', 'touch-legal-move', 'touch-legal-capture');
    });
}

function ShowGameResult() {
  var title;
  var reason;

  if (gameResigned) {
    title = 'Defeat';
    reason = (playerColor === 'w' ? 'Black' : 'White') + ' wins by resignation.';
  } else if (game.in_checkmate()) {
    var winner = game.turn() === 'w' ? 'Black' : 'White';
    var playerWon = game.turn() !== playerColor;
    title = playerWon ? 'Victory' : 'Defeat';
    reason = winner + ' wins by checkmate.';
  } else {
    title = 'Draw';
    if (game.in_stalemate())
      reason = 'The player to move has no legal moves and is not in check, so the game is a stalemate.';
    else if (game.in_threefold_repetition())
      reason = 'The same position occurred three times, so the game is drawn by repetition.';
    else if (game.insufficient_material())
      reason = 'Neither side has enough material left to force checkmate.';
    else if (parseInt(game.fen().split(' ')[4], 10) >= 100)
      reason = 'No pawn move or capture occurred in the last fifty moves by each side.';
    else
      reason = 'The game ended in a draw under the rules of chess.';
  }

  $('#gameResultTitle').text(title);
  $('#gameResultReason').text(reason);
  $('#postGameAnalysisStatus').text('Review the game move by move with ' + SelectedEngineName() + '.');
  $('#postGameAnalysisSummary').empty();
  $('#postGameAnalysisMoves').empty();
  $('#analyzeGameButton').prop('disabled', false).text('Analyze game');
  $('#btnStart').removeClass('disabled').prop('disabled', false).find('span').text('Restart game');
  $('#gameResultDialog').prop('hidden', false);
  $('#dismissGameResult').trigger('focus');
}

function AnalyzeCompletedGame() {
  var moves = game.history({ verbose: true });
  if (!moves.length)
    return;

  var replay = new Chess();
  moves = moves.map(function (move) {
    var before = replay.fen();
    replay.move({ from: move.from, to: move.to, promotion: move.promotion });
    return Object.assign({}, move, { before: before });
  });

  var analysisResults = [];
  var moveIndex = 0;
  var button = $('#analyzeGameButton');
  button.prop('disabled', true).text('Analyzing...');
  $('#postGameAnalysisSummary').empty();
  $('#postGameAnalysisMoves').empty();

  function analyzeNextMove() {
    if (moveIndex >= moves.length) {
      var missedBestMoves = analysisResults.filter(function (result) { return !result.wasBest; }).length;
      $('#postGameAnalysisStatus').text('Review complete using ' + SelectedEngineName() + '.');
      $('#postGameAnalysisSummary').text(
        analysisResults.length + ' moves reviewed. ' +
        (analysisResults.length - missedBestMoves) + ' matched the engine’s top choice; ' +
        missedBestMoves + ' had a different top choice.'
      );
      button.prop('disabled', false).text('Analyze again');
      return;
    }

    var move = moves[moveIndex];
    $('#postGameAnalysisStatus').text('Analyzing move ' + (moveIndex + 1) + ' of ' + moves.length + ' with ' + SelectedEngineName() + '...');
    var request = Object.assign({}, EngineRequestData(), { fenString: move.before });
    fetch('/EvaluatePosition', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    })
      .then(function (response) {
        if (!response.ok)
          return response.text().then(function (message) {
            throw new Error(message || 'Analysis request failed (HTTP ' + response.status + ').');
          });
        return response.json();
      })
      .then(function (result) {
        var bestMove = result && typeof result.bestMove === 'string'
          ? result.bestMove.replace('-', '').toLowerCase()
          : '';
        var playedMove = (move.from + move.to + (move.promotion || '')).toLowerCase();
        var wasBest = bestMove === playedMove;
        analysisResults.push({ wasBest: wasBest });
        var text = (moveIndex % 2 === 0 ? Math.floor(moveIndex / 2) + 1 + '. White: ' : Math.floor(moveIndex / 2) + 1 + '. Black: ') +
          move.san + (wasBest ? ' — engine’s top move' : bestMove ? ' — engine preferred ' + bestMove.substring(0, 2) + ' to ' + bestMove.substring(2, 4) : ' — no best move returned');
        $('#postGameAnalysisMoves').append($('<li>').text(text));
        moveIndex++;
        analyzeNextMove();
      })
      .catch(function (error) {
        console.error(error);
        $('#postGameAnalysisStatus').text('Analysis failed on move ' + (moveIndex + 1) + ': ' + error.message + ' You can try again.');
        button.prop('disabled', false).text('Try again');
      });
  }

  analyzeNextMove();
}

function DismissGameResult() {
  $('#gameResultDialog').prop('hidden', true);
  $('#btnRestart').trigger('focus');
}

function UpdateGameStatus() {
  if (gameResigned) {
    divMessage.html('You resigned. ' + SelectedEngineName() + ' wins.');
  } else if (game.in_checkmate()) {
    divMessage.html(game.turn() === playerColor ? 'Checkmate. ' + SelectedEngineName() + ' wins.' : 'Checkmate. You win.');
  } else if (game.in_draw()) {
    divMessage.html('Game drawn.');
  } else if (game.in_check()) {
    divMessage.html(game.turn() === playerColor ? 'You are in check.' : SelectedEngineName() + ' is in check.');
  } else {
    divMessage.html('');
  }
  if (game.game_over() || gameResigned)
    ShowGameResult();
  UpdateSeriousAnalysis();
}

$(function () {
  if (document.getElementById('puzzleStatus'))
    return;

  divMessage = $('#divMessage');
  SetDarkMode(localStorage.getItem('chessSiteMode') !== 'normal');
  $('#themeModeToggle').on('click', function () {
    SetDarkMode(!document.body.classList.contains('dark-mode'));
  });
  $('#dismissGameResult').on('click', DismissGameResult);
  $('#analyzeGameButton').on('click', AnalyzeCompletedGame);
  $('#gameResultDialog').on('keydown', function (event) {
    if (event.key === 'Escape')
      DismissGameResult();
  });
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
  $('#seriousAnalysisToggle').on('change', function () {
    $('#seriousAnalysisText').prop('hidden', !this.checked || $('#analysisOverlayToggle').prop('checked'));
    if (!this.checked) {
      commentaryRequestId++;
      lastCommentaryKey = null;
      ClearAnalysisStream();
    }
    if (this.checked)
      UpdateSeriousAnalysis();
  });
  $('#analysisOverlayToggle').on('change', function () {
    $('#seriousAnalysisText').prop('hidden', !$('#seriousAnalysisToggle').prop('checked') || this.checked);
    if (!this.checked) {
      ClearAnalysisStream();
      return;
    }

    var existingAnalysis = $('#seriousAnalysisText').val();
    if ($('#seriousAnalysisToggle').prop('checked') && existingAnalysis)
      StreamAnalysisText(existingAnalysis);
  });
  $('#addSarcasmToggle').on('change', function () {
    if ($('#seriousAnalysisToggle').prop('checked')) {
      lastCommentaryKey = null;
      UpdateSeriousAnalysis();
    }
  });
  $('#dismissAnalysisStream').on('click', ClearAnalysisStream);
  $('#seriousAnalysisText').prop('hidden', !$('#seriousAnalysisToggle').prop('checked') || $('#analysisOverlayToggle').prop('checked'));
  $('#promotionDialog').on('keydown', function (event) {
    if (event.key === 'Escape') {
      $('#promotionDialog').prop('hidden', true).removeData('pending-move');
      promotionPending = false;
    }
  });
  $('#pieceThemeSelect').on('change', ChangePieceTheme);
  $('#playerColorSelect').on('change', function () {
    playerColor = this.value;
    $('#playerColorLabel').text(PlayerColorName());
    if (board)
      board = CreateChessboard(game.fen(), gameStarted);
  });
  $('#engineSelect').on('change', function () {
    selectedEngine = this.value;
    UpdateDifficultyOptions();
  });
  UpdateDifficultyOptions();
  ApplyPieceTheme(false);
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



