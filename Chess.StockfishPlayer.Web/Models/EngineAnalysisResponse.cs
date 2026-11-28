namespace Chess.StockfishPlayer.Web.Models
{
    public sealed class EngineAnalysisResponse
    {
        public string? BestMove { get; set; }
        public string? EvaluationType { get; set; }
        public int? EvaluationValue { get; set; }
    }
}
