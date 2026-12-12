"""Verify the published crawl surface without a browser or network."""
import json
import sys
import xml.etree.ElementTree as ET
from collections import Counter, deque
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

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


locations = [item.text for item in ET.parse(DIST / "sitemap.xml").iter(SITEMAP + "loc")]
assert len(locations) == len(set(locations)) and ORIGIN + "/" in locations
assert "Sitemap: " + ORIGIN + "/sitemap.xml" in (DIST / "robots.txt").read_text()
assert "Disallow:" not in (DIST / "robots.txt").read_text()
titles, descriptions = Counter(), Counter()
pages = {}
for url in locations:
    parts = urlsplit(url)
    assert url == ORIGIN + parts.path and parts.path.endswith("/"), url
    page = pages[url] = Page(file_for(parts.path))
    assert page.values("link", "rel", "canonical", "href") == [url], url
    assert page.meta("og:url", "property") == [url], url
    assert page.meta("og:title", "property") and page.meta("og:description", "property"), url
    assert page.meta("twitter:card"), url
    assert not any("noindex" in value.lower() for value in page.meta("robots")), url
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
    if parts.path.startswith("/assets/projects/") or parts.path in ("/projects/", "/bookeasy/"):
        breadcrumb, = breadcrumbs
        items = breadcrumb["itemListElement"]
        assert len(items) >= 2 and items[0]["item"] == ORIGIN + "/" and items[-1]["item"] == url
        for position, item in enumerate(items, 1):
            assert item["@type"] == "ListItem" and item["position"] == position and item["name"].strip()
            assert item["item"] in locations, item

assert max(titles.values()) == max(descriptions.values()) == 1
home = pages[ORIGIN + "/"]
graph = json.loads(home.text["script"][0])["@graph"]
nodes = {node["@id"]: node for node in graph}
website = nodes[ORIGIN + "/#website"]
assert (website["@type"], website["name"], website["alternateName"]) == ("WebSite", "RABEN", "ראבן")
organization = nodes[website["publisher"]["@id"]]
assert organization["@type"] == "Organization"
assert all(nodes[person["@id"]]["@type"] == "Person" for person in organization["founder"])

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

excluded = [
    "/thank-you/",
    "/bookeasy/join/",
    "/assets/projects/bookeasy/demo/",
    "/assets/projects/gearguard/demo/",
    "/assets/projects/myshift/demo/",
]
for path in excluded:
    assert ORIGIN + path not in locations
    assert any("noindex" in value.lower() for value in Page(file_for(path)).meta("robots")), path
legacy = Page(file_for("/assets/projects/bookeasy/"))
assert legacy.values("link", "rel", "canonical", "href") == [ORIGIN + "/bookeasy/"]
assert ORIGIN + "/assets/projects/bookeasy/" not in locations

published = {ORIGIN + "/" + file.relative_to(DIST).as_posix().removesuffix("index.html")
             for file in DIST.rglob("index.html")}
expected = set(locations) | {ORIGIN + path for path in excluded} | {ORIGIN + "/assets/projects/bookeasy/"}
assert published == expected, published.symmetric_difference(expected)

print(f"Verified {len(locations)} linked canonical pages, {len(excluded)} noindex pages and 1 legacy canonical.")
