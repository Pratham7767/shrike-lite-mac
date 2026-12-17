# Two designs, one folder

| Folder | Design | Typical-corner speed | Board status |
|---|---|---|---|
| `mac_2stage/` | Original MAC: multiply in one clock, add in the next | 62.6 MHz (WNS +4.0 ns at 50 MHz) | Tested on the Shrike Lite, `RESULT: PASS` |
| `mac_pipelined/` | 4-stage pipeline: two partial products → product → low 16-bit add → high 16-bit add | 71.7 MHz (WNS +6.1 ns at 50 MHz) | Simulation passes (11 862 checks); not yet run on the board |

Each folder has everything needed:

* `*.v` — the whole design in one Verilog file (top module marked `(* top *)`)
* `mac_shrike.sdc` — 50 MHz clock constraint
* `mac_shrike.bin` — ready-built bitstream for the RP2040 (Go Configure v6.56, SLG47910V Rev BB)

Both designs use the same pins and the same SPI commands, so the same `firmware/micropython/` files work with either.

## Show it in Go Configure (about 5 minutes per design)

1. Open **Go Configure Software Hub** → **Start new project** → part **SLG47910V (Rev BB)** → give it the folder's name → **Create**.
2. Click **FPGA Editor**. In the Sources panel: right-click **Custom Code → Import → Custom Module** and pick the `.v` file; right-click **Timing Constraints → Import → Timing Constraints** and pick `mac_shrike.sdc`.
3. **Synthesize**, then open **I/O Planner** and type these signal names into the PORT column:

   | Signal | Pin function | Signal | Pin function |
   |---|---|---|---|
   | `clk` | OSC_CLK | `clk_en` | OSC_EN |
   | `spi_sck` | GPIO3_IN | `spi_ss_n` | GPIO4_IN |
   | `spi_mosi` | GPIO5_IN | `rst_n` | GPIO18_IN |
   | `spi_miso` | GPIO6_OUT | `spi_miso_en` | GPIO6_OE |
   | `led` | GPIO16_OUT | `led_en` | GPIO16_OE |

4. **Generate Bitstream** (about 2 minutes), then **Resources Report** and **Timing Analysis**. Check that *Constrained Period* reads 20000 ps; compare WNS and Max Frequency between the two designs.
5. Optional: change the corner in **Options → Settings → Generate Bitstream → Timing Analysis Conditions** (Slow Case 1/2) and build again.

The full walk-through with screenshots is [`docs/report/demo_guide.pdf`](../docs/report/demo_guide.pdf).

## Run it on the board

Copy the folder's `mac_shrike.bin` plus `firmware/micropython/main.py`, `shrike_mac.py`, `mac_protocol.py` to the Shrike Lite (Thonny), run `main.py`, and look for `RESULT: PASS`.
