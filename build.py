"""Build the editable web game in dist/ without rewriting the shipped snapshot."""
import argparse
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent


def build():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("esbuild", nargs="?", default="esbuild", help="path to esbuild (tested with 0.28.2)")
    parser.add_argument("--dev", action="store_true", help="keep readable names and emit a source map")
    parser.add_argument("--test", action="store_true", help="run release regression checks with Node.js")
    args = parser.parse_args()
    output = ROOT / ("dist-dev" if args.dev else "dist")
    executable = shutil.which(args.esbuild)
    if not executable:
        parser.error("Provide the path to an existing esbuild executable")
    if output.is_symlink() or (output.exists() and any(p.is_symlink() for p in output.rglob("*"))):
        parser.error("Build output must be a local directory without symlinks")
    flags = ["--sourcemap"] if args.dev else ["--minify", "--legal-comments=inline"]
    common = [
        str(Path(executable).absolute()), "--bundle", "--target=es2022", "--loader:.glsl=text",
        "--alias:three=./vendor/three/build/three.module.js",
        "--alias:jsm=./vendor/three/jsm",
    ]
    if args.test:
        if not shutil.which("node"):
            parser.error("--test requires Node.js")
        tests = subprocess.run([*common, "tests/regression.js", "--platform=node", "--define:window=globalThis"],
                               cwd=ROOT, check=True, stdout=subprocess.PIPE)
        subprocess.run(["node", "--input-type=commonjs"], input=tests.stdout, cwd=ROOT, check=True)
    subprocess.run([*common, "src/main.js", "--format=iife", f"--outfile={output.name}/game.js", *flags],
                   cwd=ROOT, check=True)
    for name in ("index.html", "style.css", "LICENSES.txt"):
        shutil.copyfile(ROOT / name, output / name)
    shutil.copytree(ROOT / "assets", output / "assets", dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns(".*"))


if __name__ == "__main__":
    build()
