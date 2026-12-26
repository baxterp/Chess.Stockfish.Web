using DomainSecrestsStore.Client;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllersWithViews();
builder.Services.AddSingleton<Chess.StockfishPlayer.Web.Helpers.StockfishHelper>();
builder.Services.AddSingleton<Chess.StockfishPlayer.Web.Helpers.LeelaChessHelper>();
builder.Services.AddDomainSecrets(o => builder.Configuration.GetSection("SecretStore").Bind(o));
builder.Services.AddHttpClient<Chess.StockfishPlayer.Web.Services.OpenAiCommentaryService>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();

app.UseRouting();

app.UseAuthorization();

//app.MapControllerRoute(
//    name: "default",
//    pattern: "{controller=Puzzles}/{action=Index}/{id?}");

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
