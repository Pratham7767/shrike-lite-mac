#!/usr/bin/env sh
# Open-source timing cross-check for the Shrike Lite MAC.
#
# This is NOT the Renesas flow. The SLG47910 has no open-source timing model,
# so this places and routes the same RTL on Lattice iCE40 parts (LUT4 + carry
# chain, similar size) to find WHICH path is critical and roughly how deep it is.
# The authoritative frequency is the Go Configure "Timing Analysis" report.
#
# Needs: python3 -m pip install yowasp-yosys yowasp-nextpnr-ice40
# Usage: ./run_open_timing.sh     (writes *.log next to this script)
set -e
cd "$(dirname "$0")"
SRC=../../ffpga/src
FILES="$SRC/spi_byte_target.v $SRC/mac_core.v $SRC/top.v"

# 1) Generic 5-input-LUT mapping (no carry chains) + longest LUT path
yowasp-yosys -q -l lut5_depth.log -p "read_verilog $FILES; synth -top top -flatten -lut 5; stat; ltp -noff"

# 2) iCE40 synthesis + place-and-route at 50 MHz, 3 seeds per part
yowasp-yosys -q -l ice40_synth.log -p "read_verilog $FILES; synth_ice40 -top top -json top_ice40.json; stat"
: > fmax_summary.txt
for dev in "hx1k tq144" "lp1k qn84" "up5k sg48"; do
  set -- $dev
  for seed in 1 2 3; do
    yowasp-nextpnr-ice40 --$1 --package $2 --json top_ice40.json --freq 50 --seed $seed \
      --pcf-allow-unconstrained -l pnr_$1_seed$seed.log >/dev/null 2>&1 || true
    printf '%s seed %s: %s\n' "$1" "$seed" \
      "$(grep 'Max frequency for clock' pnr_$1_seed$seed.log | tail -1 | sed 's/.*: //')" >> fmax_summary.txt
  done
done
rm -f top_ice40.json
cat fmax_summary.txt
