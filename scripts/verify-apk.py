import json, sys
from pathlib import Path
from zipfile import ZipFile

apk = Path(sys.argv[1])
root = Path("out")
files = [p for p in root.rglob("*") if p.is_file()]
assert (root / "index.html").is_file() and files
with ZipFile(apk) as archive:
    assert archive.testzip() is None
    for file in files:
        name = "assets/public/" + file.relative_to(root).as_posix()
        assert archive.read(name) == file.read_bytes(), name
    config = json.loads(archive.read("assets/capacitor.config.json"))
    assert config["appId"] == "dev.fabesa.handydocs", config
    assert not config.get("server", {}).get("url"), config
    assert not config.get("server", {}).get("allowNavigation"), config
    assert config.get("server", {}).get("cleartext") is False, config
print(f"Verified {len(files)} bundled offline assets and local Android configuration.")
