"""Import original, bilingual abstract-only 3W1H reviews into existing encrypted papers.

Run: python tools/import_abstract_5w1h.py /private/reviewed-abstracts.csv
CSV columns: doi,source_url,source_label,reviewed_at,what_en,what_th,
where_en,where_th,why_en,why_th,how_en,how_th.
Legacy Who/When columns are ignored; all stored reviews omit those two fields.
One row per existing DOI. Every field is required; if an aspect is absent, explicitly
say "Not stated in the abstract" / "ไม่ระบุในบทคัดย่อ". Supply real abstract evidence.
This tool validates structure, not scientific accuracy. It never stores the full
abstract, changes rankings or category membership, or adds an unverified new DOI.
Keep CSV and password outside the public repository.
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
from urllib.parse import urlparse, unquote
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parents[1]
VAULT = ROOT / "assets" / "internal-content.v1.json"
FIELDS = ("what", "where", "why", "how")
REQUIRED = {"doi", "source_url", "source_label", "reviewed_at"} | {
    f"{key}_{lang}" for key in FIELDS for lang in ("en", "th")
}
DOI = re.compile(r"^10\.\d{4,9}/\S+$", re.I)

def canonical_doi(value):
    value = unquote(str(value or "").strip())
    return re.sub(r"^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)", "", value, flags=re.I).lower()

def read_reviews(path, known):
    reviews = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not REQUIRED.issubset(reader.fieldnames or []):
            raise ValueError("CSV must contain: " + ", ".join(sorted(REQUIRED)))
        for i, raw in enumerate(reader, 2):
            row = {key: (raw.get(key) or "").strip() for key in REQUIRED}
            doi = canonical_doi(row["doi"])
            try:
                if not all(row.values()):
                    raise ValueError("all review fields must be populated; state missing abstract details explicitly")
                if not DOI.fullmatch(doi) or doi not in known:
                    raise ValueError("DOI is not an existing archive entry")
                if doi in reviews:
                    raise ValueError("duplicate DOI within this batch")
                source = urlparse(row["source_url"])
                if source.scheme != "https" or not source.netloc:
                    raise ValueError("source_url must be HTTPS")
                reviewed = date.fromisoformat(row["reviewed_at"])
                if reviewed.isoformat() != row["reviewed_at"] or reviewed > date.today():
                    raise ValueError("reviewed_at must be YYYY-MM-DD, not in the future")
                if any(len(row[f"{key}_{lang}"]) > 1000 for key in FIELDS for lang in ("en", "th")):
                    raise ValueError("each 3W1H field must be a concise summary, at most 1000 characters")
                reviews[doi] = {
                    "sourceUrl": row["source_url"],
                    "sourceLabel": row["source_label"],
                    "reviewedAt": reviewed.isoformat(),
                    "fields": {key: {lang: row[f"{key}_{lang}"] for lang in ("en", "th")} for key in FIELDS},
                }
            except ValueError as exc:
                raise ValueError(f"Invalid CSV row {i}: {exc}. No changes saved.") from None
    if not reviews:
        raise ValueError("No reviews to import.")
    return reviews

def strip_legacy_subject_time(index):
    changed = 0
    for papers in index.values():
        touched = False
        for paper in papers:
            review = paper.get("abstract5w1h")
            fields = review.get("fields") if isinstance(review, dict) else None
            if isinstance(fields, dict):
                for key in ("who", "when"):
                    if key in fields:
                        del fields[key]
                        touched = True
        changed += touched
    return changed

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("private_csv", type=Path)
    args = parser.parse_args()
    path = args.private_csv.resolve()
    if ROOT == path or ROOT in path.parents:
        parser.error("Keep review CSV outside the public repository.")
    original = VAULT.read_bytes()
    envelope = json.loads(original)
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
    index = {}
    for category in archive["categories"]:
        for paper in category["papers"]:
            doi = canonical_doi(paper.get("doi"))
            if DOI.fullmatch(doi):
                index.setdefault(doi, []).append(paper)
    try:
        reviews = read_reviews(path, index)
        for doi, review in reviews.items():
            existing_dates = [str(p.get("abstract5w1h", {}).get("reviewedAt", "")) for p in index[doi] if isinstance(p.get("abstract5w1h"), dict)]
            if any(day > review["reviewedAt"] for day in existing_dates):
                raise ValueError("An incoming review predates an existing review. No changes saved.")
    except ValueError as exc:
        parser.error(str(exc))
    changed = 0
    for doi, review in reviews.items():
        if any(paper.get("abstract5w1h") != review for paper in index[doi]):
            for paper in index[doi]:
                paper["abstract5w1h"] = review
            changed += 1
    legacy_removed = strip_legacy_subject_time(index)
    if not changed and not legacy_removed:
        print("No new or changed reviews. The encrypted vault is unchanged.")
        return
    archive["updated"] = date.today().isoformat()
    salt, iv = secrets.token_bytes(16), secrets.token_bytes(12)
    plain = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    ciphertext = AESGCM(key(salt)).encrypt(iv, gzip.compress(plain, compresslevel=9) if envelope.get("compression") == "gzip" else plain, None)
    result = {**envelope, "salt": enc(salt), "iv": enc(iv), "ciphertext": enc(ciphertext)}
    if VAULT.read_bytes() != original:
        parser.error("Vault changed during review import. Fetch the latest archive and retry.")
    temp = VAULT.with_suffix(".tmp")
    temp.write_text(json.dumps(result, separators=(",", ":")) + "\n", encoding="utf-8")
    temp.replace(VAULT)
    def has_review(paper):
        review = paper.get("abstract5w1h")
        fields = review.get("fields") if isinstance(review, dict) else None
        if not isinstance(fields, dict):
            return False
        return all(isinstance(fields.get(k), dict) and isinstance(fields[k].get(lang), str) and fields[k][lang].strip() for k in FIELDS for lang in ("en","th"))
    reviewed_count = sum(any(has_review(p) for p in papers) for papers in index.values())
    print(f"Imported {changed} unique DOI reviews; removed legacy headings from {legacy_removed} unique DOIs. {reviewed_count}/{len(index)} DOIs have a review. Commit only the encrypted vault.")

if __name__ == "__main__":
    main()
