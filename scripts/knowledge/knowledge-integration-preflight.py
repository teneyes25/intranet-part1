#!/usr/bin/env python3
"""Read-only, pairwise overlap screening for exact Git commit IDs.

Does not fetch, checkout, merge, change refs or write to the Git object store.
Not a full merge, build, schema validation or security/acceptance test.
"""
import argparse
import json
import pathlib
import re
import subprocess
import tempfile

MAX_BLOB = 2 * 1024 * 1024
COMMIT = re.compile(r"(?:[0-9a-f]{40}|[0-9a-f]{64})\Z")


def git(repo, *args):
    return subprocess.check_output(["git", "-C", repo, *args], stderr=subprocess.PIPE)


def commit(repo, sha):
    if not COMMIT.fullmatch(sha):
        raise ValueError("provide a full lowercase commit SHA")
    resolved = git(repo, "rev-parse", "--verify", sha + "^{commit}").decode().strip()
    if resolved != sha:
        raise ValueError("not an exact commit ID")
    return sha


def changed(repo, base, head):
    raw = git(repo, "diff", "--no-renames", "--name-only", "-z", base, head, "--")
    return set(raw.split(b"\0")) - {b""}


def entry(repo, sha, path):
    raw = git(repo, "--literal-pathspecs", "ls-tree", "-z", sha, "--", path)
    if not raw:
        return None
    rows = raw.rstrip(b"\0").split(b"\0")
    if len(rows) != 1:
        return ("unknown", "", "")
    meta, name = rows[0].split(b"\t", 1)
    if name != path:
        return ("unknown", "", "")
    return tuple(meta.decode("ascii").split())


def inspect(repo, base, left, right, path):
    rows = [entry(repo, sha, path) for sha in (base, left, right)]
    if rows[1] == rows[2] and rows[1] is not None:
        return "IDENTICAL_ENTRY"
    if any(row is None for row in rows):
        return "NOT_RUN_ADD_DELETE"
    if any(row[0] not in {"100644", "100755"} or row[1] != "blob" for row in rows):
        return "NOT_RUN_NONREGULAR"
    if len(set(row[0] for row in rows)) != 1:
        return "NOT_RUN_MODE_CHANGE"
    blobs = []
    for _, _, sha in rows:
        if int(git(repo, "cat-file", "-s", sha)) > MAX_BLOB:
            return "NOT_RUN_LARGE"
        data = git(repo, "cat-file", "blob", sha)
        try:
            data.decode("utf-8")
        except UnicodeDecodeError:
            return "NOT_RUN_BINARY"
        if b"\0" in data:
            return "NOT_RUN_BINARY"
        blobs.append(data)
    with tempfile.TemporaryDirectory() as temp:
        names = [pathlib.Path(temp) / name for name in ("base", "left", "right")]
        for name, data in zip(names, blobs):
            name.write_bytes(data)
        result = subprocess.run(
            ["git", "merge-file", "--stdout", "--diff3",
             str(names[1]), str(names[0]), str(names[2])],
            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, check=False,
        )
    if result.returncode == 0:
        return "TEXT_CLEAN"
    if 1 <= result.returncode <= 127:
        return "TEXT_CONFLICT"
    return "NOT_RUN_MERGE_ERROR"


def compare(repo, left, right):
    left, right = commit(repo, left), commit(repo, right)
    bases = git(repo, "merge-base", "--all", left, right).decode().splitlines()
    if len(bases) != 1:
        raise ValueError("requires exactly one merge base")
    base = bases[0]
    a, b = changed(repo, base, left), changed(repo, base, right)
    overlap = [{"path": p.decode("utf-8", errors="backslashreplace"),
                "status": inspect(repo, base, left, right, p)}
               for p in sorted(a & b)]
    return {"base": base, "left": left, "right": right,
            "left_changed": len(a), "right_changed": len(b),
            "overlap": overlap,
            "scope": "pairwise text screening only; rename treated as add/delete; "
                     "no runtime, semantic, migration, security or multi-way acceptance"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", default=".")
    parser.add_argument("left")
    parser.add_argument("right")
    args = parser.parse_args()
    try:
        report = compare(args.repo, args.left, args.right)
    except (subprocess.CalledProcessError, ValueError, OSError) as error:
        parser.exit(3, f"Preflight NOT_RUN: {error}\n")
    print(json.dumps(report, ensure_ascii=True, indent=2))
    return 2 if any(r["status"] not in {"TEXT_CLEAN", "IDENTICAL_ENTRY"}
                    for r in report["overlap"]) else 0


if __name__ == "__main__":
    raise SystemExit(main())
