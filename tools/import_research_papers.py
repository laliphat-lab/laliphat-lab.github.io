"""Merge a private, reviewed CSV of journal research papers into the encrypted archive.

Install cryptography; run from a terminal:
    python tools/import_research_papers.py /private/reviewed-papers.csv
Required columns: category,year,title,journal,publisher,doi,summary_en,summary_th,
scopus_year,scopus_quartile,scopus_url,jcr_year,jcr_quartile,jcr_url
The category column accepts one or more semicolon-separated category IDs. Existing memberships are retained.
Optional columns: topics (semicolon-separated indexed or verified material/control terms), corresponding_authors (semicolon-separated names) and corresponding_author_url (source). Only fill when explicitly identified by the source. Existing verified names are preserved on subsequent imports.
Each row must include independently checked CiteScore or JCR Q1 status and an original summary. Either complete ranking may be omitted when unverified. Elsevier and MDPI are excluded.
The importer validates structure, not the accuracy of bibliographic or ranking claims.
No plaintext data or password is written to the repository.
"""
import argparse
import base64
import csv
import getpass
import gzip
import hashlib
import json
import re
import secrets
from datetime import date
from pathlib import Path
from urllib.parse import urlparse
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parents[1]
VAULT = ROOT / "assets" / "internal-content.v1.json"
BASE = {"category", "year", "title", "journal", "publisher", "doi", "summary_en", "summary_th"}
REQUIRED = BASE | {f"{system}_{field}" for system in ("scopus", "jcr") for field in ("year", "quartile", "url")}
DOI = re.compile(r"^10\.\d{4,9}/\S+$", re.I)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("private_csv", type=Path)
    args = parser.parse_args()
    path = args.private_csv.resolve()
    if ROOT == path or ROOT in path.parents:
        parser.error("Keep CSV and research exports outside the public repository.")
    envelope = json.loads(VAULT.read_text(encoding="utf-8"))
    if (envelope["version"], envelope["algorithm"], envelope["kdf"], envelope["iterations"]) != (1, "AES-256-GCM", "PBKDF2-SHA256", 600000):
        parser.error("Unsupported vault format.")
    password = getpass.getpass("Current shared password: ")
    b64 = base64.b64decode
    enc = lambda b: base64.b64encode(b).decode("ascii")
    key = lambda salt: hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600000, dklen=32)
    try:
        plain = AESGCM(key(b64(envelope["salt"]))).decrypt(b64(envelope["iv"]), b64(envelope["ciphertext"]), None)
        if envelope.get("compression") == "gzip":
            plain = gzip.decompress(plain)
        elif envelope.get("compression"):
            raise ValueError("Unsupported compression")
        data = json.loads(plain)
    except Exception:
        parser.error("Unable to decrypt vault with the current password.")
    archive = data["researchPapers"]
    if archive.get("version") != 2:
        parser.error("Archive must be migrated to version 2 first.")
    categories = {c["id"]: c for c in archive["categories"]}
    if "advanced-control" not in categories:
        category = {"id": "advanced-control", "label": {"en": "Advanced & Learning-Based Control", "th": "การควบคุมขั้นสูงและการควบคุมด้วยการเรียนรู้"}, "papers": []}
        archive["categories"].append(category)
        categories["advanced-control"] = category
    if "smart-materials" not in categories:
        category = {"id": "smart-materials", "label": {"en": "Smart Composite & Soft Materials", "th": "วัสดุผสมอัจฉริยะและวัสดุอ่อน"}, "papers": []}
        archive["categories"].append(category)
        categories["smart-materials"] = category
    index = {cid: {p["doi"].lower(): p for p in c["papers"]} for cid,c in categories.items()}
    changes = 0
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if not REQUIRED.issubset(reader.fieldnames or []):
            parser.error("CSV must contain: " + ", ".join(sorted(REQUIRED)))
        for i, raw in enumerate(reader, 2):
            row = {k: (raw.get(k) or "").strip() for k in REQUIRED}
            try:
                year = int(row["year"])
                doi = row["doi"].removeprefix("https://doi.org/").removeprefix("http://doi.org/")
                category_ids = list(dict.fromkeys(c.strip() for c in row["category"].split(";") if c.strip()))
                if (not all(row[k] for k in BASE) or not category_ids or any(cid not in categories for cid in category_ids) or
                    not archive["startYear"] <= year <= date.today().year or not DOI.fullmatch(doi)):
                    raise ValueError("invalid category, date, DOI or empty field")
                if re.search(r"elsevier|mdpi|cell press|academic press|pergamon", row["publisher"], re.I) or doi.lower().startswith(("10.1016/", "10.3390/")):
                    raise ValueError("excluded publisher: Elsevier or MDPI")
                rankings = {}
                for key_, system, metric in (("scopus", "Scopus", "CiteScore"), ("jcr", "JCR", "JIF")):
                    y, q, u = (row[f"{key_}_{field}"] for field in ("year", "quartile", "url"))
                    if not any((y, q, u)):
                        rankings[key_] = None
                        continue
                    rank_url = urlparse(u)
                    rank_year = int(y)
                    if not (1999 <= rank_year <= date.today().year and q in {"Q1", "Q2", "Q3", "Q4"} and rank_url.scheme == "https" and rank_url.netloc):
                        raise ValueError("invalid ranking evidence")
                    rankings[key_] = {"system": system, "metric": metric, "year": rank_year, "quartile": q, "url": u}
                if not any(r and r["quartile"] == "Q1" for r in rankings.values()):
                    raise ValueError("requires Scopus CiteScore Q1 or JCR JIF Q1")
                existing_records = [items[doi.lower()] for items in index.values() if doi.lower() in items]
                existing = max(existing_records, key=lambda paper: len(paper.get("correspondingAuthors") or []), default={})
                existing_topics = list(dict.fromkeys(topic for paper in existing_records for topic in paper.get("topics", []) if isinstance(topic, str)))
                p = {**existing, "title": row["title"], "year": year, "journal": row["journal"], "publisher": row["publisher"], "doi": doi,
                     "url": "https://doi.org/" + doi,
                     "summary": {"en": row["summary_en"], "th": row["summary_th"]},
                     "rankings": rankings}
                # Preserve the most recent structured abstract review across all memberships.
                reviewed = [paper["abstract5w1h"] for paper in existing_records if isinstance(paper.get("abstract5w1h"), dict)]
                if reviewed:
                    p["abstract5w1h"] = max(reviewed, key=lambda review: str(review.get("reviewedAt", "")))
                incoming_topics = [topic.strip() for topic in (raw.get("topics") or "").split(";") if topic.strip()]
                if existing_topics or incoming_topics:
                    p["topics"] = list(dict.fromkeys(existing_topics + incoming_topics))
                names = [n.strip() for n in (raw.get("corresponding_authors") or "").split(";") if n.strip()]
                source = (raw.get("corresponding_author_url") or "").strip()
                if names or source:
                    parsed = urlparse(source)
                    if not names or parsed.scheme != "https" or not parsed.netloc:
                        raise ValueError("corresponding authors require a valid HTTPS source")
                    p["correspondingAuthors"] = list(dict.fromkeys(names))
                    p["correspondingAuthorSource"] = {"label": "Verified source", "url": source}
                # Update shared metadata across existing and newly assigned memberships;
                # adding a category is not a request to remove the others.
                memberships = set(category_ids) | {cid for cid, items in index.items() if doi.lower() in items}
                for cid in memberships:
                    index[cid][doi.lower()] = p
                changes += 1
            except ValueError as exc:
                parser.error(f"Invalid CSV row {i}: {exc}. No changes saved.")
    if changes == 0:
        parser.error("No rows to import.")
    for cid, items in index.items():
        categories[cid]["papers"] = sorted(items.values(), key=lambda p: (-p["year"], p["title"].casefold()))
    archive["updated"] = date.today().isoformat()
    archive["endYear"] = max(archive["endYear"], date.today().year)
    # Preserve the explicit partial-coverage designation.
    salt, iv = secrets.token_bytes(16), secrets.token_bytes(12)
    plain = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    ciphertext = AESGCM(key(salt)).encrypt(iv, gzip.compress(plain, compresslevel=9) if envelope.get("compression") == "gzip" else plain, None)
    result = {**envelope, "salt": enc(salt), "iv": enc(iv), "ciphertext": enc(ciphertext)}
    temp = VAULT.with_suffix(".tmp")
    temp.write_text(json.dumps(result, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(VAULT)
    unique = {p["doi"].lower() for c in categories.values() for p in c["papers"]}
    print(f"Imported {changes} rows. Archive contains {len(unique)} unique papers. Commit only the encrypted vault.")

if __name__ == "__main__":
    main()
