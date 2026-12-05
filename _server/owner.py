"""Owner-side bootstrap and starter catalog import. Uses the Python standard library."""
import argparse
import getpass
import hashlib
import json
import os
import re
import secrets
from pathlib import Path
from urllib import error, parse, request


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def private_write(path, text):
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8") as target:
        target.write(text)


def credentials(path):
    if path:
        fields = dict(line.split(":", 1) for line in Path(path).read_text(encoding="utf-8-sig").splitlines() if ":" in line)
        login, password = fields["Логин"].strip(), fields["Пароль"].strip()
    else:
        login = input("Логин владельца: ").strip()
        password = getpass.getpass("Пароль владельца: ")
    if not re.fullmatch(r"[\w.-]{2,64}", login) or not password:
        raise ValueError("Проверьте имя и пароль владельца.")
    return login, password


def save_bootstrap(login, password, target):
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 100000, 32)
    verifier = salt.hex() + ":" + digest.hex()
    # Re-running bootstrap must never overwrite an active owner's verifier.
    sql = ("insert into public.ppk_settings (id,admin_login,admin_verifier) "
           f"values (1,'{login}','{verifier}') on conflict (id) do nothing;\n")
    private_write(target, sql)


class Api:
    def __init__(self, endpoint):
        if not re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co/functions/v1/ppk", endpoint):
            raise ValueError("Нужен HTTPS-адрес функции ppk в вашем проекте Supabase.")
        self.endpoint = endpoint
        self.opener = request.build_opener(NoRedirect())
        self.token = None

    def call(self, path, payload=None, mime="application/json"):
        headers = {"Accept": "application/json"}
        if self.token:
            headers["Authorization"] = "Bearer " + self.token
        if payload is not None:
            headers["Content-Type"] = mime
            if mime == "application/json":
                payload = json.dumps(payload).encode()
        req = request.Request(self.endpoint + path, data=payload, headers=headers)
        with self.opener.open(req, timeout=40) as res:
            return json.load(res)

    def login(self, name, password, role):
        self.token = self.call("/login", {"login": name, "password": password, "role": role})["token"]

    def logout(self):
        if self.token:
            try:
                self.call("/logout", {})
            finally:
                self.token = None


def seed(api, manifest):
    records = json.loads(manifest.read_text(encoding="utf-8"))
    known = {x["title"] for x in api.call("/admin")["items"]}
    count = 0
    for record in records:
        if record["title"] in known:
            continue
        source = (manifest.parent / record["file"]).resolve()
        if source.parent != manifest.parent.resolve() or source.suffix.lower() != ".mp3":
            raise ValueError("Проверьте путь к MP3 в каталоге.")
        meta = {key: record[key] for key in ("title", "description", "color")}
        meta["kind"] = "cassette"
        api.call("/admin/catalog?" + parse.urlencode(meta), source.read_bytes(), "audio/mpeg")
        known.add(record["title"])
        count += 1
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--credentials", type=Path, help="Локальный файл с полями Логин и Пароль")
    sub = parser.add_subparsers(dest="command", required=True)
    setup = sub.add_parser("bootstrap", help="Записать SQL для первого владельца в новый приватный файл")
    setup.add_argument("output", type=Path)
    load = sub.add_parser("seed", help="Загрузить стартовые записи в закрытый каталог")
    load.add_argument("endpoint")
    load.add_argument("manifest", type=Path)
    args = parser.parse_args()
    name, password = credentials(args.credentials)
    if args.command == "bootstrap":
        save_bootstrap(name, password, args.output)
        print("Файл для регистрации владельца готов.")
        return
    api = Api(args.endpoint)
    api.login(name, password, "admin")
    try:
        print("Загружено записей:", seed(api, args.manifest))
    finally:
        api.logout()


if __name__ == "__main__":
    try:
        main()
    except error.HTTPError as exc:
        raise SystemExit(f"Сервис вернул HTTP {exc.code}.")
