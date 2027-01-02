#!/usr/bin/env python3

# Run the whole monthly migration from a Google Drive link (or a zip already downloaded):
# download and extract the sprite pack, generate the migration, apply it in local then on the server, and commit it.

# NOTE: Every step already done is skipped, so the same command can be run again after a failure.
# NOTE: The server is only modified after an explicit confirmation.

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile

import requests
from dotenv import dotenv_values

# GLOBAL VARIABLES

# NOTE: These paths are the ones read by the scripts 8 and 9.
WORKSPACE_PATH = Path(r"C:\Users\Dylan\Temporaire\Fusion")
BEFORE_PATH = WORKSPACE_PATH / "before"
AFTER_PATH = WORKSPACE_PATH / "after"
NEXT_PATH = WORKSPACE_PATH / "next"
POKEMON_PATH = WORKSPACE_PATH / "pokemon"
CREDITS_NAME = "Sprite_Credits.csv"

MIGRATIONS_PATH = Path("./migration")
STATE_PATH = Path("./tmp/state.json")
ENV_PATHS = {"local": Path("./tmp/.env"), "server": Path("./tmp/.env.migration")}
LOCAL_HOSTS = ("localhost", "127.0.0.1")

VERSION_FILE_NAME = "version.txt"
SPRITE_PATTERN = re.compile(r"CustomBattlers/(\d+\.\d+[a-z]*\.png)")
PACK_NAME_PATTERN = re.compile(r"1-(\d+)")
MINIMUM_SPRITE_RATIO = 0.95


# HELPER FUNCTIONS


def confirm(question: str, expected: str = "y") -> None:
    if input(f"\n{question} [{expected}/N] ").strip().lower() != expected:
        sys.exit("Stopped. Run the same command again to resume.")


def load_target_env(target: str) -> dict[str, str]:
    path = ENV_PATHS[target]
    values = {key: value for key, value in dotenv_values(path).items() if value}

    for name in ("POSTGRES_HOST", "MINIO_HOST"):
        if name not in values:
            sys.exit(f"{name} is missing in {path}.")

        if (values[name] in LOCAL_HOSTS) != (target == "local"):
            sys.exit(f"{name} in {path} doesn't match the {target} target.")

    return values


def run_script(name: str, version_from: int, version_to: int, target: str) -> None:
    # NOTE: load_dotenv doesn't override existing variables, so these values win over configuration/.env.
    env = {
        **os.environ,
        **load_target_env(target),
        "PYTHONPATH": str(Path.cwd()),
    }
    subprocess.run([sys.executable, f"script/{name}", str(version_from), str(version_to)], env=env, check=True)


# PACK FUNCTIONS


def parse_pack_version(name: str) -> int:
    match = PACK_NAME_PATTERN.search(name)

    if match is None:
        sys.exit(f"Can't find the pack version in '{name}', expected a name like 'Full Sprite pack 1-132 (...).zip'.")

    return int(match.group(1))


def download_pack(link: str) -> Path:
    match = re.search(r"/d/([\w-]+)|[?&]id=([\w-]+)", link)

    if match is None:
        sys.exit(f"'{link}' is neither an existing file nor a Google Drive link.")

    response = requests.get(
        "https://drive.usercontent.google.com/download",
        params={"id": match.group(1) or match.group(2), "export": "download", "confirm": "t"},
        stream=True,
        timeout=60,
    )
    response.raise_for_status()
    name = re.search(r'filename="([^"]+)"', response.headers.get("Content-Disposition", ""))

    if name is None:
        sys.exit("Google Drive didn't return a file (private link or quota exceeded), download it manually instead.")

    path = WORKSPACE_PATH / f"1-{parse_pack_version(name.group(1))}.zip"
    size = int(response.headers.get("Content-Length", 0))

    if path.exists() and path.stat().st_size == size:
        response.close()
        return path

    partial_path = path.with_suffix(".part")
    downloaded = 0

    with partial_path.open("wb") as file:
        for chunk in response.iter_content(chunk_size=4 * 1024 * 1024):
            file.write(chunk)
            downloaded += len(chunk)
            print(f"\rDownloading {name.group(1)}: {downloaded >> 20}/{size >> 20} MB", end="", flush=True)

    print()

    if size and downloaded != size:
        sys.exit("The download is incomplete.")

    partial_path.replace(path)
    return path


def find_versions(version_to: int) -> tuple[int, int]:
    versions = [tuple(map(int, path.name.split("_"))) for path in MIGRATIONS_PATH.iterdir() if path.is_dir()]

    for version in versions:
        if version[1] == version_to:
            return version

    version_from = max(version[1] for version in versions)

    if version_to < version_from:
        sys.exit(f"The pack {version_to} is older than the last migration ({version_from}).")

    return version_from, version_to


def read_folder_version(path: Path) -> int | None:
    version_path = path / VERSION_FILE_NAME
    return int(version_path.read_text()) if version_path.exists() else None


def extract_pack(pack_path: Path, version_to: int) -> None:
    if NEXT_PATH.exists():
        shutil.rmtree(NEXT_PATH)

    NEXT_PATH.mkdir()

    with ZipFile(pack_path) as pack:
        sprites = [(entry, match[1]) for entry in pack.namelist() if (match := SPRITE_PATTERN.fullmatch(entry))]
        previous_count = sum(1 for _ in AFTER_PATH.glob("*.png"))

        if len(sprites) < previous_count * MINIMUM_SPRITE_RATIO:
            sys.exit(f"The pack has only {len(sprites)} sprites but the previous one has {previous_count}.")

        for index, (entry, name) in enumerate(sprites, start=1):
            (NEXT_PATH / name).write_bytes(pack.read(entry))

            if index % 1000 == 0 or index == len(sprites):
                print(f"\rExtracting: {index}/{len(sprites)}", end="", flush=True)

        print()
        (NEXT_PATH / CREDITS_NAME).write_bytes(pack.read(CREDITS_NAME))

    (NEXT_PATH / VERSION_FILE_NAME).write_text(str(version_to))


def prepare_folders(pack_path: Path, version_from: int, version_to: int) -> None:
    # NOTE: The rotation was interrupted between its two renames.
    if not AFTER_PATH.exists() and read_folder_version(NEXT_PATH) == version_to:
        NEXT_PATH.rename(AFTER_PATH)

    if read_folder_version(AFTER_PATH) != version_to:
        after_version = read_folder_version(AFTER_PATH)

        if after_version is None:
            confirm(f"Does {AFTER_PATH} contain the pack {version_from}?")
        elif after_version != version_from:
            sys.exit(f"{AFTER_PATH} contains the pack {after_version} instead of {version_from}.")

        extract_pack(pack_path, version_to)

        print("Replacing the before folder by the after folder...")
        if BEFORE_PATH.exists():
            shutil.rmtree(BEFORE_PATH)
        AFTER_PATH.rename(BEFORE_PATH)
        NEXT_PATH.rename(AFTER_PATH)

    shutil.copyfile(AFTER_PATH / CREDITS_NAME, WORKSPACE_PATH / CREDITS_NAME)


# STATE FUNCTIONS


# NOTE: The script 9 skips what the state marks as done, so it must be reset between the local and the server.
# It keeps the unknown keys, so the target tells which one the progress belongs to after an interruption.
def reset_state(version: str, target: str) -> None:
    state = {
        "pokemon": 0,
        "pokemon_family": False,
        "creator": False,
        "fusion": "1.0",
        "fusion_creator": False,
        "version": version,
        "target": target,
    }
    STATE_PATH.write_text(json.dumps(state, indent=2), encoding="utf-8")


def prepare_state(version: str) -> str:
    state = json.loads(STATE_PATH.read_text(encoding="utf-8")) if STATE_PATH.exists() else {}

    if state.get("version") != version:
        reset_state(version, "local")
        return "local"

    if state.get("target") not in ENV_PATHS:
        sys.exit(f"The migration {version} was already started manually, finish it with just migration-apply.")

    return state["target"]


# MIGRATION FUNCTIONS


def show_summary(migration_path: Path) -> None:
    def load(name: str) -> list | dict:
        return json.loads((migration_path / name).read_text(encoding="utf-8"))

    fusions = load("fusions.json").values()
    pokemons = load("pokemons.json")

    print(f"\nMigration {migration_path.name}")
    for action in ("ADD", "MOVE", "REMOVE"):
        print(f"  Fusions {action}: {sum(len(actions.get(action, [])) for actions in fusions)}")
    print(f"  New creators: {len(load('creators.json'))}")
    print(f"  New pokemons: {len(pokemons)}")

    if pokemons:
        print(f"\nNew pokemons need a manual update in {migration_path} before going further:")
        print("  - pokemon_families.json")
        print("  - name_separator_index in pokemons.json")
        print(f"  - their sprites in {POKEMON_PATH}")


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("Usage: just migration-run <google drive link or zip path>")

    # NOTE: Check both targets first to not fail in the middle of the migration.
    hosts = {target: load_target_env(target)["POSTGRES_HOST"] for target in ENV_PATHS}

    source = Path(sys.argv[1])
    pack_path = source if source.is_file() else download_pack(sys.argv[1])
    version_from, version_to = find_versions(parse_pack_version(pack_path.name))
    migration_path = MIGRATIONS_PATH / f"{version_from}_{version_to}"
    print(f"Migration from {version_from} to {version_to}")

    prepare_folders(pack_path, version_from, version_to)

    # NOTE: Generating again would create new fusion ids, which would differ between the local and the server.
    # fusions.json is the last file written, so the generation is complete when it exists.
    if not (migration_path / "fusions.json").exists():
        run_script("8.generate_sprite_pack_migration.py", version_from, version_to, "local")

    show_summary(migration_path)

    if prepare_state(migration_path.name) == "local":
        confirm("Apply it in local?")
        run_script("9.apply_sprite_pack_migration.py", version_from, version_to, "local")
        reset_state(migration_path.name, "server")

    confirm(f"Check the result in local. Apply it on the server ({hosts['server']})?", expected="server")
    run_script("9.apply_sprite_pack_migration.py", version_from, version_to, "server")

    subprocess.run(["git", "status", "--short", "--branch"], check=True)
    confirm("Commit and push everything listed above on this branch?")
    subprocess.run(["just", "migration-commit", str(version_to)], check=True)


if __name__ == "__main__":
    main()
