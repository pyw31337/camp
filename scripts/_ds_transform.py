import hashlib
import pathlib
import sys

TWINS = ["design/renewal/app.js", "camping-atlas/public/app.js"]

REPLACEMENTS = [
    (
        """function qualityOrder(items, { distance = false } = {}) {""",
        """function qualityOrder(items, { distance = false, explicit = false } = {}) {""",
    ),
    (
        """    if (a[2] === 0) return qualityShuffleKey(a[0]) - qualityShuffleKey(b[0]);""",
        """    // explicit(사용자가 고른 저렴한순/이름순 등)에서는 버킷 안 입력 순서를
    // 그대로 둔다. 셔플하면 선택한 정렬이 화면에서 무효가 된다(C-2 잔여).
    // 버킷 순서 자체(동계 휴장·정보 부족 후순위)는 explicit에서도 유지한다.
    if (a[2] === 0 && !explicit) return qualityShuffleKey(a[0]) - qualityShuffleKey(b[0]);""",
    ),
    (
        """  return { shown: qualityOrder(shown.map((x) => x.c), { distance: S.listSort === "near" }).map((c) => byCamp.get(c)) };""",
        """  return { shown: qualityOrder(shown.map((x) => x.c), { distance: S.listSort === "near", explicit: S.listSort === "fee" || S.listSort === "name" }).map((c) => byCamp.get(c)) };""",
    ),
    (
        """  const all = qualityOrder(list.filter(test), { distance: S.sort === "near" && Boolean(nearPt) });""",
        """  const all = qualityOrder(list.filter(test), { distance: S.sort === "near" && Boolean(nearPt), explicit: S.sort === "name" });""",
    ),
]


def main() -> int:
    args = [a for a in sys.argv[1:] if a != "--check"]
    check_only = "--check" in sys.argv[1:]
    if len(args) != 1:
        print("usage: transform.py <root> [--check]")
        return 2
    root = pathlib.Path(args[0])
    texts = {}
    for rel in TWINS:
        p = root / rel
        if not p.is_file():
            print(f"FAIL missing {p}")
            return 1
        texts[rel] = p.read_text(encoding="utf-8")
    digests = {hashlib.md5(t.encode()).hexdigest() for t in texts.values()}
    if len(digests) != 1:
        print(f"FAIL twins not byte-identical before patch: {digests}")
        return 1
    print(f"twins identical before: md5 {digests.pop()}")

    patched = {}
    for rel, text in texts.items():
        out = text
        for i, (old, new) in enumerate(REPLACEMENTS, 1):
            n = out.count(old)
            if n != 1:
                print(f"FAIL {rel} anchor#{i} count={n} (expected 1; main moved or already applied)")
                return 1
            out = out.replace(old, new)
        patched[rel] = out
    digests = {hashlib.md5(t.encode()).hexdigest() for t in patched.values()}
    if len(digests) != 1:
        print("FAIL twins diverge after patch")
        return 1
    print(f"twins identical after:  md5 {digests.pop()}")
    if check_only:
        print("check-only: no files written")
        return 0
    for rel, out in patched.items():
        (root / rel).write_text(out, encoding="utf-8")
        print(f"wrote {rel}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
