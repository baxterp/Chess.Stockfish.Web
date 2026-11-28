using Stockfish.NET;
using Stockfish.NET.Core;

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

        public Task<string?> MakeMoveWithFEN(string fenString, int elo, bool fullStrength = false)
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
                var bestMove = stockfish.GetBestMove();

                if (string.IsNullOrWhiteSpace(bestMove) || bestMove.Length < 4)
                {
                    return Task.FromResult<string?>(null);
                }

                var formattedMove = $"{bestMove[..2]}-{bestMove.Substring(2, 2)}{(bestMove.Length > 4 ? bestMove[4] : string.Empty)}";
                return Task.FromResult<string?>(formattedMove);
            }
        }

        public void Dispose()
        {
            stockfish.Dispose();
        }
    }
}
