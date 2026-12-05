"""Owner smoke test for an active project with at least one item. Clean up using its SQL file."""
import argparse
import contextlib
import hashlib
from pathlib import Path
import secrets
import sys
from urllib import error, parse, request

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from owner import Api, credentials, private_write


def expect(status, fn):
    try:
        fn()
    except error.HTTPError as exc:
        assert exc.code == status, f"Expected HTTP {status}, received {exc.code}"
    else:
        raise AssertionError(f"Expected HTTP {status}")


def cleanup_text(names):
    assert all(name.isascii() and name.isalnum() and name.startswith("ppkqa") for name in names)
    names_sql = ",".join("'" + name + "'" for name in names)
    buckets = ",".join("'" + hashlib.sha256(("login-name/player/" + name).encode()).hexdigest() + "'" for name in names)
    # This file contains only random verification user names. No equivalent cleanup endpoint exists online.
    return ("begin;\n"
            f"create temporary table ppk_qa_uids on commit drop as select id from public.ppk_accounts where login in ({names_sql});\n"
            "delete from public.ppk_codes where uid in (select id from ppk_qa_uids);\n"
            "delete from public.ppk_sessions where uid in (select id from ppk_qa_uids);\n"
            f"delete from public.ppk_attempts where bucket in ({buckets});\n"
            "delete from public.ppk_accounts where id in (select id from ppk_qa_uids);\ncommit;\n")


def verify(endpoint, owner, names):
    item = next(iter(owner.call("/admin")["items"]), None)
    if not item:
        raise RuntimeError("Для проверки сначала загрузите стартовый каталог.")
    item_id = item["id"]
    users = []
    with contextlib.ExitStack() as cleanup:
        for name in names:
            record = owner.call("/admin/users", {"login": name})
            api = Api(endpoint)
            api.login(name, record["password"], "player")
            cleanup.callback(api.logout)
            users.append((record["id"], api))
        uid, first = users[0]
        _, second = users[1]
        guest = Api(endpoint)
        assert guest.call("/session")["user"] is None
        expect(401, lambda: guest.call("/collection"))
        expect(403, lambda: first.call("/admin"))
        issued = owner.call("/admin/codes", {"userId": uid, "itemId": item_id})
        expect(400, lambda: second.call("/redeem", {"code": issued["code"]}))
        media_route = f"/media-url/{item_id}"
        expect(404, lambda: first.call(media_route))
        assert first.call("/redeem", {"code": issued["code"]})["item"]["id"] == item_id
        assert first.call("/redeem", {"code": issued["code"]})["item"]["id"] == item_id
        assert [x["id"] for x in first.call("/collection")["items"]] == [item_id]
        assert second.call("/collection")["items"] == []
        expect(404, lambda: second.call(media_route))
        media = first.call(media_route)
        grant_url = parse.urlsplit(media["url"])
        assert grant_url.netloc == parse.urlsplit(endpoint).netloc and grant_url.scheme == "https"
        assert grant_url.path.startswith("/storage/v1/object/sign/ppk-collection/") and media["expiresIn"] == 300
        with first.opener.open(request.Request(media["url"], headers={"Range": "bytes=0-7"}), timeout=20) as res:
            assert res.status in (200, 206) and res.read(3)
        owner.call(f"/admin/codes/{issued['id']}/revoke", {})
        assert first.call("/collection")["items"] == []
        expect(404, lambda: first.call(media_route))
        first.logout()
        assert first.call("/session")["user"] is None
        # Disabling this test account also invalidates the other existing session.
        owner.call(f"/admin/users/{users[1][0]}/status", {"active": False})
        assert second.call("/session")["user"] is None
        second.token = None


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("endpoint")
    args.add_argument("cleanup_sql", type=Path)
    args.add_argument("--credentials", type=Path)
    cfg = args.parse_args()
    names = ["ppkqa" + secrets.token_hex(12) for _ in range(2)]
    owner = Api(cfg.endpoint)
    owner.login(*credentials(cfg.credentials), role="admin")
    try:
        private_write(cfg.cleanup_sql, cleanup_text(names))
        verify(cfg.endpoint, owner, names)
        print("Проверены вход, права, выдача и отзыв кода, закрытые медиа, завершение сессий. Примените SQL очистки.")
    finally:
        owner.logout()
