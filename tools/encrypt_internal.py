"""Encrypt the Lab Internal JSON workspace for static GitHub Pages.

Install the cryptography package locally, then run from a terminal:
    python tools/encrypt_internal.py /path/outside/the/repo/internal.json

The password is requested interactively (never set in source or command arguments).
Input plaintext must remain outside the public repository. Keep a private backup.
"""
from pathlib import Path
import argparse
import base64
import getpass
import hashlib
import json
import secrets
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parents[1]
ITERATIONS = 600_000

def encrypt_workspace(content, password):
    if len(password) < 16:
        raise ValueError("Choose a strong, randomly generated shared password of at least 16 characters.")
    for language in ("en", "th"):
        data = content.get(language)
        if not isinstance(data, dict) or not isinstance(data.get("title"), str) or not isinstance(data.get("description"), str) or not isinstance(data.get("resources"), list):
            raise ValueError("Each language must have title, description and resources.")
    salt = secrets.token_bytes(16)
    iv = secrets.token_bytes(12)
    key = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS, dklen=32)
    ciphertext = AESGCM(key).encrypt(iv, json.dumps(content, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), None)
    encode = lambda b: base64.b64encode(b).decode("ascii")
    return {"version": 1, "kdf": "PBKDF2-SHA256", "algorithm": "AES-256-GCM", "iterations": ITERATIONS, "salt": encode(salt), "iv": encode(iv), "ciphertext": encode(ciphertext)}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("private_json", type=Path)
    args = parser.parse_args()
    source = args.private_json.resolve()
    if source == ROOT or ROOT in source.parents:
        parser.error("Plaintext content must be stored outside the public website repository.")
    content = json.loads(source.read_text(encoding="utf-8"))
    password = getpass.getpass("Shared password (16+ random characters): ")
    if password != getpass.getpass("Repeat password: "):
        parser.error("Passwords do not match.")
    envelope = encrypt_workspace(content, password)
    (ROOT / "assets" / "internal-content.v1.json").write_text(json.dumps(envelope, separators=(",", ":")) + "\n", encoding="utf-8")
    print("Encrypted workspace updated. Commit only encrypted assets, not passwords or plaintext.")

if __name__ == "__main__":
    main()
