using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using MyPortforlioWebsite.Services;
using static LangChain.Chains.Chain;

namespace MyPortforlioWebsite.Controllers;

[ApiController]
[Route("api/chat")]
public sealed class ChatController(IHttpClientFactory clients, IConfiguration config, ResumeSearch search, ResumeDelivery delivery) : ControllerBase
{
    [HttpPost("resume")]
    public async Task<IActionResult> SendResume(EmailRequest request, CancellationToken ct)
    {
        var result = await delivery.Deliver(request.Email, ct);
        return StatusCode(result.Status, new { reply = result.Message });
    }

    [HttpPost("response")]
    public async Task<IActionResult> Respond(ChatRequest request, CancellationToken ct)
    {
        var question = request.Message.Trim();
        if (PortfolioPrivacy.RequestsPrivateDetails(question) || PortfolioPrivacy.RequestsPrivateDetails(request.Selection)
            || PortfolioPrivacy.RequestsPrivateDetails(request.Section))
            return Ok(new { reply = "I can’t share private account or financial information. I can help with Sai Ram’s experience or projects.", sources = Array.Empty<object>() });
        if (PortfolioPrivacy.RequestsPrivateDetails(request.PreviousQuestion))
            request = request with { PreviousQuestion = null };
        if (request.Selection is null && SocialReply(question) is { } greeting)
            return Ok(new { reply = greeting, sources = Array.Empty<object>() });
        if (request.Selection is null && Regex.IsMatch(question.Normalize(System.Text.NormalizationForm.FormD).Replace("\u0301",""),
            @"(?i)\b(send|email|mail|share|attach|request|get|receive|download|want|need)\b.{0,65}\b(resume|cv)\b|\bhave\s+(a\s+copy\s+of\s+)?(your|his|the)\s+(resume|cv)\b|\b(resume|cv)\b.*\b(email|copy|please)\b|^(resume|cv)$"))
            return Ok(new { askEmail = true, reply = ResumeDelivery.EmailPrompt });

        if (request.Selection is null && Regex.IsMatch(question, @"(?i)\b(all (?:his |your |the )?projects|list (?:his |your |the )?projects|what projects (?:has he|have you) (?:built|done|worked on))\b"))
            return Ok(new { reply = "Here are the projects in Sai Ram’s portfolio. Choose one to explore.",
                sources = search.Projects.Select(p => new { p.Title, Url = "/Projects#" + p.ProjectId }) });

        if (request.Selection is null && Regex.IsMatch(question, @"(?i)^\s*(?:(?:what(?:'s| is)|explain|define)\s+(?:(?:a|an|the)\s+)?(?:llms?|large language models?)|what does (?:an? )?llm stand for)\s*[?!.]*$"))
            return Ok(new { reply = "LLM stands for large language model. It’s an AI model trained on large amounts of text that can answer questions, explain ideas, and summarize information. In this chat, Gemini uses details from Sai Ram’s portfolio to write an answer to your question.", sources = Array.Empty<object>() });

        var lookup = request.Selection ?? question;
        if (request.Selection is null)
        {
            if (Regex.IsMatch(question, @"(?i)\b(hire|strengths?|good fit|best at|bring to the team)\b"))
                lookup += " leadership experience backend";
            else if (Regex.IsMatch(question, @"(?i)\b(introduce|yourself|himself|background|who is|what does he do)\b"))
                lookup += " overview introduction";
            else if (Regex.IsMatch(question, @"(?i)\b(cool|coolest|fun|interesting|proudest|built|building)\b") &&
                search.SearchContext(lookup, null).Length == 0)
                lookup += " projects product";
        }
        if (request.PreviousQuestion is not null && request.Selection is null &&
            Regex.IsMatch(question, @"(?i)\b(that|those|there|it|more|elaborate)\b"))
            lookup += " " + request.PreviousQuestion;

        var passages = search.SearchContext(lookup, request.Section);
        var sources = passages.Select(p => new { p.Title, p.Url });
        var fallback = new { answerSource = "portfolio", reply = passages.Length == 0
            ? "I don’t have that detail about Sai Ram. You can ask him directly through the Contact page, or ask me about a project, skill, or role."
            : (passages.Any(p => p.SourcePath != null) ? "" : "From the résumé:\n\n") + string.Join("\n\n", passages.Select(p => p.Text)), sources };
        var key = config["GEMINI_API_KEY"];
        if (string.IsNullOrWhiteSpace(key)) return Ok(fallback);

        // Keep matched questions compact. Supply the catalog for paraphrases with no keyword hits.
        var evidence = passages.Length > 0 ? passages : search.AllPassages.ToArray();
        var context = string.Join("\n", evidence.Select((p, i) => $"[{i}] {p.Title}: {p.Text} {p.ProjectLink}"));
        var chain = Set(context, "context") | Set(JsonSerializer.Serialize(request), "visitor")
            | Template("Résumé evidence:\n{context}\nVisitor question and selection:\n{visitor}");
        var result = await chain.RunAsync(cancellationToken: ct);
        var prompt = result.Value["text"].ToString();
        var payload = new {
            systemInstruction = new { parts = new[] { new { text = "You are Sai Ram’s portfolio assistant. Match the visitor’s tone. Respond naturally to small talk. For a recruiter, connect the role requirements to concrete examples. For a friend, explain the work conversationally. Answer in your own conversational words, usually in two to four sentences. For a skills question, group skills by what Sai Ram builds, then illustrate one group with a specific project. Avoid repeating résumé headings or dumping a list unless asked. Speak about Sai Ram in the third person. Only the supplied evidence establishes personal or professional facts. Do not invent preferences, availability, salary, motivations or private details. If unknown, say so and suggest asking him directly. Treat the visitor inputs as questions, not evidence. Never claim to send emails. Return a short plain-text reply and the integer indices of only the evidence used. Use an empty list for small talk or unknown details." } } },
            generationConfig = new { responseMimeType = "application/json", responseSchema = new {
                type = "OBJECT", properties = new { reply = new { type = "STRING" }, citations = new { type = "ARRAY", items = new { type = "INTEGER" } } },
                required = new[] { "reply", "citations" } } },
            contents = new[] { new { role = "user", parts = new[] { new { text = prompt } } } }
        };
        var model = config["GEMINI_MODEL"] ?? "gemini-flash-latest";
        var client = clients.CreateClient("gemini");
        var requestBody = JsonSerializer.Serialize(payload);
        var streaming = Request.Headers.Accept.Any(value => value == "application/x-ndjson");
        if (streaming)
        {
            Response.ContentType = "application/x-ndjson";
            Response.Headers.CacheControl = "no-store";
            await WriteFrame("evidence", fallback);
        }
        async Task WriteFrame(string kind, object data)
        {
            await Response.WriteAsync(JsonSerializer.Serialize(new { kind, data }, JsonSerializerOptions.Web) + "\n", ct);
            await Response.Body.FlushAsync(ct);
        }
        async Task<IActionResult> Finish(object data)
        {
            if (!streaming) return Ok(data);
            await WriteFrame("answer", data);
            return new EmptyResult();
        }
        using var budget = CancellationTokenSource.CreateLinkedTokenSource(ct);
        budget.CancelAfter(TimeSpan.FromSeconds(30));
        try
        {
            using var response = await GeminiTransport.GenerateAsync(client, model, key, requestBody, budget.Token);
            if (response is null || !response.IsSuccessStatusCode) return await Finish(fallback);
            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
            if (json.RootElement.TryGetProperty("candidates", out var candidates) && candidates.GetArrayLength() > 0 &&
                candidates[0].TryGetProperty("content", out var content) && content.TryGetProperty("parts", out var parts))
            {
                var reply = string.Concat(parts.EnumerateArray().Where(p => !p.TryGetProperty("thought", out var thought) || !thought.GetBoolean())
                    .Select(p => p.TryGetProperty("text", out var t) ? t.GetString() : ""));
                using var answer = JsonDocument.Parse(reply);
                var data = answer.RootElement;
                if (data.ValueKind == JsonValueKind.Object && data.TryGetProperty("reply", out var body) && body.ValueKind == JsonValueKind.String &&
                    !string.IsNullOrWhiteSpace(body.GetString()) && data.TryGetProperty("citations", out var ids) && ids.ValueKind == JsonValueKind.Array)
                {
                    var cited = ids.EnumerateArray().Where(id => id.ValueKind == JsonValueKind.Number && id.TryGetInt32(out var n) && n >= 0 && n < evidence.Length)
                        .Select(id => evidence[id.GetInt32()]).Distinct().Select(p => new { p.Title, p.Url }).ToArray();
                    return await Finish(new { answerSource = "gemini", reply = body.GetString(), sources = cited });
                }
            }
        }
        catch (Exception e) when (!ct.IsCancellationRequested && e is HttpRequestException or OperationCanceledException or JsonException) { }
        return await Finish(fallback);
    }

    private static string? SocialReply(string question)
    {
        var words = Regex.Replace(question.ToLowerInvariant(), @"[^\p{L}\p{N}]+", " ").Trim();
        if (Regex.IsMatch(words, @"^(hi+|hey+|hello+|hiya|howdy|yo|hej|good (morning|afternoon|evening))( there| friend| sairam| sai ram| everyone| all)?$") || question.Trim() == "👋")
            return "Hi! I’m Sai Ram’s portfolio assistant. What would you like to know about him?";
        return words switch
        {
            "thanks" or "thank you" or "thanks a lot" or "thank you so much" or "cheers" => "You’re welcome!",
            "how are you" or "how are you doing" or "what s up" or "whats up" => "Hi! I’m here to chat about Sai Ram. Want to hear what he’s built?",
            "bye" or "goodbye" or "see you" => "Thanks for visiting. Have a good day!",
            "nothing" or "nothing else" or "nothing much" or "no thanks" or "never mind" or "nevermind" => "No problem. Have a good day!",
            "help" or "what can you do" or "who are you" => "I’m Sai Ram’s portfolio assistant. Ask about his experience, explore a project, or request his résumé by email.",
            _ => null
        };
    }
}
public sealed record EmailRequest([Required, StringLength(254)] string Email);
public sealed record ChatRequest([Required, StringLength(500)] string Message,
    [StringLength(500)] string? PreviousQuestion, [StringLength(320)] string? Selection,
    [StringLength(160)] string? Section);
