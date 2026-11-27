using Stockfish.NET;
using Xunit;

namespace Stockfish.NET.Tests
{
    public class StockfishSpecialMoveTests
    {
        [Fact]
        public void IsMoveCorrectAcceptsBothCastlingMoves()
        {
            var stockfish = CreateStockfish();
            stockfish.SetFenPosition("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");

            Assert.True(stockfish.IsMoveCorrect("e1g1"));
            Assert.True(stockfish.IsMoveCorrect("e1c1"));
        }

        [Fact]
        public void IsMoveCorrectAcceptsEnPassantCapture()
        {
            var stockfish = CreateStockfish();
            stockfish.SetFenPosition("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");

            Assert.True(stockfish.IsMoveCorrect("e5d6"));
        }

        [Fact]
        public void IsMoveCorrectAcceptsEachPromotionPiece()
        {
            var stockfish = CreateStockfish();
            stockfish.SetFenPosition("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");

            Assert.True(stockfish.IsMoveCorrect("a7a8q"));
            Assert.True(stockfish.IsMoveCorrect("a7a8r"));
            Assert.True(stockfish.IsMoveCorrect("a7a8b"));
            Assert.True(stockfish.IsMoveCorrect("a7a8n"));
        }

        [Fact]
        public void IsMoveCorrectRejectsCastlingThroughAttackedSquare()
        {
            var stockfish = CreateStockfish();
            stockfish.SetFenPosition("4kr2/8/8/8/8/8/8/4K2R w K - 0 1");

            Assert.False(stockfish.IsMoveCorrect("e1g1"));
        }

        [Fact]
        public void IsMoveCorrectRejectsUnavailableSpecialMovesAndPinnedPieceMoves()
        {
            var stockfish = CreateStockfish();

            stockfish.SetFenPosition("r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1");
            Assert.False(stockfish.IsMoveCorrect("e1g1"));

            stockfish.SetFenPosition("4k3/8/8/3pP3/8/8/8/4K3 w - - 0 1");
            Assert.False(stockfish.IsMoveCorrect("e5d6"));

            stockfish.SetFenPosition("4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1");
            Assert.False(stockfish.IsMoveCorrect("e2f2"));
        }

        private static IStockfish CreateStockfish()
        {
            return new Core.Stockfish(Utils.GetStockfishDir(), depth: 1);
        }
    }
}
