namespace Chess.StockfishPlayer.Web.Models
{
    public sealed class EngineMoveRequest
    {
        public string? FenString { get; set; }
        public int Elo { get; set; }
        public bool FullStrength { get; set; }
    }
}
