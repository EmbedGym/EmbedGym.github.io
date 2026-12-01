#!/usr/bin/env bash
# Builds a teaser sketch (Arduino Mega unless a board is given) with -Og and without LTO, so every statement keeps
# its own DWARF line and the recorded line path follows the source.
#   bash scripts/teaser/build-firmware.sh scripts/teaser/water arduino:avr:uno
set -euo pipefail
dir="$1"
fqbn="${2:-arduino:avr:mega}"
opt="${3:--Og}"  # -O0 keeps every statement, in source order
arduino-cli compile -b "$fqbn" --output-dir "$dir/build" \
  --build-property "compiler.c.flags=-c -g $opt -std=gnu11 -ffunction-sections -fdata-sections -MMD" \
  --build-property "compiler.cpp.flags=-c -g $opt -std=gnu++11 -fpermissive -fno-exceptions -ffunction-sections -fdata-sections -fno-threadsafe-statics -Wno-error=narrowing -MMD" \
  --build-property "compiler.c.elf.flags=$opt -g -Wl,--gc-sections" \
  "$dir/code"
