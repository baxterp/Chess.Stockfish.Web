namespace Chess.StockfishPlayer.Web.Models
{
    public sealed class CommentaryRequest
    {
        public string? Move { get; set; }
        public string? Evaluation { get; set; }
        public string? GameState { get; set; }
        public bool AddSarcasm { get; set; }
    }
}
