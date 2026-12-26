"""Verify the published crawl surface without a browser or network."""
import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter, deque
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

ORIGIN = "https://www.raben.co.il"
DIST = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "dist"
SITEMAP = "{http://www.sitemaps.org/schemas/sitemap/0.9}"


class Page(HTMLParser):
    def __init__(self, file):
        super().__init__(convert_charrefs=True)
        self.elements = []
        self.text = {}
        self.capture = None
        self.feed(file.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.elements.append((tag, attrs))
        if tag in ("title", "h1") or attrs.get("type") == "application/ld+json":
            self.capture = tag
            self.text.setdefault(tag, []).append("")

    def handle_endtag(self, tag):
        if self.capture == tag:
            self.capture = None

    def handle_data(self, text):
        if self.capture:
            self.text[self.capture][-1] += text

    def values(self, tag, marker, value, output):
        return [attrs.get(output) for name, attrs in self.elements
                if name == tag and attrs.get(marker) == value]

    def meta(self, name, marker="name"):
        return self.values("meta", marker, name, "content")


def file_for(path):
    path = DIST / unquote(path.lstrip("/"))
    return path / "index.html" if path.is_dir() else path


def check_variants(path, page):
    """Render can serve a directory with or without its final slash."""
    for tag, attrs in page.elements:
        refs = [attrs.get(key) for key in ("href", "src", "poster", "action")]
        for candidate in attrs.get("srcset", "").split(","):
            if candidate.strip():
                refs.append(candidate.split()[0])
        for ref in refs:
            if not ref or ref.startswith(("#", "?", "data:", "mailto:", "tel:")):
                continue
            target = urlsplit(urljoin(ORIGIN + path, ref))
            if target.netloc != urlsplit(ORIGIN).netloc:
                continue
            assert file_for(target.path).is_file(), (path, tag, ref)
            for alias in (path.rstrip("/"), path + "index.html"):
                actual = urlsplit(urljoin(ORIGIN + alias, ref))
                assert actual == target, (alias, ref, actual.path, target.path)


tree = ET.parse(DIST / "sitemap.xml")
locations = [item.text for item in tree.iter(SITEMAP + "loc")]
assert len(locations) == len(set(locations)) and ORIGIN + "/" in locations
assert "Sitemap: " + ORIGIN + "/sitemap.xml" in (DIST / "robots.txt").read_text()
robots = RobotFileParser()
robots.parse((DIST / "robots.txt").read_text().splitlines())
keys = [file for file in DIST.glob("*.txt") if re.fullmatch(r"[A-Za-z0-9-]{8,128}", file.stem)]
assert any(file.read_text(encoding="utf-8").strip() == file.stem
           and robots.can_fetch("bingbot", ORIGIN + "/" + file.name) for file in keys), "Missing public IndexNow key"
for bot in ("OAI-SearchBot", "PerplexityBot", "Googlebot", "bingbot", "Google-InspectionTool"):
    for resource in locations + [ORIGIN + path for path in ("/sitemap.xml", "/studio.css", "/guides.css", "/assets/favicon.png")]:
        assert robots.can_fetch(bot, resource), (bot, resource)
guides = {"/websites/", "/business-apps/", "/website-cost/"}
assert {ORIGIN + path for path in guides}.issubset(locations)
assert ORIGIN + "/bookeasy/accessibility/" in locations
titles, descriptions = Counter(), Counter()
pages = {}
for url in locations:
    parts = urlsplit(url)
    assert url == ORIGIN + parts.path and parts.path.endswith("/"), url
    page = pages[url] = Page(file_for(parts.path))
    assert len([1 for tag, attrs in page.elements if tag == "script" and "data-cf-beacon" in attrs]) == 1, url
    assert all("alt" in attrs for tag, attrs in page.elements if tag == "img"), url
    assert page.values("link", "rel", "canonical", "href") == [url], url
    assert page.meta("og:url", "property") == [url], url
    assert page.meta("og:title", "property") and page.meta("og:description", "property"), url
    assert page.meta("twitter:card"), url
    check_variants(parts.path, page)
    for tag, attrs in page.elements:
        if tag == "meta" and attrs.get("name", "").lower() in {
            "robots", "googlebot", "bingbot", "oai-searchbot", "perplexitybot"
        }:
            rules = re.split(r"[,\s]+", attrs.get("content", "").lower())
            assert not {"none", "noindex", "nofollow", "nosnippet"}.intersection(rules), (url, rules)
        if tag == "img" and (attrs.get("src") == "/assets/raben-approved-logo.webp"
                             or (parts.path == "/projects/" and attrs.get("src", "").startswith("/assets/projects/"))):
            assert attrs["alt"].strip(), (url, attrs.get("src"))
    for tag in ("title", "h1"):
        assert len(page.text.get(tag, [])) == 1 and page.text[tag][0].strip(), (url, tag)
    titles[page.text["title"][0].strip()] += 1
    description, = page.meta("description")
    assert description.strip(), url
    descriptions[description] += 1
    for image in page.meta("og:image", "property"):
        assert image.startswith(ORIGIN + "/") and file_for(urlsplit(image).path).is_file(), image
    breadcrumbs = []
    for raw in page.text.get("script", []):
        schema = json.loads(raw)
        assert schema["@context"] == "https://schema.org", url
        if schema.get("@type") == "BreadcrumbList":
            breadcrumbs.append(schema)
    if parts.path.startswith("/assets/projects/") or parts.path in guides | {"/projects/", "/bookeasy/"}:
        breadcrumb, = breadcrumbs
        items = breadcrumb["itemListElement"]
        assert len(items) >= 2 and items[0]["item"] == ORIGIN + "/" and items[-1]["item"] == url
        for position, item in enumerate(items, 1):
            assert item["@type"] == "ListItem" and item["position"] == position and item["name"].strip()
            assert item["item"] in locations, item

assert max(titles.values()) == max(descriptions.values()) == 1
home = pages[ORIGIN + "/"]
previews = [a["alt"] for tag, a in home.elements if tag == "img" and a.get("class") == "work-thumb"]
assert len(set(previews)) == len(previews) == 4 and all(text.strip() for text in previews)
graph = json.loads(home.text["script"][0])["@graph"]
nodes = {node["@id"]: node for node in graph}
website = nodes[ORIGIN + "/#website"]
assert (website["@type"], website["name"], website["alternateName"]) == ("WebSite", "RABEN", "ראבן")
organization = nodes[website["publisher"]["@id"]]
assert organization["@type"] == "Organization"
assert all(nodes[person["@id"]]["@type"] == "Person" for person in organization["founder"])
assert organization["contactPoint"]["url"] == ORIGIN + "/#contact-room"
assert len(home.meta("google-site-verification")) == 1
assert len(home.meta("msvalidate.01")) == 1
def entities(url):
    return {node["@id"]: node for raw in pages[url].text["script"]
            for node in json.loads(raw).get("@graph", [])}

offers = [offer["itemOffered"] for offer in organization["makesOffer"]]
assert {offer["url"] for offer in offers} == {ORIGIN + "/websites/", ORIGIN + "/business-apps/"}
for offer in offers:
    service = entities(offer["url"])[offer["@id"]]
    assert service["@type"] == "Service" and service["provider"]["@id"] == organization["@id"]
    assert service["name"] == offer["name"]
portfolio_url = ORIGIN + "/projects/"
works = entities(portfolio_url)[portfolio_url + "#webpage"]["mainEntity"]["itemListElement"]
assert len(works) == len({work["url"] for work in works}) == 6
for pos, work in enumerate(works, 1):
    assert work["position"] == pos
    entry = entities(work["url"])[work["url"] + "#work"]
    assert entry["creator"]["@id"] == organization["@id"] and entry["name"] == work["name"]

seen, queue = set(), deque([ORIGIN + "/"])
while queue:
    url = queue.popleft()
    if url in seen:
        continue
    seen.add(url)
    for tag, attrs in pages[url].elements:
        for key in ("href", "src"):
            value = attrs.get(key)
            if not value or value.startswith(("data:", "mailto:", "tel:")):
                continue
            target = urlsplit(urljoin(url, value))
            if target.netloc != urlsplit(ORIGIN).netloc:
                continue
            assert file_for(target.path).is_file(), (url, value)
            destination = ORIGIN + target.path
            if target.fragment and file_for(target.path).suffix == ".html":
                target_page = pages.get(destination) or Page(file_for(target.path))
                assert any(item.get("id") == unquote(target.fragment)
                           for _, item in target_page.elements), (url, value)
            if tag == "a" and key == "href" and destination in pages:
                queue.append(destination)
assert seen == set(locations), set(locations) - seen
for path in guides:
    incoming = {url for url, page in pages.items() if url != ORIGIN + path and any(
        tag == "a" and attrs.get("href") == path and "nofollow" not in attrs.get("rel", "").lower().split()
        for tag, attrs in page.elements)}
    assert {ORIGIN + "/", portfolio_url} <= incoming and len(incoming) >= 3, (path, incoming)

for entry in tree.iter(SITEMAP + "url"):
    dates = entry.findall(SITEMAP + "lastmod")
    assert len(dates) <= 1
    if dates:
        modified = datetime.fromisoformat(dates[0].text.replace("Z", "+00:00"))
        assert modified.tzinfo and modified <= datetime.now(timezone.utc), entry.findtext(SITEMAP + "loc")

excluded = [
    "/thank-you/",
    "/bookeasy/join/",
    "/bookeasy/demo/",
    "/bookeasy/wash/",
    "/b/basic/",
    "/b/plus/",
    "/b/premium/",
    "/b/premium/about/",
    "/b/premium/gallery/",
    "/b/premium/services/",
    "/assets/projects/bookeasy/demo/",
    "/assets/projects/gearguard/demo/",
    "/assets/projects/myshift/demo/",
]
for path in excluded:
    check_variants(path, Page(file_for(path)))
    assert ORIGIN + path not in locations
    assert any("noindex" in value.lower() for value in Page(file_for(path)).meta("robots")), path
legacy = Page(file_for("/assets/projects/bookeasy/"))
check_variants("/assets/projects/bookeasy/", legacy)
assert legacy.values("link", "rel", "canonical", "href") == [ORIGIN + "/bookeasy/"]
assert ORIGIN + "/assets/projects/bookeasy/" not in locations

published = {ORIGIN + "/" + file.relative_to(DIST).as_posix().removesuffix("index.html")
             for file in DIST.rglob("index.html")}
expected = set(locations) | {ORIGIN + path for path in excluded} | {ORIGIN + "/assets/projects/bookeasy/"}
assert published == expected, published.symmetric_difference(expected)

print(f"Verified {len(locations)} linked canonical pages, {len(excluded)} noindex pages and 1 legacy canonical.")
