using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace MyPortforlioWebsite.Controllers;

[ApiController]
[Route("api/chat")]
public sealed class ChatController(IHttpClientFactory clientFactory, IConfiguration configuration) : ControllerBase
{
    [HttpPost("response")]
    public async Task<IActionResult> GetResponse([FromBody] ChatRequest request, CancellationToken cancellationToken)
    {
        var message = request.Message?.Trim();
        if (string.IsNullOrWhiteSpace(message))
        {
            return BadRequest(new { reply = "Please enter a message." });
        }

        var ollamaUrl = configuration["OLLAMA_URL"]
            ?? Environment.GetEnvironmentVariable("OLLAMA_URL")
            ?? "https://almost-backtrack-drapery.ngrok-free.dev";

        var payload = new
        {
            model = "minimax-m2.7:cloud",
            messages = new[] { new { role = "user", content = message } },
            stream = false
        };

        try
        {
            var client = clientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(30);
            client.DefaultRequestHeaders.TryAddWithoutValidation("ngrok-skip-browser-warning", "true");
            client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "MyPortfolioApp");

            using var response = await client.PostAsJsonAsync(
                $"{ollamaUrl.TrimEnd('/')}/api/chat",
                payload,
                cancellationToken);
            response.EnsureSuccessStatusCode();

            using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
            var reply = document.RootElement
                .GetProperty("message")
                .GetProperty("content")
                .GetString();

            return Ok(new { reply = string.IsNullOrWhiteSpace(reply) ? "No response was returned." : reply });
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new
            {
                reply = "The assistant is temporarily unavailable. Please use the contact page instead."
            });
        }
    }
}

public sealed class ChatRequest
{
    public string? Message { get; init; }
}
