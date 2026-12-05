"""Собрать статическую гостевую комнату из исходников и проверенных медиафайлов."""
import argparse
from contextlib import ExitStack
from hashlib import sha256
import json
from pathlib import Path
import shutil
from tempfile import NamedTemporaryFile
from urllib.parse import quote
from urllib.request import Request, urlopen
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
HOST = "https://put-posle-kontsa-archive.dainhanthieu265.chatgpt.site/"


def copy_media(entry, target, delivery):
    relative = entry["path"]
    if len(Path(relative).parts) != 2 or Path(relative).parts[0] != "media":
        raise ValueError(f"Некорректный путь к медиафайлу {relative}")
    output = target / relative
    if output.is_file() and sha256(output.read_bytes()).hexdigest() == entry["sha256"]:
        return
    output.parent.mkdir(parents=True, exist_ok=True)
    with ExitStack() as stack:
        if delivery is None:
            request = Request(HOST + quote(relative), headers={"User-Agent": "PPK-room-build/1"})
            stream = stack.enter_context(urlopen(request, timeout=60))
        else:
            stream = stack.enter_context(delivery.open("docs/" + relative))
        with NamedTemporaryFile(dir=output.parent, delete=False) as temp:
            tmp = Path(temp.name)
            stack.callback(tmp.unlink, missing_ok=True)
            digest = sha256()
            size = 0
            for chunk in iter(lambda: stream.read(256 * 1024), b""):
                size += len(chunk)
                if size > entry["size"]:
                    raise ValueError(f"Превышен ожидаемый размер файла {relative}")
                digest.update(chunk)
                temp.write(chunk)
        if size != entry["size"] or digest.hexdigest() != entry["sha256"]:
            raise ValueError(f"Файл {relative} отличается от версии в этом коммите")
        tmp.replace(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Каталог для готовой гостевой комнаты")
    parser.add_argument("--media-zip", type=Path, help="Архив GitHub-Tilda этой версии с папкой docs/media")
    args = parser.parse_args()
    target = args.output.resolve()
    if target == HERE or HERE in target.parents or target in HERE.parents:
        parser.error("Выберите каталог сборки вне папки room и её родительских каталогов")
    target.mkdir(parents=True, exist_ok=True)
    if any(target.iterdir()) and not (target / ".ppk-guest-build").is_file():
        parser.error("Выберите пустой каталог или предыдущую сборку гостевой комнаты")
    (target / ".ppk-guest-build").touch()
    shutil.copytree(HERE / "source", target, dirs_exist_ok=True)
    media = json.loads((HERE / "media.json").read_text(encoding="utf-8"))
    with ExitStack() as stack:
        archive = stack.enter_context(ZipFile(args.media_zip)) if args.media_zip else None
        for entry in media:
            copy_media(entry, target, archive)
    print(f"Готово. Проверено медиафайлов: {len(media)}. Каталог: {target}")


if __name__ == "__main__":
    main()
