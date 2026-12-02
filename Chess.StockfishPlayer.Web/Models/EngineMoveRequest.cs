namespace Chess.StockfishPlayer.Web.Models
{
    public sealed class EngineMoveRequest
    {
        public string? FenString { get; set; }
        public string Engine { get; set; } = "stockfish";
        public int Elo { get; set; }
        public bool FullStrength { get; set; }
        public int LeelaMoveTimeMs { get; set; } = 1000;
    }
}
