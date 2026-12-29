from __future__ import annotations

import json
import hashlib
import re
from collections import Counter
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator


ROOT = Path(__file__).resolve().parents[1]


def read_json(path: Path) -> Any:
    def unique_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
        result: dict[str, Any] = {}
        for key, value in pairs:
            if key in result:
                raise ValueError(f"Duplicate JSON key: {key}")
            result[key] = value
        return result

    try:
        return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_keys)
    except ValueError as error:
        raise ValueError(f"{path}: {error}") from error


def validate_schema(data_path: Path, schema_path: Path) -> Any:
    data = read_json(data_path)
    schema = read_json(schema_path)
    errors = sorted(
        Draft202012Validator(schema).iter_errors(data),
        key=lambda error: tuple(map(str, error.absolute_path)),
    )
    if errors:
        messages = [
            f"{data_path}: {'/'.join(map(str, error.absolute_path))}: {error.message}"
            for error in errors
        ]
        raise ValueError("\n".join(messages))
    return data


def referenced_audio_paths(manifest: dict[str, Any]) -> set[str]:
    paths = {manifest["restartCue"]}
    for voice in manifest["voices"]:
        voice_id = voice["voiceId"]
        for chapter in voice["chapters"]:
            tracks = [chapter["opening"], chapter["closing"], *chapter["sutras"].values()]
            for path in tracks:
                if path in paths:
                    raise ValueError(f"Duplicate audio path: {path}")
                if not path.endswith(f"_{voice_id}.mp3"):
                    raise ValueError(f"Audio file does not identify its voice {voice_id}: {path}")
                paths.add(path)
    return paths


def ensure_ascii_apostrophes() -> None:
    checked_suffixes = {".json", ".js", ".py", ".html", ".css", ".md", ".txt"}
    typographic_apostrophe = chr(0x2019)
    ignored_directories = {".editor_backups", ".git", ".venv", "dist", "node_modules"}
    for path in ROOT.rglob("*"):
        if ignored_directories.intersection(path.parts):
            continue
        if path.is_file() and path.suffix in checked_suffixes:
            text = path.read_text(encoding="utf-8")
            if typographic_apostrophe in text:
                raise ValueError(f"Typographic apostrophe found in {path}")


def main() -> None:
    schemas = ROOT / "schemas"
    content = ROOT / "content"
    catalog = validate_schema(content / "catalog.json", schemas / "catalog.schema.json")
    chapters = validate_schema(content / "chapters.json", schemas / "chapters.schema.json")
    sutras = validate_schema(content / "sutras.json", schemas / "sutras.schema.json")
    voices = validate_schema(content / "voices.json", schemas / "voices.schema.json")
    audio_manifest = validate_schema(
        content / "audio_manifest.json",
        schemas / "audio-manifest.schema.json",
    )

    if not {catalog["sourceLocale"], catalog["defaultLocale"]}.issubset(catalog["supportedLocales"]):
        raise ValueError("Source and default locales must be supported.")

    chapter_by_id = {chapter["id"]: chapter for chapter in chapters}
    sutra_by_id = {sutra["id"]: sutra for sutra in sutras}
    voice_ids = {voice["id"] for voice in voices}
    if len(chapter_by_id) != len(chapters):
        raise ValueError("Duplicate chapter identifier.")
    if len({chapter["number"] for chapter in chapters}) != len(chapters):
        raise ValueError("Duplicate chapter number.")
    if len(sutra_by_id) != len(sutras):
        raise ValueError("Duplicate sutra identifier.")
    if len(voice_ids) != len(voices):
        raise ValueError("Duplicate voice identifier.")
    if catalog["defaultVoiceId"] not in voice_ids:
        raise ValueError("The default voice does not exist.")

    expected_sutra_ids = set(sutra_by_id)
    listed_sutra_ids: set[str] = set()
    for chapter in chapters:
        if chapter["id"] != f"chapter_{chapter['number']}":
            raise ValueError(f"Incorrect chapter number for {chapter['id']}")
        for expected_order, identifier in enumerate(chapter["sutraIds"], start=1):
            sutra = sutra_by_id.get(identifier)
            if not sutra:
                raise ValueError(f"Unknown sutra in chapter: {identifier}")
            if sutra["chapterId"] != chapter["id"]:
                raise ValueError(f"Incorrect chapter for {identifier}")
            if sutra["order"] != expected_order:
                raise ValueError(f"Incorrect order for {identifier}")
            if sutra["number"] != f"{chapter['number']}.{expected_order}":
                raise ValueError(f"Incorrect sutra number for {identifier}")
            _, identifier_chapter, identifier_order = identifier.split("_")
            if int(identifier_chapter) != chapter["number"] or int(identifier_order) != expected_order:
                raise ValueError(f"Incorrect sutra identifier: {identifier}")
            if sutra["initialWord"] != sutra["sanskrit"].split()[0]:
                raise ValueError(f"Incorrect initial word for {identifier}")
            listed_sutra_ids.add(identifier)
    if listed_sutra_ids != expected_sutra_ids:
        raise ValueError("The chapter catalog does not cover every sutra exactly once.")

    source_ui = validate_schema(
        content / "locales" / catalog["sourceLocale"] / "ui.json",
        schemas / "ui.schema.json",
    )
    for locale in catalog["supportedLocales"]:
        locale_root = content / "locales" / locale
        ui = source_ui if locale == catalog["sourceLocale"] else validate_schema(
            locale_root / "ui.json", schemas / "ui.schema.json"
        )
        if ui["metadata"].get("language") != locale:
            raise ValueError(f"Incorrect UI locale in {locale_root / 'ui.json'}")
        if ui["metadata"].get("direction", "ltr") not in {"ltr", "rtl"}:
            raise ValueError(f"Invalid text direction for {locale}")
        for section, messages in source_ui.items():
            for key, source_message in messages.items():
                if section == "metadata" and key == "direction":
                    continue
                translated_message = ui.get(section, {}).get(key)
                if not translated_message:
                    raise ValueError(f"Missing UI message {section}.{key} for {locale}")
                source_placeholders = Counter(re.findall(r"\{[A-Za-z][A-Za-z0-9]*\}", source_message))
                translated_placeholders = Counter(re.findall(r"\{[A-Za-z][A-Za-z0-9]*\}", translated_message))
                if translated_placeholders != source_placeholders:
                    raise ValueError(f"Mismatched UI placeholders {section}.{key} for {locale}")

        revisions_path = locale_root / "source-revisions.json"
        revisions = None
        if revisions_path.exists():
            revisions = validate_schema(revisions_path, schemas / "source-revisions.schema.json")
            if revisions["sourceLocale"] != catalog["sourceLocale"]:
                raise ValueError(f"{revisions_path}: incorrect sourceLocale")
            unknown_chapters = set(revisions["chapters"]) - set(chapter_by_id)
            if unknown_chapters:
                raise ValueError(f"{revisions_path}: unknown chapters {sorted(unknown_chapters)}")
        translated_chapters = 0
        for chapter in chapters:
            path = locale_root / f"{chapter['id']}.json"
            if not path.exists():
                if locale == catalog["sourceLocale"]:
                    raise ValueError(f"Missing source chapter: {path}")
                continue
            translated_chapters += 1
            if revisions is not None:
                source_path = content / "locales" / catalog["sourceLocale"] / path.name
                if not source_path.exists():
                    raise ValueError(f"Missing source chapter: {source_path}")
                source_hash = hashlib.sha256(source_path.read_bytes()).hexdigest()
                if revisions["chapters"].get(chapter["id"]) != source_hash:
                    print(f"WARNING: {locale}/{chapter['id']} needs review against the updated source.")
            localized = validate_schema(path, schemas / "locale-chapter.schema.json")
            inherited_details = "detailsLocale" in localized
            if inherited_details and (
                locale == catalog["sourceLocale"]
                or localized["detailsLocale"] != catalog["sourceLocale"]
            ):
                raise ValueError(f"Invalid details locale in {path}")
            if localized["locale"] != locale:
                raise ValueError(f"Incorrect locale in {path}")
            if localized["chapterId"] != chapter["id"]:
                raise ValueError(f"Incorrect chapter identifier in {path}")
            localized_ids = [item["sutraId"] for item in localized["sutras"]]
            if localized_ids != chapter["sutraIds"]:
                raise ValueError(f"Incomplete or misordered translation in {path}")
            if not inherited_details and not (localized["description"] or "").strip():
                raise ValueError(f"{path}: missing chapter description")
            if inherited_details and localized["description"] is not None:
                raise ValueError(f"Inherited description must be null in {path}")
            for item in localized["sutras"]:
                if inherited_details:
                    if item["meaning"] is not None or item["explanation"] is not None:
                        raise ValueError(f"Inherited sutra details must be null in {path}")
                elif not (item["meaning"] or "").strip():
                    raise ValueError(f"{path}: missing meaning for {item['sutraId']}")
                core_sutra = sutra_by_id[item["sutraId"]]
                if item["initialPronunciation"] != item["pronunciation"].split()[0]:
                    raise ValueError(
                        f"Incorrect initial pronunciation for {item['sutraId']} in {path}"
                    )
                hint_pronunciations = item.get(
                    "hintPronunciations",
                    item["pronunciation"].split(),
                )
                if len(hint_pronunciations) != len(core_sutra["sanskrit"].split()):
                    raise ValueError(
                        f"Progressive pronunciation hints do not match the Sanskrit "
                        f"words for {item['sutraId']} in {path}"
                    )
                if (
                    not inherited_details
                    and catalog["features"]["explanations"]
                    and not (item["explanation"] or "").strip()
                ):
                    raise ValueError(f"{path}: missing explanation for {item['sutraId']}")
        if not translated_chapters:
            raise ValueError(f"No translated chapters for {locale}")

    manifest_voice_ids = {voice["voiceId"] for voice in audio_manifest["voices"]}
    if len(manifest_voice_ids) != len(audio_manifest["voices"]):
        raise ValueError("Duplicate audio manifest voice identifier.")
    if manifest_voice_ids != voice_ids:
        raise ValueError("The audio manifest and voice catalog do not match.")
    for voice in audio_manifest["voices"]:
        manifest_chapters = {chapter["chapterId"]: chapter for chapter in voice["chapters"]}
        if len(manifest_chapters) != len(voice["chapters"]):
            raise ValueError(f"Duplicate audio manifest chapter for voice {voice['voiceId']}")
        if set(manifest_chapters) != set(chapter_by_id):
            raise ValueError(f"Incomplete chapter audio for voice {voice['voiceId']}")
        for chapter_id, chapter_audio in manifest_chapters.items():
            expected = set(chapter_by_id[chapter_id]["sutraIds"])
            if set(chapter_audio["sutras"]) != expected:
                raise ValueError(
                    f"Incomplete sutra audio for voice {voice['voiceId']} and {chapter_id}"
                )

    referenced = referenced_audio_paths(audio_manifest)
    available = {
        f"audio/{path.name}" for path in (ROOT / "audio").glob("*.mp3") if path.is_file()
    }
    missing = referenced - available
    orphaned = available - referenced
    if missing:
        raise ValueError(f"Missing audio files: {sorted(missing)}")
    if orphaned:
        raise ValueError(f"Unreferenced audio files: {sorted(orphaned)}")

    ensure_ascii_apostrophes()
    print(f"Chapters validated: {len(chapters)}")
    print(f"Sutras validated: {len(sutras)}")
    print(f"Locales validated: {len(catalog['supportedLocales'])}")
    print(f"Audio files validated: {len(available)}")


if __name__ == "__main__":
    main()
