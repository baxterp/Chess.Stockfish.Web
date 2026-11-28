namespace Stockfish.NET.Models
{
    public class UciSearchResult
    {
        public string BestMove { get; set; }
        public Evaluation Evaluation { get; set; }

        public UciSearchResult(string bestMove, Evaluation evaluation)
        {
            BestMove = bestMove;
            Evaluation = evaluation;
        }
    }
}
