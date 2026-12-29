from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import threading
import webbrowser
from datetime import datetime, timezone
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse


DEFAULT_ROOT = Path(__file__).resolve().parents[1]
MAX_REQUEST_BYTES = 2 * 1024 * 1024
MAX_BACKUPS = 20


class EditorError(Exception):
    pass


class EditorConflict(EditorError):
    pass


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def write_bytes_atomic(path: Path, value: bytes) -> None:
    temporary = path.with_name(f".{path.name}.editor-tmp")
    try:
        temporary.write_bytes(value)
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def write_json_atomic(path: Path, value: Any) -> None:
    write_bytes_atomic(
        path, (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    )


def required_text(value: Any, label: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise EditorError(f"{label} is required.")
    return value.strip()


def optional_text(value: Any) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str):
        raise EditorError("Optional text fields must contain text or be empty.")
    normalized = value.strip()
    return normalized or None


class ContentRepository:
    def __init__(self, root: Path) -> None:
        self.root = root.resolve()
        self.content_root = self.root / "content"
        self.lock = threading.RLock()
        self.bundle_path = self.root / "data/content.bundle.js"
        self.last_save: tuple[str, list[tuple[Path, Path | None]]] | None = None

    def _revision(self) -> str:
        digest = hashlib.sha256()
        paths = sorted(self.content_root.rglob("*.json"))
        if self.bundle_path.is_file():
            paths.append(self.bundle_path)
        for path in paths:
            digest.update(str(path.relative_to(self.root)).encode("utf-8"))
            digest.update(b"\0")
            digest.update(hashlib.sha256(path.read_bytes()).digest())
        return digest.hexdigest()

    def _check_revision(self, payload: dict[str, Any]) -> None:
        if "revision" in payload and payload["revision"] != self._revision():
            raise EditorConflict("Content changed since it was loaded. Keep your draft, then reload the editor before saving.")

    def _chapter_path(self, locale: str, chapter_id: str, catalog: dict[str, Any]) -> Path:
        if locale not in catalog["supportedLocales"]:
            raise EditorError(f"Unknown locale: {locale}")
        if not any(chapter["id"] == chapter_id for chapter in read_json(self.content_root / "chapters.json")):
            raise EditorError(f"Unknown chapter: {chapter_id}")
        path = self.content_root / "locales" / locale / f"{chapter_id}.json"
        if not path.is_file():
            raise EditorError(f"Chapter {chapter_id} is unavailable in {locale}.")
        return path

    def editor_data(self) -> dict[str, Any]:
        with self.lock:
            return self._editor_data()

    def _editor_data(self) -> dict[str, Any]:
        catalog = read_json(self.content_root / "catalog.json")
        chapters = read_json(self.content_root / "chapters.json")
        core_sutras = read_json(self.content_root / "sutras.json")
        core_by_id = {sutra["id"]: sutra for sutra in core_sutras}
        localized_content: dict[str, list[dict[str, Any]]] = {}
        locale_names = {}
        locale_directions = {}
        source = catalog["sourceLocale"]
        source_root = self.content_root / "locales" / source

        for locale in catalog["supportedLocales"]:
            locale_chapters = []
            locale_root = self.content_root / "locales" / locale
            metadata = read_json(locale_root / "ui.json")["metadata"]
            locale_names[locale] = metadata["languageName"]
            locale_directions[locale] = metadata.get("direction", "ltr")
            revisions_path = locale_root / "source-revisions.json"
            revisions = read_json(revisions_path)["chapters"] if revisions_path.is_file() else {}
            for chapter in chapters:
                localized_path = (
                    self.content_root
                    / "locales"
                    / locale
                    / f"{chapter['id']}.json"
                )
                if not localized_path.exists():
                    continue
                localized = read_json(localized_path)
                source_hash = hashlib.sha256((source_root / localized_path.name).read_bytes()).hexdigest()
                review_status = "source" if locale == source else (
                    "current" if revisions.get(chapter["id"]) == source_hash else "needsReview"
                )
                localized_sutras = []
                for localized_sutra in localized["sutras"]:
                    core = core_by_id[localized_sutra["sutraId"]]
                    localized_sutras.append(
                        {
                            "id": core["id"],
                            "number": core["number"],
                            "order": core["order"],
                            "sanskrit": core["sanskrit"],
                            "pronunciation": localized_sutra["pronunciation"],
                            "hintPronunciations": localized_sutra.get(
                                "hintPronunciations",
                                localized_sutra["pronunciation"].split(),
                            ),
                            "wordMeanings": localized_sutra["wordMeanings"],
                            "meaning": localized_sutra["meaning"] or "",
                            "explanation": localized_sutra["explanation"] or "",
                        }
                    )
                locale_chapters.append(
                    {
                        "id": chapter["id"],
                        "number": chapter["number"],
                        "title": localized["title"],
                        "subtitle": localized["subtitle"],
                        "description": localized["description"] or "",
                        "detailsLocale": localized.get("detailsLocale", locale),
                        "reviewStatus": review_status,
                        "sutras": localized_sutras,
                    }
                )
            localized_content[locale] = locale_chapters

        revision = self._revision()
        return {
            "defaultLocale": source,
            "sourceLocale": source,
            "locales": catalog["supportedLocales"],
            "localeNames": locale_names,
            "localeDirections": locale_directions,
            "revision": revision,
            "undoAvailable": bool(self.last_save and self.last_save[0] == revision),
            "content": localized_content,
        }

    def save_sutra(self, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise EditorError("The request must contain a JSON object.")

        locale = required_text(payload.get("locale"), "Locale")
        sutra_id = required_text(payload.get("sutraId"), "Sutra identifier")
        sanskrit = required_text(payload.get("sanskrit"), "Sanskrit")
        pronunciation = required_text(
            payload.get("pronunciation"),
            "Pronunciation",
        )
        word_meanings = self._normalize_word_meanings(payload.get("wordMeanings"))

        with self.lock:
            self._check_revision(payload)
            catalog = read_json(self.content_root / "catalog.json")
            if locale not in catalog["supportedLocales"]:
                raise EditorError(f"Unknown locale: {locale}")

            core_path = self.content_root / "sutras.json"
            core_sutras = read_json(core_path)
            core_sutra = next(
                (item for item in core_sutras if item["id"] == sutra_id),
                None,
            )
            if core_sutra is None:
                raise EditorError(f"Unknown sutra: {sutra_id}")

            if locale != catalog["sourceLocale"] and sanskrit != core_sutra["sanskrit"]:
                raise EditorError("Edit shared Sanskrit in the source language.")
            locale_path = self._chapter_path(locale, core_sutra["chapterId"], catalog)
            localized_chapter = read_json(locale_path)
            inherited_details = "detailsLocale" in localized_chapter
            if inherited_details:
                if payload.get("meaning") or payload.get("explanation"):
                    raise EditorError("Edit inherited study notes in the source language.")
                meaning = explanation = None
            else:
                meaning = required_text(payload.get("meaning"), "Meaning")
                explanation = required_text(payload.get("explanation"), "Explanation")
            localized_sutra = next(
                (
                    item
                    for item in localized_chapter["sutras"]
                    if item["sutraId"] == sutra_id
                ),
                None,
            )
            if localized_sutra is None:
                raise EditorError(
                    f"The localized content is missing sutra {sutra_id}."
                )

            hints = payload.get("hintPronunciations")
            if (
                hints is None
                and sanskrit == core_sutra["sanskrit"]
                and pronunciation == localized_sutra["pronunciation"]
            ):
                hints = localized_sutra.get("hintPronunciations")
            hint_pronunciations = self._normalize_hint_pronunciations(hints, sanskrit, pronunciation)
            updates = {}
            if sanskrit != core_sutra["sanskrit"]:
                core_sutra["sanskrit"] = sanskrit
                core_sutra["initialWord"] = sanskrit.split()[0]
                updates[core_path] = core_sutras
                # A shared-text change requires a fresh review of this chapter
                # in every translation, even if the Italian prose is unchanged.
                for translated_locale in catalog["supportedLocales"]:
                    if translated_locale == catalog["sourceLocale"]:
                        continue
                    revision_path = self.content_root / "locales" / translated_locale / "source-revisions.json"
                    if revision_path.is_file():
                        revisions = read_json(revision_path)
                        if core_sutra["chapterId"] in revisions["chapters"]:
                            del revisions["chapters"][core_sutra["chapterId"]]
                            updates[revision_path] = revisions
            fields = {
                "pronunciation": pronunciation,
                "initialPronunciation": pronunciation.split()[0],
                "hintPronunciations": hint_pronunciations,
                "wordMeanings": word_meanings,
                "meaning": meaning,
                "explanation": explanation,
            }
            if any(localized_sutra.get(key) != value for key, value in fields.items()):
                localized_sutra.update(fields)
                updates[locale_path] = localized_chapter
            self._commit(updates)
            return {
                "message": f"Sutra {core_sutra['number']} saved.",
                "data": self._editor_data(),
            }

    def save_chapter(self, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise EditorError("The request must contain a JSON object.")

        locale = required_text(payload.get("locale"), "Locale")
        chapter_id = required_text(payload.get("chapterId"), "Chapter identifier")
        title = required_text(payload.get("title"), "Title")
        subtitle = required_text(payload.get("subtitle"), "Subtitle")
        description = optional_text(payload.get("description"))

        with self.lock:
            self._check_revision(payload)
            catalog = read_json(self.content_root / "catalog.json")
            chapter_path = self._chapter_path(locale, chapter_id, catalog)
            chapter = read_json(chapter_path)
            if "detailsLocale" in chapter:
                if description:
                    raise EditorError("Edit the inherited description in the source language.")
                description = None
            else:
                description = required_text(description, "Description")
            fields = {"title": title, "subtitle": subtitle, "description": description}
            if any(chapter[key] != value for key, value in fields.items()):
                chapter.update(fields)
                self._commit({chapter_path: chapter})
            return {
                "message": f"Chapter {chapter['title']} saved.",
                "data": self._editor_data(),
            }

    def mark_reviewed(self, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise EditorError("The request must contain a JSON object.")
        locale = required_text(payload.get("locale"), "Locale")
        chapter_id = required_text(payload.get("chapterId"), "Chapter identifier")
        with self.lock:
            self._check_revision(payload)
            catalog = read_json(self.content_root / "catalog.json")
            source = catalog["sourceLocale"]
            if locale == source:
                raise EditorError("The source language does not need translation review.")
            chapter_path = self._chapter_path(locale, chapter_id, catalog)
            source_path = self._chapter_path(source, chapter_id, catalog)
            path = chapter_path.parent / "source-revisions.json"
            revisions = read_json(path) if path.exists() else {"sourceLocale": source, "chapters": {}}
            source_hash = hashlib.sha256(source_path.read_bytes()).hexdigest()
            if revisions["chapters"].get(chapter_id) != source_hash:
                revisions["chapters"][chapter_id] = source_hash
                self._commit({path: revisions})
            return {"message": "Chapter marked as reviewed.", "data": self._editor_data()}

    def undo_last_save(self, payload: Any) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise EditorError("The request must contain a JSON object.")
        with self.lock:
            self._check_revision(payload)
            if not self.last_save or self.last_save[0] != self._revision():
                raise EditorConflict("The last save cannot be undone because content has changed or the editor was restarted.")
            previous = self.last_save[1]
            current = self._create_backup([destination for destination, _ in previous])
            try:
                self._restore_backup(previous)
            except Exception as error:
                self._restore_backup(current)
                raise EditorError(f"Undo failed: {error}") from error
            self.last_save = None
            self._prune_backups()
            return {"message": "Last save undone.", "data": self._editor_data()}

    def _commit(self, updates: dict[Path, Any]) -> None:
        if not updates:
            return
        backup = self._create_backup([*updates, self.bundle_path])
        try:
            for path, value in updates.items():
                write_json_atomic(path, value)
            self._build_bundle()
        except Exception as error:
            try:
                self._restore_backup(backup)
            except Exception as rollback_error:
                raise EditorError(f"Save failed: {error}. Backup restoration also failed: {rollback_error}") from rollback_error
            raise EditorError(f"Save failed and was rolled back: {error}") from error
        self.last_save = (self._revision(), backup)
        self._prune_backups()

    @staticmethod
    def _normalize_hint_pronunciations(
        value: Any,
        sanskrit: str,
        pronunciation: str,
    ) -> list[str]:
        if value is None:
            value = pronunciation.split()
        if not isinstance(value, list) or not value:
            raise EditorError("Progressive pronunciation hints are required.")
        normalized = [
            required_text(item, f"Pronunciation hint {index}")
            for index, item in enumerate(value, start=1)
        ]
        expected = len(sanskrit.split())
        if len(normalized) != expected:
            raise EditorError(
                f"Pronunciation must contain one hint per Sanskrit word: "
                f"expected {expected}, received {len(normalized)}."
            )
        return normalized

    @staticmethod
    def _normalize_word_meanings(value: Any) -> list[dict[str, str]]:
        if not isinstance(value, list) or not value:
            raise EditorError("At least one word meaning is required.")
        normalized = []
        for index, item in enumerate(value, start=1):
            if not isinstance(item, dict):
                raise EditorError(f"Word meaning {index} is invalid.")
            normalized.append(
                {
                    "term": required_text(item.get("term"), f"Word {index}"),
                    "meaning": required_text(
                        item.get("meaning"),
                        f"Meaning {index}",
                    ),
                }
            )
        return normalized

    def _create_backup(self, paths: list[Path]) -> list[tuple[Path, Path | None]]:
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
        backup_root = self.root / ".editor_backups" / stamp
        pairs = []
        for source in paths:
            relative = source.relative_to(self.root)
            destination = backup_root / relative
            if source.is_file():
                destination.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(source, destination)
                pairs.append((source, destination))
            else:
                pairs.append((source, None))
        return pairs

    @staticmethod
    def _restore_backup(pairs: list[tuple[Path, Path | None]]) -> None:
        for destination, backup in pairs:
            if backup is None:
                destination.unlink(missing_ok=True)
            else:
                destination.parent.mkdir(parents=True, exist_ok=True)
                write_bytes_atomic(destination, backup.read_bytes())

    def _prune_backups(self) -> None:
        backup_root = self.root / ".editor_backups"
        if not backup_root.is_dir():
            return
        backups = sorted(
            (path for path in backup_root.iterdir() if path.is_dir()),
            reverse=True,
        )
        for old_backup in backups[MAX_BACKUPS:]:
            try:
                shutil.rmtree(old_backup)
            except OSError as error:
                print(f"WARNING: Unable to prune backup {old_backup.name}: {error}", file=sys.stderr)

    def _build_bundle(self) -> None:
        result = subprocess.run(
            [
                sys.executable,
                str(self.root / "scripts/build.py"),
            ],
            cwd=self.root,
            capture_output=True,
            text=True,
            timeout=90,
            check=False,
        )
        if result.returncode != 0:
            detail = (result.stderr or result.stdout).strip()
            raise EditorError(detail or "Content validation failed.")


class AdminRequestHandler(SimpleHTTPRequestHandler):
    repository: ContentRepository

    def _check_host(self) -> bool:
        address, port = self.server.server_address[:2]
        names = {address}
        if address in {"127.0.0.1", "0.0.0.0"}:
            names.update({"localhost", "127.0.0.1"})
        allowed = {f"{name}:{port}" for name in names}
        if port == 80:
            allowed.update(names)
        if self.headers.get("Host", "").lower() not in allowed:
            self._send_json(HTTPStatus.FORBIDDEN, {"error": "Unrecognized editor host."})
            return False
        return True

    def do_GET(self) -> None:
        if not self._check_host():
            return
        path = urlparse(self.path).path
        if path == "/api/editor-data":
            try:
                self._send_json(HTTPStatus.OK, self.repository.editor_data())
            except Exception as error:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(error)})
            return
        if path in {"/admin", "/admin/"}:
            self.path = "/admin/index.html"
        super().do_GET()

    def do_POST(self) -> None:
        if not self._check_host():
            return
        path = urlparse(self.path).path
        handlers = {
            "/api/sutra": self.repository.save_sutra,
            "/api/chapter": self.repository.save_chapter,
            "/api/review": self.repository.mark_reviewed,
            "/api/undo": self.repository.undo_last_save,
        }
        if path not in handlers:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Unknown endpoint."})
            return
        origin = self.headers.get("Origin")
        if origin is not None and origin != f"http://{self.headers.get('Host')}":
            self._send_json(HTTPStatus.FORBIDDEN, {"error": "Cross-origin editor requests are not permitted."})
            return
        if self.headers.get_content_type() != "application/json":
            self._send_json(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, {"error": "Expected application/json."})
            return
        try:
            payload = self._read_json_body()
            if not isinstance(payload, dict) or not isinstance(payload.get("revision"), str):
                raise EditorError("A content revision is required. Reload the editor.")
            result = handlers[path](payload)
            self._send_json(HTTPStatus.OK, result)
        except EditorConflict as error:
            self._send_json(HTTPStatus.CONFLICT, {"error": str(error)})
        except EditorError as error:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(error)})
        except Exception as error:
            self._send_json(
                HTTPStatus.INTERNAL_SERVER_ERROR,
                {"error": f"Unexpected server error: {error}"},
            )

    def do_HEAD(self) -> None:
        if self._check_host():
            super().do_HEAD()

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _read_json_body(self) -> Any:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError as error:
            raise EditorError("Invalid request length.") from error
        if length <= 0 or length > MAX_REQUEST_BYTES:
            raise EditorError("The request body is empty or too large.")
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as error:
            raise EditorError("The request body is not valid JSON.") from error

    def _send_json(self, status: HTTPStatus, value: Any) -> None:
        encoded = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)


def create_server(root: Path, host: str, port: int) -> ThreadingHTTPServer:
    repository = ContentRepository(root)
    class BoundAdminRequestHandler(AdminRequestHandler):
        pass

    BoundAdminRequestHandler.repository = repository
    handler = partial(BoundAdminRequestHandler, directory=str(repository.root))
    return ThreadingHTTPServer((host, port), handler)


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run the local Sutra by Heart content editor.",
    )
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT)
    parser.add_argument("--no-browser", action="store_true")
    return parser.parse_args()


def main() -> None:
    arguments = parse_arguments()
    server = create_server(arguments.root, arguments.host, arguments.port)
    actual_port = server.server_address[1]
    url = f"http://{arguments.host}:{actual_port}/admin/"
    print(f"Sutra by Heart editor: {url}")
    print("Press Ctrl+C to stop the server.")
    if not arguments.no_browser:
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping the editor.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
