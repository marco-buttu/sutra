from __future__ import annotations

import json
import shutil
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from scripts.admin_server import ContentRepository, EditorError, create_server


class AdminEditorTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory()
        self.project = Path(self.temporary.name) / "desktop"
        self.project.mkdir()
        for directory in ("admin", "content", "data", "schemas", "scripts"):
            shutil.copytree(ROOT / directory, self.project / directory)
        (self.project / "audio").symlink_to(ROOT / "audio", target_is_directory=True)
        self.repository = ContentRepository(self.project)

    def tearDown(self) -> None:
        self.temporary.cleanup()

    def test_editor_data_contains_every_sutra(self) -> None:
        data = self.repository.editor_data()
        self.assertEqual(data["locales"], ["it", "en", "fr", "es", "de", "zh-CN", "fa"])
        self.assertEqual([len(c["sutras"]) for c in data["content"]["de"]], [51, 55])
        self.assertEqual([len(c["sutras"]) for c in data["content"]["zh-CN"]], [51, 55])
        self.assertEqual([len(c["sutras"]) for c in data["content"]["fa"]], [51, 55])
        self.assertEqual(len(data["content"]["es"]), 2)
        self.assertEqual(len(data["content"]["es"][1]["sutras"]), 55)
        self.assertEqual(len(data["content"]["es"][0]["sutras"]), 51)
        self.assertEqual(data["content"]["es"][0]["detailsLocale"], "it")
        self.assertEqual(len(data["content"]["fr"]), 2)
        self.assertEqual(len(data["content"]["fr"][1]["sutras"]), 55)
        self.assertEqual(len(data["content"]["fr"][0]["sutras"]), 51)
        self.assertEqual(data["content"]["fr"][0]["detailsLocale"], "it")
        self.assertEqual(len(data["content"]["en"]), 2)
        self.assertEqual(len(data["content"]["en"][0]["sutras"]), 51)
        self.assertEqual(len(data["content"]["it"]), 2)
        self.assertEqual(
            sum(len(chapter["sutras"]) for chapter in data["content"]["it"]),
            106,
        )

    def test_save_sutra_updates_json_and_bundle(self) -> None:
        data = self.repository.editor_data()
        sutra = data["content"]["it"][0]["sutras"][0]
        updated_meaning = f"{sutra['meaning']} Updated in the editor test."
        result = self.repository.save_sutra(
            {
                "locale": "it",
                "sutraId": sutra["id"],
                "sanskrit": sutra["sanskrit"],
                "pronunciation": sutra["pronunciation"],
                "wordMeanings": sutra["wordMeanings"],
                "meaning": updated_meaning,
                "explanation": sutra["explanation"],
            }
        )

        saved = result["data"]["content"]["it"][0]["sutras"][0]
        self.assertEqual(saved["meaning"], updated_meaning)
        self.assertIn(
            updated_meaning,
            (self.project / "data/content.bundle.js").read_text(encoding="utf-8"),
        )
        self.assertTrue(any((self.project / ".editor_backups").iterdir()))
        source = (self.project / "content/locales/it/chapter_1.json").read_text(
            encoding="utf-8"
        )
        self.assertIn('\n  "sutras": [\n', source)

    def test_glossary_only_save_keeps_details_in_source(self) -> None:
        data = self.repository.editor_data()
        chapter = data["content"]["en"][1]
        self.assertEqual(chapter["detailsLocale"], "it")
        sutra = chapter["sutras"][0]
        source_path = self.project / "content/locales/it/chapter_2.json"
        source_before = source_path.read_bytes()
        sutra["wordMeanings"][0]["meaning"] = "austerity, discipline"
        result = self.repository.save_sutra({
            "locale": "en", "sutraId": sutra["id"],
            "sanskrit": sutra["sanskrit"], "pronunciation": sutra["pronunciation"],
            "wordMeanings": sutra["wordMeanings"], "meaning": "", "explanation": "",
        })
        self.assertEqual(result["data"]["content"]["en"][1]["sutras"][0]["wordMeanings"][0]["meaning"], "austerity, discipline")
        stored = json.loads((self.project / "content/locales/en/chapter_2.json").read_text())
        self.assertIsNone(stored["sutras"][0]["meaning"])
        self.assertIsNone(stored["sutras"][0]["explanation"])
        self.assertEqual(source_path.read_bytes(), source_before)
        self.repository.save_chapter({
            "locale": "en", "chapterId": chapter["id"], "title": chapter["title"],
            "subtitle": chapter["subtitle"], "description": "",
        })
        stored = json.loads((self.project / "content/locales/en/chapter_2.json").read_text())
        self.assertIsNone(stored["description"])

    def test_invalid_word_meaning_is_rejected(self) -> None:
        sutra = self.repository.editor_data()["content"]["it"][0]["sutras"][0]
        with self.assertRaises(EditorError):
            self.repository.save_sutra(
                {
                    "locale": "it",
                    "sutraId": sutra["id"],
                    "sanskrit": sutra["sanskrit"],
                    "pronunciation": sutra["pronunciation"],
                    "wordMeanings": [],
                    "meaning": sutra["meaning"],
                    "explanation": sutra["explanation"],
                }
            )

    def test_failed_build_restores_source_files(self) -> None:
        sutra = self.repository.editor_data()["content"]["it"][0]["sutras"][0]
        localized_path = self.project / "content/locales/it/chapter_1.json"
        original = localized_path.read_bytes()
        with patch.object(
            self.repository,
            "_build_bundle",
            side_effect=[EditorError("Simulated validation failure."), None],
        ):
            with self.assertRaises(EditorError):
                self.repository.save_sutra(
                    {
                        "locale": "it",
                        "sutraId": sutra["id"],
                        "sanskrit": sutra["sanskrit"],
                        "pronunciation": sutra["pronunciation"],
                        "wordMeanings": sutra["wordMeanings"],
                        "meaning": f"{sutra['meaning']} Invalid update.",
                        "explanation": sutra["explanation"],
                    }
                )
        self.assertEqual(localized_path.read_bytes(), original)

    def test_save_chapter_updates_localized_content(self) -> None:
        chapter = self.repository.editor_data()["content"]["it"][0]
        updated_description = f"{chapter['description']} Updated in the editor test."
        result = self.repository.save_chapter(
            {
                "locale": "it",
                "chapterId": chapter["id"],
                "title": chapter["title"],
                "subtitle": chapter["subtitle"],
                "description": updated_description,
            }
        )
        self.assertEqual(
            result["data"]["content"]["it"][0]["description"],
            updated_description,
        )

    def sutra_payload(self, locale="it", **changes):
        data = self.repository.editor_data()
        sutra = data["content"][locale][0]["sutras"][0]
        return {
            "locale": locale, "sutraId": sutra["id"], "sanskrit": sutra["sanskrit"],
            "pronunciation": sutra["pronunciation"], "wordMeanings": sutra["wordMeanings"],
            "meaning": sutra["meaning"], "explanation": sutra["explanation"],
            **changes,
        }

    def test_generated_hints_follow_edited_pronunciation(self):
        payload = self.sutra_payload(pronunciation="atha yoganushasanam")
        self.repository.save_sutra(payload)
        path = self.project / "content/locales/it/chapter_1.json"
        stored = json.loads(path.read_text())["sutras"][0]
        self.assertEqual(stored["hintPronunciations"], ["atha", "yoganushasanam"])
        self.assertEqual(stored["initialPronunciation"], "atha")

    def test_gloss_edit_preserves_existing_custom_hints(self):
        path = self.project / "content/locales/it/chapter_1.json"
        data = json.loads(path.read_text())
        data["sutras"][0]["hintPronunciations"] = ["first", "second"]
        path.write_text(json.dumps(data, ensure_ascii=False))
        payload = self.sutra_payload(meaning="Edited meaning.")
        self.repository.save_sutra(payload)
        self.assertEqual(json.loads(path.read_text())["sutras"][0]["hintPronunciations"],
                         ["first", "second"])

    def test_translated_locale_cannot_change_shared_sanskrit(self):
        original = (self.project / "content/sutras.json").read_bytes()
        payload = self.sutra_payload(locale="en", sanskrit="atha other")
        with self.assertRaisesRegex(EditorError, "source language"):
            self.repository.save_sutra(payload)
        self.assertEqual((self.project / "content/sutras.json").read_bytes(), original)

    def test_chapter_identifier_must_exist_in_catalog(self):
        path = self.project / "content/locales/it/chapter_99.json"
        shutil.copy2(self.project / "content/locales/it/chapter_1.json", path)
        original = path.read_bytes()
        with self.assertRaisesRegex(EditorError, "Unknown chapter"):
            self.repository.save_chapter({"locale": "it", "chapterId": "chapter_99",
                "title": "Unexpected", "subtitle": "Unexpected", "description": "Unexpected"})
        self.assertEqual(path.read_bytes(), original)

    def test_stale_revision_cannot_overwrite_another_save(self):
        data = self.repository.editor_data()
        revision = data.get("revision")
        payload = self.sutra_payload(revision=revision, meaning="First edit")
        self.repository.save_sutra(payload)
        payload["meaning"] = "Second stale edit"
        with self.assertRaisesRegex(EditorError, "reload"):
            self.repository.save_sutra(payload)
        self.assertEqual(self.repository.editor_data()["content"]["it"][0]["sutras"][0]["meaning"], "First edit")

    def test_failed_build_restores_bundle_exactly(self):
        path = self.project / "data/content.bundle.js"
        original = path.read_bytes()
        def fail_after_write():
            path.write_text("broken bundle")
            raise EditorError("Simulated build failure")
        with patch.object(self.repository, "_build_bundle", side_effect=fail_after_write):
            with self.assertRaises(EditorError):
                self.repository.save_sutra(self.sutra_payload(meaning="Rejected edit"))
        self.assertEqual(path.read_bytes(), original)

    def test_undo_restores_last_save_and_bundle(self):
        path = self.project / "content/locales/it/chapter_1.json"
        original = path.read_bytes()
        bundle = self.project / "data/content.bundle.js"
        original_bundle = bundle.read_bytes()
        result = self.repository.save_sutra(self.sutra_payload(meaning="Undo this edit"))
        self.assertTrue(result["data"].get("undoAvailable"))
        result = self.repository.undo_last_save({"revision": result["data"]["revision"]})
        self.assertEqual(path.read_bytes(), original)
        self.assertEqual(bundle.read_bytes(), original_bundle)
        self.assertFalse(result["data"]["undoAvailable"])

    def test_undo_refuses_external_change(self):
        result = self.repository.save_sutra(self.sutra_payload(meaning="First edit"))
        self.assertTrue(result["data"].get("undoAvailable"))
        path = self.project / "content/locales/it/chapter_1.json"
        data = json.loads(path.read_text())
        data["subtitle"] = "External edit"
        path.write_text(json.dumps(data, ensure_ascii=False))
        current = self.repository.editor_data()
        self.assertFalse(current["undoAvailable"])
        with self.assertRaises(EditorError):
            self.repository.undo_last_save({"revision": current["revision"]})
        self.assertEqual(json.loads(path.read_text())["subtitle"], "External edit")

    def test_revision_status_and_explicit_review(self):
        data = self.repository.editor_data()
        self.assertEqual(data["content"]["en"][0].get("reviewStatus"), "needsReview")
        original = (self.project / "content/locales/en/chapter_1.json").read_bytes()
        result = self.repository.mark_reviewed({"locale":"en", "chapterId":"chapter_1",
                                              "revision":data["revision"]})
        self.assertEqual(result["data"]["content"]["en"][0]["reviewStatus"], "current")
        self.assertEqual((self.project / "content/locales/en/chapter_1.json").read_bytes(), original)

    def test_sanskrit_edit_invalidates_review_of_affected_chapter(self):
        data = self.repository.editor_data()
        self.repository.mark_reviewed({"locale": "en", "chapterId": "chapter_1", "revision": data["revision"]})
        self.assertEqual(self.repository.editor_data()["content"]["en"][0]["reviewStatus"], "current")
        payload = self.sutra_payload(sanskrit="atha yogānuśāsanaṃ")
        self.repository.save_sutra(payload)
        self.assertEqual(self.repository.editor_data()["content"]["en"][0]["reviewStatus"], "needsReview")

    def test_cross_origin_and_non_json_requests_rejected(self):
        server = create_server(self.project, "127.0.0.1", 0)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        url = f"http://127.0.0.1:{server.server_address[1]}/api/sutra"
        payload = self.sutra_payload(meaning="Rejected remote edit")
        payload["revision"] = self.repository.editor_data().get("revision")
        original = (self.project / "content/locales/it/chapter_1.json").read_bytes()
        try:
            for headers in [{"Content-Type":"text/plain"},
                            {"Content-Type":"application/json", "Origin":"https://example.org"},
                            {"Content-Type":"application/json", "Host":"example.org",
                             "Origin":"http://example.org"}]:
                with self.subTest(headers=headers):
                    request = Request(url, json.dumps(payload).encode(), headers=headers)
                    with self.assertRaises(HTTPError) as error:
                        urlopen(request, timeout=10)
                    self.assertIn(error.exception.code, (400, 403, 415))
            self.assertEqual((self.project / "content/locales/it/chapter_1.json").read_bytes(), original)
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)

    def test_http_server_exposes_admin_and_api(self) -> None:
        server = create_server(self.project, "127.0.0.1", 0)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base_url = f"http://127.0.0.1:{server.server_address[1]}"
        try:
            with urlopen(f"{base_url}/admin/", timeout=5) as response:
                html = response.read().decode("utf-8")
            self.assertIn("Content Editor", html)

            with urlopen(f"{base_url}/api/editor-data", timeout=5) as response:
                data = json.loads(response.read().decode("utf-8"))
            self.assertEqual(data["defaultLocale"], "it")
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)


if __name__ == "__main__":
    unittest.main()
