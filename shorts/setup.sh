#!/bin/bash
# Installs the free tools: three.js, Kokoro voice (Apache-2.0). About a minute.
set -e; cd "$(dirname "$0")"
npm install --no-audit --no-fund --silent
B=https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main; mkdir -p models/kokoro/onnx
for f in config.json tokenizer.json tokenizer_config.json onnx/model_quantized.onnx; do [ -s models/kokoro/$f ] || curl -sSfL --retry 3 -o models/kokoro/$f $B/$f; done
python3 -c 'import numpy' 2>/dev/null || pip install -q numpy
echo ready
