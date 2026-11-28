using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Chess.StockfishPlayer.Web.Models;

namespace Chess.StockfishPlayer.Web.Services
{
    public sealed class OpenAiCommentaryService
    {
        private const int MaximumCommentaryLength = 500;
        private readonly HttpClient httpClient;
        private readonly IConfiguration configuration;
        private readonly ILogger<OpenAiCommentaryService> logger;

        public OpenAiCommentaryService(
            HttpClient httpClient,
            IConfiguration configuration,
            ILogger<OpenAiCommentaryService> logger)
        {
            this.httpClient = httpClient;
            this.configuration = configuration;
            this.logger = logger;
            this.httpClient.BaseAddress = new Uri("https://api.openai.com/v1/");
            this.httpClient.Timeout = TimeSpan.FromSeconds(12);
        }

        public async Task<string?> GenerateAsync(CommentaryRequest request, CancellationToken cancellationToken)
        {
            var apiKey = configuration["OpenAI:ApiKey"] ?? configuration["OPENAI_API_KEY"];
            if (string.IsNullOrWhiteSpace(apiKey))
                return null;

            var model = configuration["OpenAI:Model"] ?? "gpt-5-nano";
            using var message = new HttpRequestMessage(HttpMethod.Post, "responses");
            message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
            message.Content = JsonContent.Create(new
            {
                model,
                instructions = "Write one short, sharp, playful chess commentary quip about the current move and position. Be sarcastic and gently roast the player, not personal traits. If mentioning public chess streamers, keep it light and focused on public chess or streaming styles. Never use slurs, profanity, threats, or personal attacks. Do not invent facts. Return only the commentary sentence, at most 50 words.",
                input = $"Latest move: {Limit(request.Move, 40)}\nPosition evaluation: {Limit(request.Evaluation, 40)}\nGame state: {Limit(request.GameState, 80)}",
                max_output_tokens = 80
            });

            try
            {
                using var response = await httpClient.SendAsync(message, cancellationToken);
                if (!response.IsSuccessStatusCode)
                {
                    logger.LogWarning("OpenAI commentary request returned HTTP {StatusCode}.", (int)response.StatusCode);
                    return null;
                }

                await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
                using var json = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
                var commentary = ExtractOutputText(json.RootElement);
                if (string.IsNullOrWhiteSpace(commentary))
                    return null;

                commentary = commentary.Trim();
                return commentary.Length > MaximumCommentaryLength
                    ? commentary[..MaximumCommentaryLength]
                    : commentary;
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning("OpenAI commentary request timed out.");
                return null;
            }
            catch (HttpRequestException exception)
            {
                logger.LogWarning(exception, "OpenAI commentary request failed.");
                return null;
            }
            catch (JsonException exception)
            {
                logger.LogWarning(exception, "OpenAI commentary response was not valid JSON.");
                return null;
            }
        }

        private static string? ExtractOutputText(JsonElement root)
        {
            if (!root.TryGetProperty("output", out var output) || output.ValueKind != JsonValueKind.Array)
                return null;

            foreach (var item in output.EnumerateArray())
            {
                if (!item.TryGetProperty("content", out var content) || content.ValueKind != JsonValueKind.Array)
                    continue;

                foreach (var part in content.EnumerateArray())
                {
                    if (part.TryGetProperty("type", out var type) && type.GetString() == "output_text" &&
                        part.TryGetProperty("text", out var text) && text.ValueKind == JsonValueKind.String)
                        return text.GetString();
                }
            }

            return null;
        }

        private static string Limit(string? value, int maximumLength)
        {
            if (string.IsNullOrWhiteSpace(value))
                return "Not available";

            var normalized = value.Replace('\r', ' ').Replace('\n', ' ').Trim();
            return normalized.Length > maximumLength ? normalized[..maximumLength] : normalized;
        }
    }
}
