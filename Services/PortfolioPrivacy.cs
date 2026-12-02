using System.Text;
using System.Text.RegularExpressions;

namespace MyPortforlioWebsite.Services;

internal static class PortfolioPrivacy
{
    private static readonly Regex PrivateDetails = new(
        @"\b(?:bank(?:ing)?\s+(?:accounts?|balances?|statements?|details|credentials|info(?:rmation)?)|(?:account|bank|pf|epf)\s+(?:number|no|balance|statement)s?|(?:personal|private)\s+(?:account|banking)\s+(?:details|info(?:rmation)?|records?|credentials)|(?:his|her|your|sairam s|sai ram s|my)\s+account\s+details|(?:provident\s+fund|e?pf)\s+(?:accounts?|details|records?|passbooks?|statements?|contributions?|balances?)|(?:credit|debit)\s+card\s+(?:numbers?|details|pins?)|iban|uan|cvv|routing\s+number|net\s+worth|pay\s*slips?)\b",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    public static bool RequestsPrivateDetails(string? text) =>
        !string.IsNullOrWhiteSpace(text) && PrivateDetails.IsMatch(
            Regex.Replace(text.Normalize(NormalizationForm.FormKC), @"[^\p{L}\p{N}]+", " "));
}
