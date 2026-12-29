from __future__ import annotations

import contextlib
import copy
import io
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import validate_content as validator


class ContentValidationTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        shutil.copytree(ROOT / "content", self.root / "content")
        shutil.copytree(ROOT / "schemas", self.root / "schemas")
        (self.root / "audio").mkdir()
        manifest = self.read("audio_manifest.json")
        # Validation checks the manifest and filenames, not MP3 decoding.
        paths = [manifest["restartCue"]]
        for voice in manifest["voices"]:
            for chapter in voice["chapters"]:
                paths.extend([chapter["opening"], chapter["closing"]])
                paths.extend(chapter["sutras"].values())
        for path in paths:
            (self.root / path).touch()

    def read(self, path):
        return json.loads((self.root / "content" / path).read_text(encoding="utf-8"))

    def write(self, path, value):
        (self.root / "content" / path).write_text(
            json.dumps(value, ensure_ascii=False), encoding="utf-8"
        )

    def validate(self):
        with patch.object(validator, "ROOT", self.root), contextlib.redirect_stdout(io.StringIO()):
            validator.main()

    def reject(self, message):
        with self.assertRaisesRegex(ValueError, message):
            self.validate()

    def test_valid_content(self):
        self.validate()

    def test_duplicate_json_key_is_rejected(self):
        path = self.root / "content/catalog.json"
        original = path.read_text(encoding="utf-8")
        path.write_text(original.replace('"schemaVersion": 1', '"schemaVersion": 1, "schemaVersion": 1'), encoding="utf-8")
        self.reject(r"catalog\.json.*Duplicate JSON key")

    def test_missing_catalog_field_is_schema_error(self):
        data = self.read("catalog.json")
        del data["sourceLocale"]
        self.write("catalog.json", data)
        self.reject(r"catalog\.json.*sourceLocale.*required")

    def test_duplicate_chapter_numbers_are_rejected(self):
        data = self.read("chapters.json")
        data[1]["number"] = data[0]["number"]
        self.write("chapters.json", data)
        self.reject("Duplicate chapter number")

    def test_chapter_number_must_match_identifier(self):
        data = self.read("chapters.json")
        data[1]["number"] = 3
        self.write("chapters.json", data)
        self.reject("Incorrect chapter number")

    def test_sutra_number_must_match_chapter_and_order(self):
        data = self.read("sutras.json")
        data[0]["number"] = "1.2"
        self.write("sutras.json", data)
        self.reject("Incorrect sutra number")

    def test_sutra_identifier_must_match_chapter_and_order(self):
        data = self.read("sutras.json")
        old, new = "sutra_1_01", "sutra_1_99"
        data[0]["id"] = new
        self.write("sutras.json", data)
        chapters = self.read("chapters.json")
        chapters[0]["sutraIds"][0] = new
        self.write("chapters.json", chapters)
        manifest = self.read("audio_manifest.json")
        tracks = manifest["voices"][0]["chapters"][0]["sutras"]
        tracks[new] = tracks.pop(old)
        self.write("audio_manifest.json", manifest)
        for locale in self.read("catalog.json")["supportedLocales"]:
            path = f"locales/{locale}/chapter_1.json"
            localized = self.read(path)
            localized["sutras"][0]["sutraId"] = new
            self.write(path, localized)
        self.reject("Incorrect sutra identifier")

    def test_duplicate_voice_ids_are_rejected(self):
        data = self.read("voices.json")
        data.append(copy.deepcopy(data[0]))
        self.write("voices.json", data)
        self.reject("Duplicate voice identifier")

    def test_duplicate_manifest_voices_are_rejected(self):
        data = self.read("audio_manifest.json")
        data["voices"].append(copy.deepcopy(data["voices"][0]))
        self.write("audio_manifest.json", data)
        self.reject("Duplicate audio manifest voice")

    def test_duplicate_manifest_chapters_are_rejected(self):
        data = self.read("audio_manifest.json")
        chapters = data["voices"][0]["chapters"]
        chapters.append(copy.deepcopy(chapters[0]))
        self.write("audio_manifest.json", data)
        self.reject("Duplicate audio manifest chapter")

    def test_whitespace_only_sanskrit_is_rejected_cleanly(self):
        data = self.read("sutras.json")
        data[0]["sanskrit"] = "  "
        self.write("sutras.json", data)
        self.reject(r"sutras\.json.*sanskrit")

    def test_whitespace_only_pronunciation_is_rejected_cleanly(self):
        data = self.read("locales/it/chapter_1.json")
        data["sutras"][0]["pronunciation"] = "  "
        self.write("locales/it/chapter_1.json", data)
        self.reject(r"chapter_1\.json.*pronunciation")

    def test_whitespace_only_localized_text_is_rejected(self):
        for key in ("title", "description", "meaning", "explanation", "term"):
            with self.subTest(key=key):
                path = "locales/it/chapter_1.json"
                original = self.read(path)
                data = copy.deepcopy(original)
                target = data
                if key in ("meaning", "explanation"):
                    target = data["sutras"][0]
                elif key == "term":
                    target = data["sutras"][0]["wordMeanings"][0]
                target[key] = " \t "
                self.write(path, data)
                try:
                    self.reject(r"chapter_1\.json.*" + key)
                finally:
                    self.write(path, original)

    def test_whitespace_only_ui_message_is_rejected(self):
        data = self.read("locales/en/ui.json")
        data["home"]["studyTitle"] = "  "
        self.write("locales/en/ui.json", data)
        self.reject(r"ui\.json.*studyTitle")

    def test_required_ui_key_cannot_disappear_from_every_language(self):
        for locale in self.read("catalog.json")["supportedLocales"]:
            path = f"locales/{locale}/ui.json"
            data = self.read(path)
            del data["audio"]["pause"]
            self.write(path, data)
        self.reject(r"ui\.json.*pause")

    def test_explicit_source_direction_does_not_require_other_locales_to_set_it(self):
        data = self.read("locales/it/ui.json")
        data["metadata"]["direction"] = "ltr"
        self.write("locales/it/ui.json", data)
        self.validate()

    def test_incorrect_revision_source_is_rejected(self):
        path = "locales/en/source-revisions.json"
        data = self.read(path)
        data["sourceLocale"] = "fr"
        self.write(path, data)
        self.reject(r"source-revisions\.json.*sourceLocale")

    def test_malformed_revision_hash_is_rejected(self):
        path = "locales/en/source-revisions.json"
        data = self.read(path)
        data["chapters"]["chapter_1"] = "not-a-hash"
        self.write(path, data)
        self.reject(r"source-revisions\.json.*chapter_1")

    def test_unknown_revision_chapter_is_rejected(self):
        path = "locales/en/source-revisions.json"
        data = self.read(path)
        data["chapters"]["chapter_99"] = "a" * 64
        self.write(path, data)
        self.reject(r"source-revisions\.json.*chapter_99")

    def test_invalid_audio_reuse_is_rejected(self):
        data = self.read("audio_manifest.json")
        chapters = data["voices"][0]["chapters"]
        # Reuse an opening recording for a different chapter.
        chapters[1]["opening"] = chapters[0]["opening"]
        self.write("audio_manifest.json", data)
        self.reject("Duplicate audio path")

    def test_directory_is_not_an_audio_file(self):
        path = self.root / "audio/restarting.mp3"
        path.unlink()
        path.mkdir()
        self.reject("Missing audio files")

    def test_additional_voice_with_own_filenames_is_valid(self):
        voices = self.read("voices.json")
        voices.append({"id": "second", "name": "Second voice", "recitationLanguage": "sa"})
        self.write("voices.json", voices)
        data = self.read("audio_manifest.json")
        voice = copy.deepcopy(data["voices"][0])
        voice["voiceId"] = "second"
        for chapter in voice["chapters"]:
            for key in ("opening", "closing"):
                chapter[key] = chapter[key].replace("_vijay.mp3", "_second.mp3")
                (self.root / chapter[key]).touch()
            for identifier, path in chapter["sutras"].items():
                chapter["sutras"][identifier] = path.replace("_vijay.mp3", "_second.mp3")
                (self.root / chapter["sutras"][identifier]).touch()
        data["voices"].append(voice)
        self.write("audio_manifest.json", data)
        self.validate()

    def test_audio_filename_must_match_its_voice(self):
        data = self.read("audio_manifest.json")
        sutras = data["voices"][0]["chapters"][0]["sutras"]
        old = sutras["sutra_1_01"]
        new = "audio/sutra_1_01_other.mp3"
        (self.root / old).rename(self.root / new)
        sutras["sutra_1_01"] = new
        self.write("audio_manifest.json", data)
        self.reject(r"Audio file does not identify its voice.*vijay")


if __name__ == "__main__":
    unittest.main()
