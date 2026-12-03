using Microsoft.AspNetCore.Mvc;

namespace Chess.StockfishPlayer.Web.Controllers
{
    public class PuzzlesController : Controller
    {
        public IActionResult Index()
        {
            return View();
        }
    }
}
