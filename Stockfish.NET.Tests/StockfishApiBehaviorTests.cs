using Stockfish.NET;
using Stockfish.NET.Models;
using Xunit;

namespace Stockfish.NET.Tests
{
    public class StockfishApiBehaviorTests
    {
        [Fact]
        public void SetPositionWithoutMovesResetsToStartingPosition()
        {
            var stockfish = CreateStockfish();
            stockfish.SetPosition("e2e4");

            stockfish.SetPosition();

            Assert.Equal("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", stockfish.GetFenPosition());
        }

        [Fact]
        public void SetFenPositionPreservesSideCastlingRightsAndMoveCounters()
        {
            var stockfish = CreateStockfish();
            const string fen = "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 17 42";

            stockfish.SetFenPosition(fen);

            Assert.Equal(fen, stockfish.GetFenPosition());
        }

        [Fact]
        public void CustomSettingsAndSkillLevelRemainUsableForSearch()
        {
            var settings = new Settings(threads: 1, multiPV: 2, skillLevel: 5);
            var stockfish = new Core.Stockfish(Utils.GetStockfishDir(), depth: 1, settings: settings);

            Assert.Equal(5, stockfish.SkillLevel);
            stockfish.SkillLevel = 8;
            stockfish.Depth = 1;
            Assert.Equal(8, settings.SkillLevel);

            var move = stockfish.GetBestMove();

            Assert.NotNull(move);
            Assert.True(stockfish.IsMoveCorrect(move));
        }

        [Fact]
        public void ShortTimedSearchReturnsLegalMove()
        {
            var stockfish = CreateStockfish();
            var move = stockfish.GetBestMoveTime(50);

            Assert.NotNull(move);
            Assert.True(stockfish.IsMoveCorrect(move));
        }

        [Fact]
        public void GetBestMoveReturnsNullForStalemate()
        {
            var stockfish = CreateStockfish();
            stockfish.SetFenPosition("1nb1kqn1/pppppppp/8/6r1/5b1K/6r1/8/8 w - - 2 2");

            Assert.Null(stockfish.GetBestMove());
        }

        private static IStockfish CreateStockfish()
        {
            return new Core.Stockfish(Utils.GetStockfishDir(), depth: 1);
        }
    }
}
