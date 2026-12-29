import contextlib
import hashlib
import io
import importlib.util
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]

def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / filename)
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result

build = module('locale_build', 'build.py')
validator = module('locale_validator', 'validate_content.py')

class LocaleTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        shutil.copytree(ROOT / 'content', self.root / 'content')
        shutil.copytree(ROOT / 'schemas', self.root / 'schemas')
        (self.root / 'audio').symlink_to(ROOT / 'audio', target_is_directory=True)
        catalog = json.loads((self.root / 'content/catalog.json').read_text())
        catalog['supportedLocales'] = ['it', 'en']
        self.write('content/catalog.json', catalog)
        en = self.root / 'content/locales/en'
        if en.exists(): shutil.rmtree(en)
        en.mkdir()
        chapter = json.loads((self.root / 'content/locales/it/chapter_1.json').read_text())
        chapter['locale'] = 'en'
        self.write('content/locales/en/chapter_1.json', chapter)
        ui = json.loads((self.root / 'content/locales/it/ui.json').read_text())
        ui['metadata']['language'] = 'en'
        ui['metadata']['languageName'] = 'English'
        self.write('content/locales/en/ui.json', ui)

    def write(self, path, value):
        (self.root / path).write_text(json.dumps(value, ensure_ascii=False))

    def validate(self):
        with patch.object(validator, 'ROOT', self.root): validator.main()

    def test_build_loads_only_published_chapters(self):
        with patch.object(build, 'ROOT', self.root): data = build.load_application_data()
        self.assertEqual([c['chapterId'] for c in data['locales']['en']['chapters']], ['chapter_1'])

    def test_build_writes_content_bundle(self):
        with (
            patch.object(build, 'ROOT', self.root),
            patch.object(build, 'validate') as validate,
            patch.object(sys, 'argv', ['build.py']),
            contextlib.redirect_stdout(io.StringIO()),
        ):
            build.main()
            validate.assert_called_once_with()
            expected = build.load_application_data()
        output = self.root / 'data/content.bundle.js'
        self.assertEqual(
            output.read_text(encoding='utf-8'),
            f"window.SUTRA_BY_HEART_DATA = {build.javascript_json(expected)};\n",
        )
        self.assertFalse((self.root / 'dist').exists())

    def test_partial_locale_is_valid(self):
        self.validate()

    def test_missing_source_chapter_is_rejected(self):
        (self.root / 'content/locales/it/chapter_2.json').unlink()
        with self.assertRaises(ValueError): self.validate()

    def test_incomplete_translated_chapter_is_rejected(self):
        path = self.root / 'content/locales/en/chapter_1.json'
        data = json.loads(path.read_text()); data['sutras'].pop()
        self.write(str(path.relative_to(self.root)), data)
        with self.assertRaisesRegex(ValueError, 'Incomplete or misordered'): self.validate()

    def test_wrong_ui_language_is_rejected(self):
        path = self.root / 'content/locales/en/ui.json'
        data = json.loads(path.read_text()); data['metadata']['language'] = 'fr'
        self.write(str(path.relative_to(self.root)), data)
        with self.assertRaisesRegex(ValueError, 'Incorrect UI locale'): self.validate()

    def test_invalid_text_direction_is_rejected(self):
        path = self.root / 'content/locales/en/ui.json'
        data = json.loads(path.read_text()); data['metadata']['direction'] = 'right'
        self.write(str(path.relative_to(self.root)), data)
        with self.assertRaisesRegex(ValueError, 'Invalid text direction'): self.validate()

    def test_missing_chapter_ui_message_is_rejected(self):
        path = self.root / 'content/locales/en/ui.json'
        data = json.loads(path.read_text()); del data['audio']['pause']
        self.write(str(path.relative_to(self.root)), data)
        with self.assertRaisesRegex(ValueError, "ui\\.json.*pause.*required"): self.validate()

    def test_missing_home_ui_message_is_rejected(self):
        path = self.root / 'content/locales/en/ui.json'
        data = json.loads(path.read_text()); del data['continuous']['resume']
        self.write(str(path.relative_to(self.root)), data)
        with self.assertRaisesRegex(ValueError, "ui\\.json.*resume.*required"): self.validate()

    def test_wrong_ui_placeholder_is_rejected(self):
        path = self.root / 'content/locales/en/ui.json'
        data = json.loads(path.read_text()); data['continuous']['trackStatus'] = '{state}: {number}, {current} of {count}'
        self.write(str(path.relative_to(self.root)), data)
        with self.assertRaisesRegex(ValueError, 'Mismatched UI placeholders continuous.trackStatus'): self.validate()

    def test_empty_translation_is_rejected(self):
        (self.root / 'content/locales/en/chapter_1.json').unlink()
        with self.assertRaises(ValueError): self.validate()

    def words_only_chapter(self):
        data = json.loads((self.root / 'content/locales/it/chapter_2.json').read_text())
        data.update(locale='en', detailsLocale='it', description=None)
        for sutra in data['sutras']:
            sutra['meaning'] = None
            sutra['explanation'] = None
        self.write('content/locales/en/chapter_2.json', data)
        return data

    def test_word_translation_can_inherit_source_details(self):
        self.words_only_chapter()
        self.validate()

    def test_source_cannot_inherit_its_own_details(self):
        data = self.words_only_chapter(); data['locale'] = 'it'
        self.write('content/locales/it/chapter_2.json', data)
        with self.assertRaisesRegex(ValueError, 'Invalid details locale'): self.validate()

    def test_unmarked_missing_meaning_is_rejected(self):
        data = self.words_only_chapter(); del data['detailsLocale']
        self.write('content/locales/en/chapter_2.json', data)
        with self.assertRaises(ValueError): self.validate()

    def test_changed_source_warns_without_blocking_build(self):
        source = self.root / 'content/locales/it/chapter_1.json'
        self.write('content/locales/en/source-revisions.json', {
            'sourceLocale': 'it',
            'chapters': {'chapter_1': hashlib.sha256(source.read_bytes()).hexdigest()},
        })
        output = io.StringIO()
        with contextlib.redirect_stdout(output): self.validate()
        self.assertNotIn('needs review', output.getvalue())
        data = json.loads(source.read_text()); data['description'] += ' Updated.'
        self.write(str(source.relative_to(self.root)), data)
        output = io.StringIO()
        with contextlib.redirect_stdout(output): self.validate()
        self.assertIn('en/chapter_1 needs review', output.getvalue())

if __name__ == '__main__': unittest.main()
