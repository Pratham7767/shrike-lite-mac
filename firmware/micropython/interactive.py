# interactive.py -- type your own numbers, the FPGA does the multiply-accumulate.
#
# Run in Thonny:  BITSTREAM = "pipelined_mac_shrike.bin"; exec(open('interactive.py').read())
# (or "2stage_mac_shrike.bin"; default below). Then type:  a b   e.g.  12 -7
#   c = clear the accumulator, r = read it, q = quit

import time
import gc
import shrike
import mac_protocol as P
from shrike_mac import ShrikeMac

try:
    BITSTREAM
except NameError:
    BITSTREAM = "pipelined_mac_shrike.bin"

print("Loading", BITSTREAM, "into the FPGA ...")
gc.collect(); shrike.flash(BITSTREAM)
time.sleep_ms(100)
m = ShrikeMac()
m.reset_logic()
m.clear()
model = 0
print("Ready. FPGA computes acc = acc + a*b  (a, b from -128 to 127)")
print("Type:  a b   (e.g. 12 -7)    c = clear   r = read   q = quit")

while True:
    try:
        line = input("a b > ").strip().lower()
    except (EOFError, KeyboardInterrupt):
        break
    if not line:
        continue
    if line in ("q", "quit", "exit"):
        break
    if line in ("c", "clear"):
        m.clear()
        model = 0
        print("  cleared, acc = 0")
        continue
    if line in ("r", "read"):
        acc, st = m.read()
        print("  FPGA acc =", acc, " status", P.describe_status(st))
        continue
    parts = line.replace(",", " ").split()
    if len(parts) != 2:
        print("  please type two numbers, e.g. 12 -7")
        continue
    try:
        a, b = int(parts[0]), int(parts[1])
        m.mac(a, b)
    except (ValueError, RuntimeError) as e:
        print("  rejected:", e)
        continue
    model, ovf = P.mac_model(model, a, b)
    acc, st = m.read()
    print("  %d x %d = %d   ->  FPGA acc = %d   (Python model %d)  %s%s" % (
        a, b, a * b, acc, model, "MATCH" if acc == model else "MISMATCH",
        "  OVERFLOW" if st & P.ST_OVF else ""))
print("bye")
