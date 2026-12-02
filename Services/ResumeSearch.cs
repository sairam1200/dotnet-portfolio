using System.ComponentModel;
using System.Text.Json;
using System.Text.RegularExpressions;
using ModelContextProtocol.Server;

namespace MyPortforlioWebsite.Services;

public sealed record ResumePassage(string Title, string Topics, int? Page, string Text, string? SourcePath = null,
    string? ProjectId = null, string[]? Technologies = null, string? ProjectLink = null)
{
    public string Url => "https://chikkala-portfolio.vercel.app" + (SourcePath ?? $"/files/Sairam-Chikkala-Resume.pdf#page={Page}");
}

public sealed class ResumeSearch
{
    private readonly (ResumePassage Passage, HashSet<string> Terms)[] entries;
    private readonly Dictionary<string, double> weights;

    public ResumeSearch(IWebHostEnvironment environment)
    {
        using var file = File.OpenRead(Path.Combine(environment.ContentRootPath, "Data", "resume.json"));
        var passages = JsonSerializer.Deserialize<ResumePassage[]>(file, JsonSerializerOptions.Web)!;
        entries = passages.Select(p => (p, Terms($"{p.Title} {p.Topics} {p.Text} {string.Join(" ", p.Technologies ?? [])}"))).ToArray();
        weights = entries.SelectMany(e => e.Terms).GroupBy(t => t)
            .ToDictionary(g => g.Key, g => Math.Log(1 + entries.Length / (double)g.Count()));
    }

    private static readonly HashSet<string> StopWords = new(
        "a an and are as at be by can did do does for from give has have he her him his i in is it me my of on or sai sairam ram s tell that the their there these they this to use used uses was what when where which who with work worked you your about".Split(' '));

    private static HashSet<string> Terms(string value) =>
        Regex.Matches(value.ToLowerInvariant(), @"[\p{L}\d]+(?:[+#]+|\.[\p{L}\d]+)*|\.net")
            .Select(m => m.Value).Where(t => !StopWords.Contains(t)).ToHashSet();

    [McpServerTool(Name = "search_resume", ReadOnly = true)]
    [Description("Search Sai Ram's public résumé and portfolio for supporting passages and source links.")]
    public ResumePassage[] Search([Description("A résumé topic, employer, technology or question")] string query)
    {
        if (string.IsNullOrWhiteSpace(query) || query.Length > 500 || PortfolioPrivacy.RequestsPrivateDetails(query)) return [];
        return SearchContext(query, null);
    }

    public ResumePassage[] SearchContext(string query, string? section)
    {
        var terms = Terms(query);
        var context = Terms(section ?? "");
        if (terms.Count == 0 && query.Contains("who", StringComparison.OrdinalIgnoreCase)) terms.Add("overview");
        return entries.Select(e => (e.Passage, Score: e.Terms.Intersect(terms).Sum(t => weights[t])
            + 0.6 * e.Terms.Intersect(context).Sum(t => weights[t])
            + (query.Equals(e.Passage.Title, StringComparison.OrdinalIgnoreCase) ? 100 : 0)))
            .Where(hit => hit.Score > 0).OrderByDescending(hit => hit.Score)
            .Take(3).Select(hit => hit.Passage).ToArray();
    }

    public IEnumerable<ResumePassage> AllPassages => entries.Select(e => e.Passage);
    public IEnumerable<ResumePassage> Projects => AllPassages.Where(p => p.ProjectId is not null);
}
