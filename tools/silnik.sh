#!/usr/bin/env bash
# Pobiera bibliotekę rozpoznawania mowy na Androida (sherpa-onnx, Apache-2.0) i sprawdza jej sumę.
set -euo pipefail
cd "$(dirname "$0")/.."
sum=0a8a733aeec4da28f0a22375606ee1c7d8b9c7125babd707a9a0d4e3a3975087
f=android/app/libs/sherpa-onnx.aar; mkdir -p android/app/libs
echo "$sum  $f" | sha256sum -c --status 2>/dev/null && exit 0
curl -sSfL --retry 4 -o "$f" https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-static-link-onnxruntime-2.0.4.aar
echo "$sum  $f" | sha256sum -c
