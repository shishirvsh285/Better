import json
from pathlib import Path

# --- Configuration ---
INPUT_DIR = Path("./individual-courses")   # folder containing your .ndjson files
OUTPUT_FILE = Path("./merged_courses.json")


def load_ndjson(path: Path) -> list[dict]:
    """Read a newline-delimited JSON file into a list of dicts."""
    records = []
    with path.open("r", encoding="utf-8") as f:
        for line_no, line in enumerate(f, start=1):
            line = line.strip()
            if not line:
                continue
            try:
                records.append(json.loads(line))
            except json.JSONDecodeError as e:
                print(f"  ⚠ Skipping bad line {line_no} in {path.name}: {e}")
    return records


def main():
    if not INPUT_DIR.exists():
        raise SystemExit(f"Input directory not found: {INPUT_DIR.resolve()}")

    ndjson_files = sorted(INPUT_DIR.glob("*.ndjson"))
    if not ndjson_files:
        raise SystemExit(f"No .ndjson files found in {INPUT_DIR.resolve()}")

    merged = {}
    for path in ndjson_files:
        key = path.stem  # filename without extension, e.g. "physics"
        print(f"Reading {path.name} -> key '{key}'")
        merged[key] = load_ndjson(path)
        print(f"  {len(merged[key])} records")

    with OUTPUT_FILE.open("w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=2)

    total = sum(len(v) for v in merged.values())
    print(f"\nDone. Wrote {len(merged)} departments, {total} total records to {OUTPUT_FILE.resolve()}")


if __name__ == "__main__":
    main()