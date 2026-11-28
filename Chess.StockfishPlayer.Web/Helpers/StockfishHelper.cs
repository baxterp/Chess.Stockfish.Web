using Stockfish.NET;
using Stockfish.NET.Core;
using Chess.StockfishPlayer.Web.Models;

namespace Chess.StockfishPlayer.Web.Helpers
{
    public sealed class StockfishHelper : IDisposable
    {
        private readonly object syncRoot = new();
        private readonly Stockfish.NET.Core.Stockfish stockfish;

        public StockfishHelper()
        {
            var enginePath = Path.Combine(
                AppContext.BaseDirectory,
                "BinaryFiles",
                "stockfish-windows-x86-64-universal.exe");

            if (!File.Exists(enginePath))
            {
                throw new FileNotFoundException("The bundled Stockfish engine could not be found.", enginePath);
            }

            stockfish = new Stockfish.NET.Core.Stockfish(enginePath, depth: 2);
        }

        public static bool IsSupportedElo(int elo)
        {
            return elo >= Stockfish.NET.Core.Stockfish.MinimumUciElo && elo <= Stockfish.NET.Core.Stockfish.MaximumUciElo;
        }

        public Task<EngineAnalysisResponse> MakeMoveWithFEN(string fenString, int elo, bool fullStrength = false)
        {
            ArgumentException.ThrowIfNullOrWhiteSpace(fenString);
            if (!fullStrength && !IsSupportedElo(elo))
                throw new ArgumentOutOfRangeException(nameof(elo));

            lock (syncRoot)
            {
                if (fullStrength)
                    stockfish.SetFullStrength();
                else
                    stockfish.SetUciElo(elo);
                stockfish.SetFenPosition(fenString);
                var searchResult = stockfish.GetBestMoveWithEvaluation();

                var bestMove = searchResult.BestMove;
                var formattedMove = string.IsNullOrWhiteSpace(bestMove) || bestMove.Length < 4
                    ? null
                    : $"{bestMove[..2]}-{bestMove.Substring(2, 2)}{(bestMove.Length > 4 ? bestMove[4] : string.Empty)}";
                var evaluationValue = searchResult.Evaluation?.Value;
                if (evaluationValue.HasValue && fenString.Split(' ')[1] == "b")
                    evaluationValue = -evaluationValue.Value;

                return Task.FromResult(new EngineAnalysisResponse
                {
                    BestMove = formattedMove,
                    EvaluationType = searchResult.Evaluation?.Type,
                    EvaluationValue = evaluationValue
                });
            }
        }

        public void Dispose()
        {
            stockfish.Dispose();
        }
    }
}
