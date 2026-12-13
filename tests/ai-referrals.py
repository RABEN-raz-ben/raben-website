"""Synthetic aggregate rows. Do not include customer data in a referral report."""
from pathlib import Path
import runpy

tool = runpy.run_path(str(Path(__file__).resolve().parents[1] / "tools" / "ai-referrals.py"))
rows = [["Referer", "Visits"], ["chatgpt.com", "2"], ["CHAT.OPENAI.COM", "1"],
        ["https://www.perplexity.ai/", "2"], ["copilot.microsoft.com", "1"],
        ["gemini.google.com", "1"], ["google.com", "13"], ["bing.com", "4"],
        ["chatgpt.com.example.org", "5"], ["direct", "1"]]
counts, total = tool["summarize"](rows)
assert counts == {"ChatGPT": 3, "Perplexity": 2, "Copilot": 1, "Gemini": 1} and total == 30
for invalid in [[["x", "-2"]], [["x", "15%"]], [["x", "2", "extra"]]]:
    try:
        tool["summarize"](invalid)
    except ValueError:
        pass
    else:
        raise AssertionError("Accepted malformed row")
print("Referral classifier passed synthetic aggregate tests.")
