"""Merge a private, reviewed CSV of journal research papers into the encrypted archive.

Install cryptography; run from a terminal:
    python tools/import_research_papers.py /private/reviewed-papers.csv
Required columns: category,year,title,journal,doi,summary_en,summary_th,
rank_system,rank_year,rank_quartile,rank_url
Each row must include independently checked Q1 status and an original summary.
The importer validates structure, not the accuracy of bibliographic or ranking claims.
No plaintext data or password is written to the repository.
"""
import argparse
import base64
import csv
import getpass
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
REQUIRED = {"category", "year", "title", "journal", "doi", "summary_en", "summary_th",
            "rank_system", "rank_year", "rank_quartile", "rank_url"}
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
        data = json.loads(AESGCM(key(b64(envelope["salt"]))).decrypt(b64(envelope["iv"]), b64(envelope["ciphertext"]), None))
    except Exception:
        parser.error("Unable to decrypt vault with the current password.")
    archive = data["researchPapers"]
    categories = {c["id"]: c for c in archive["categories"]}
    index = {cid: {p["doi"].lower(): p for p in c["papers"]} for cid,c in categories.items()}
    changes = 0
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if not REQUIRED.issubset(reader.fieldnames or []):
            parser.error("CSV must contain: " + ", ".join(sorted(REQUIRED)))
        for i, raw in enumerate(reader, 2):
            row = {k: (raw.get(k) or "").strip() for k in REQUIRED}
            try:
                year, rank_year = int(row["year"]), int(row["rank_year"])
                doi = row["doi"].removeprefix("https://doi.org/").removeprefix("http://doi.org/")
                rank = urlparse(row["rank_url"])
                if (not all(row.values()) or row["category"] not in categories or
                    not 2010 <= year <= date.today().year or not 1999 <= rank_year <= date.today().year or
                    not DOI.fullmatch(doi) or row["rank_quartile"] != "Q1" or
                    row["rank_system"] not in {"SJR", "JCR"} or rank.scheme != "https" or not rank.netloc):
                    raise ValueError("invalid category, date, DOI, ranking or empty field")
                p = {"title": row["title"], "year": year, "journal": row["journal"], "doi": doi,
                     "url": "https://doi.org/" + doi,
                     "summary": {"en": row["summary_en"], "th": row["summary_th"]},
                     "rank": {"system": row["rank_system"], "year": rank_year, "quartile": "Q1", "url": row["rank_url"]}}
                index[row["category"]][doi.lower()] = p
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
    ciphertext = AESGCM(key(salt)).encrypt(iv, plain, None)
    result = {**envelope, "salt": enc(salt), "iv": enc(iv), "ciphertext": enc(ciphertext)}
    temp = VAULT.with_suffix(".tmp")
    temp.write_text(json.dumps(result, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(VAULT)
    unique = {p["doi"].lower() for c in categories.values() for p in c["papers"]}
    print(f"Imported {changes} rows. Archive contains {len(unique)} unique papers. Commit only the encrypted vault.")

if __name__ == "__main__":
    main()
