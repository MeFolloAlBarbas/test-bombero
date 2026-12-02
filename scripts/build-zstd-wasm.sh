#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/monkey/vendor/zstd-go"
OUT="$ROOT/monkey/vendor/zstd"
GO_BIN="${GO:-go}"
GOROOT_DIR="$("$GO_BIN" env GOROOT)"
GO_VERSION="$("$GO_BIN" version)"
if ! "$GO_BIN" version | grep -Eq 'go1\.(2[3-9]|[3-9][0-9])'; then
  echo "Se necesita Go 1.23 o posterior para reconstruir el decodificador WASM." >&2
  exit 1
fi
cp "$GOROOT_DIR/misc/wasm/wasm_exec.js" "$OUT/wasm_exec.js"
(cd "$SRC" && GOOS=js GOARCH=wasm "$GO_BIN" build -trimpath -ldflags='-s -w' -o "$OUT/decoder.wasm" ./cmd/decoder)
echo "Decodificador Monkey Zstandard compilado con $GO_VERSION: $OUT/decoder.wasm"
