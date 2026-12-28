from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def javascript_json(value: Any) -> str:
    return json.dumps(
        value,
        ensure_ascii=False,
        separators=(",", ":"),
    ).replace("</", "<\\/")


def load_application_data() -> dict[str, Any]:
    catalog = read_json(ROOT / "content/catalog.json")
    locales: dict[str, Any] = {}
    for locale in catalog["supportedLocales"]:
        locale_root = ROOT / "content/locales" / locale
        locales[locale] = {
            "ui": read_json(locale_root / "ui.json"),
            "chapters": [
                read_json(locale_root / f"{chapter['id']}.json")
                for chapter in read_json(ROOT / "content/chapters.json")
                if (locale_root / f"{chapter['id']}.json").exists()
            ],
        }
    return {
        "catalog": catalog,
        "chapters": read_json(ROOT / "content/chapters.json"),
        "sutras": read_json(ROOT / "content/sutras.json"),
        "voices": read_json(ROOT / "content/voices.json"),
        "audioManifest": read_json(ROOT / "content/audio_manifest.json"),
        "locales": locales,
    }


def validate() -> None:
    subprocess.run(
        [sys.executable, str(ROOT / "scripts/validate_content.py")],
        check=True,
    )


def write_bundle(data: dict[str, Any]) -> Path:
    bundle = f"window.SUTRA_BY_HEART_DATA = {javascript_json(data)};\n"
    output = ROOT / "data/content.bundle.js"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(bundle, encoding="utf-8")
    return output


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build the Sutra by Heart content bundle.")
    return parser.parse_args()


def main() -> None:
    parse_arguments()
    validate()
    data = load_application_data()
    print(write_bundle(data))


if __name__ == "__main__":
    main()
