using Stockfish.NET;
using Stockfish.NET.Core;

namespace Chess.StockfishPlayer.Web.Helpers
{
    public sealed class StockfishHelper : IDisposable
    {
        private readonly object syncRoot = new();
        private readonly IStockfish stockfish;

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

        public Task StartGame(int difficulty)
        {
            if (difficulty is < 0 or > 20)
            {
                throw new ArgumentOutOfRangeException(nameof(difficulty), "Difficulty must be from 0 to 20.");
            }

            lock (syncRoot)
            {
                stockfish.SkillLevel = difficulty;
            }

            return Task.CompletedTask;
        }

        public Task<string?> MakeMoveWithFEN(string fenString)
        {
            ArgumentException.ThrowIfNullOrWhiteSpace(fenString);

            lock (syncRoot)
            {
                stockfish.SetFenPosition(fenString);
                var bestMove = stockfish.GetBestMove();

                if (string.IsNullOrWhiteSpace(bestMove) || bestMove.Length < 4)
                {
                    return Task.FromResult<string?>(null);
                }

                var formattedMove = $"{bestMove[..2]}-{bestMove.Substring(2, 2)}";
                return Task.FromResult<string?>(formattedMove);
            }
        }

        public void Dispose()
        {
            if (stockfish is IDisposable disposable)
            {
                disposable.Dispose();
            }
        }
    }
}
