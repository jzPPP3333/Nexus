import json
import sys


def main() -> None:
    raw = sys.stdin.read() or "{}"
    payload = json.loads(raw)
    text = str(payload.get("text", ""))
    lines = text.splitlines()
    non_empty = [ln for ln in lines if ln.strip()]
    print(json.dumps({
        "totalLines": len(lines),
        "nonEmptyLines": len(non_empty),
        "chars": len(text),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
