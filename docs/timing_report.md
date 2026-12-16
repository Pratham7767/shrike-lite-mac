# Timing analysis report: signed 8×8 MAC on the Shrike Lite (SLG47910)

**Design:** `acc <= acc + a × b` (a, b signed 8-bit, product signed 16-bit, accumulator signed 32-bit, wrap + sticky overflow flag), driven over the RP2040 ↔ FPGA SPI link.
**Target:** Renesas ForgeFPGA SLG47910V on the Vicharak Shrike Lite, 50 MHz on-chip oscillator.
**Tools:** Go Configure Software Hub v6.56 (ForgeFPGA Workshop) for the real result; Yosys 0.72 + nextpnr-ice40 0.11.1 for an open-source cross-check.
**Date:** 16 Dec 2026

---

## 1. Summary

| Question | Answer | Evidence |
|---|---|---|
| Does the design meet 50 MHz? | **Yes.** Worst register-to-register path ≈ **14.58 ns** against a 20 ns period, so slack ≈ **+5.42 ns** (27 % of the period spare). | Go Configure v6.56 post-route Timing Analysis, user's run 10 Nov 2026 |
| Highest clock it could run at | **68.6 MHz** achievable (period ≈ 14.58 ns) | same report, "Achievable Frequency" column |
| Which path limits it? | Almost certainly the **accumulate stage**: `acc` register → 32-bit ripple-carry adder → overflow detect → `ovf` register enable. | Open-source place-and-route on three iCE40 parts gives this path every time (section 5). Not yet confirmed in the Go Configure path list (section 7). |
| Resources | 362 / 1120 LUT5 (32 %), 163 FFs, 64 / 140 CLBs (46 %), 6 / 19 GPIOs, 0 BRAM, 0 PLL | Go Configure Resources Report |
| Why did the report show big negative slack? | With no clock constraint the tool checks against an automatic **2000 ps (500 MHz)** period. −12 580 ps slack against 2000 ps is the same 14 580 ps path. It is not a failure at 50 MHz. | Go Configure report; ForgeFPGA Workshop manual §2.5.5 shows the same "(auto) 2000" behaviour |
| Was it proven on hardware? | **Yes**, at 50 MHz: 10 corner cases + 1000 random MACs matched the Python model (`RESULT: PASS`). | Board test, 11 Nov 2026 (README §0) |

---

## 2. What was analysed

### 2.1 Clock
One clock, `clk`, from the SLG47910's internal oscillator (`OSC_CLK`, 50 MHz, enabled by `OSC_EN`). Period 20 ns. No PLL. All logic is on this single clock, so there are no clock-to-clock transfers to time.

### 2.2 Pipeline (where the timed paths are)

```
SPI pins ──► 2–3 FF synchronisers ──► SPI byte target ──► command decoder
                                                             │  a_reg, b_reg, mac_p
                                                             ▼
                          Stage 1:  prod  <= a_reg × b_reg          (8×8 signed, LUT logic)
                          Stage 2:  acc   <= acc + sign_ext(prod)   (32-bit add)
                                    ovf   <= 1 if signed overflow    (sticky)
```

The multiplier and the adder are in **separate clock cycles** on purpose. The SLG47910 has no DSP / hard multiplier, so both are built from LUTs and carry logic. Putting them in the same cycle would roughly add their delays together.

### 2.3 Paths that are *not* timed (and why that is correct)
* **SPI inputs** (`spi_sck`, `spi_ss_n`, `spi_mosi`) are asynchronous to `clk`. They go through 2–3 flip-flop synchronisers, so the timing analyser should not (and does not need to) time pin → first flop. The protocol rule that makes this safe is **SCK half-period ≥ 6 FPGA clocks (≥ 120 ns), i.e. SCK ≤ 4 MHz**; the board runs at 1 MHz. Verified in simulation at 1, 2 and 4 MHz.
* **`rst_n`** is an asynchronous reset with a 2-flop synchroniser (asynchronous assert, synchronous release).
* **Outputs** (`spi_miso`, `spi_miso_en`, `led`) change at most once per SPI bit (≥ 500 ns at 1 MHz), far slower than any pin delay.

That is why the three PnR warnings "User IO … not packed with an IOB FF" are harmless here (section 6).

---

## 3. Results from Go Configure (authoritative)

Run by the user on Windows, Go Configure Software Hub v6.56, 10 Nov 2026. 0 synthesis errors, 0 PnR errors, 4 PnR warnings.

### 3.1 Timing Analysis (post-route)

| Field | Value |
|---|---|
| Clock / clock net | `clk` |
| Constrained period | `(auto) 2000` ps (no SDC applied) |
| Worst negative slack (vs 2000 ps) | −12 580 ps |
| Worst path delay | 2000 + 12 580 = **14 580 ps** |
| Achievable frequency | **68.6 MHz** |
| Slack at the real 50 MHz (20 000 ps) | 20 000 − 14 580 = **+5 420 ps** |
| Timing margin | 5.42 / 20 = **27 %** of the period |

### 3.2 Resources Report

| Resource | Used | Available | % |
|---|---|---|---|
| CLB LUT5s | 362 | 1120 | 32.3 |
| FFs (total) | 163 | – | – |
| … CLB FFs | 159 | 1120 | 14.2 |
| … IOB FFs | 4 | 736 | 0.5 |
| CLBs | 64 | 140 | 45.7 |
| GPIOs | 6 | 19 | 31.6 |
| PLLs | 0 | 1 | 0 |
| OSCs | 1 | 1 | 100 |
| 4k BRAMs | 0 | 8 | 0 |

![Resources report](images/13_resources.png)

---

## 4. Logic depth estimate (Yosys, generic 5-input LUTs)

`synth -lut 5` maps everything to plain 5-input LUTs **without carry chains**, then `ltp -noff` finds the deepest register-to-register path:

| Measure | Value |
|---|---|
| Total LUT5s | 380 (Go Configure: 362) |
| Flip-flops | 163 (Go Configure: 163, exact match) |
| Longest LUT path | **10 LUT levels**, `a_reg` → 8×8 multiplier → `prod` |

Without carry chains the multiplier looks deepest. Real FPGA tools build adders from fast carry logic, which changes the picture (section 5). Log: `synth/open_timing/lut5_depth.log`.

---

## 5. Open-source place-and-route cross-check (iCE40 proxy)

There is no open-source timing model of the SLG47910, so the same RTL was placed and routed on three Lattice iCE40 parts. They have LUT4s + dedicated carry chains and a similar size (HX1K/LP1K have 1280 logic cells vs 1120 LUTs here). **The MHz numbers do not transfer to the SLG47910**: they only show which path is critical and how sensitive it is to placement.

Synthesis: 303 LUT4 + 43 carry cells + 163 flip-flops.

| iCE40 part (speed class) | Seed 1 | Seed 2 | Seed 3 |
|---|---|---|---|
| HX1K (high performance) | 78.0 MHz | 80.0 MHz | 77.0 MHz |
| LP1K (low power) | 52.8 MHz | 51.3 MHz | 55.8 MHz |
| UP5K (ultra low power, slowest) | 32.1 MHz | 31.5 MHz | 33.4 MHz |

The Go Configure result (68.6 MHz) falls between the HX1K and LP1K numbers, which is believable for a 1.1 V, 22 nm-class low-power FPGA.

### 5.1 The critical path (same on all 9 runs)

```
acc low bits   ─► 32-bit carry chain (33 carry cells)  ─► sum[31]
               ─► overflow detect: (acc[31] == prod[15]) && (sum[31] != acc[31])
               ─► clock-enable of the sticky 'ovf' flop
```

HX1K seed 1: 12.81 ns = 6.77 ns logic + 6.04 ns routing. About 4.6 ns of the logic is the carry ripple itself.

Supporting runs on HX1K:
* `mac_core` on its own: 75.8–82.5 MHz, same path, so the SPI/decoder logic is not what limits speed.
* Multiplier stage on its own (`a,b` flops → 8×8 → `prod` flop): 94.6–105.5 MHz, so it has ~25 % more headroom than the adder stage.

Script and logs: `synth/open_timing/run_open_timing.sh`, `fmax_summary.txt`, `pnr_*_seed1.log`.

### 5.2 Why this path is the long one
A ripple-carry adder's delay grows with its width. The 32-bit accumulator has a 32-bit carry chain; the multiplier only needs 16-bit partial sums. The overflow check then needs `sum[31]`, the **last** bit out of that chain, plus two more LUT levels, before it reaches the `ovf` flop. So this is the path to look at first if the clock ever needs to go up.

---

## 6. Warnings in the PnR log

| Warning | Meaning | Effect here |
|---|---|---|
| User IO `spi_miso_en` not packed with an IOB FF | Output enable comes from fabric logic, not a pin flop | None. It changes once per SPI frame (µs scale). |
| User IO `rst_n` not packed with an IOB FF | Reset pin goes straight into the synchroniser | None. Asynchronous by design and synchronised inside. |
| User IO `led` not packed with an IOB FF | LED driven from fabric logic | None. Human-speed signal. |
| Clock `clk` directly fed by port without CLKBUF | `clkbuf_inhibit` on `clk`, as in Vicharak's examples | Clock skew is included in the 14.58 ns result, which still passes with 27 % margin. |

---

## 7. Open items and guesses (please check)

1. **The 50 MHz constraint was not applied** (the report still showed `(auto) 2000`). Section 8 gives the steps. Once applied, the report should show WNS ≥ 0 and TNS = 0 directly against 50 MHz.
2. **Guess: which corner the 68.6 MHz is from.** Go Configure can run timing at the **typical, SS (slow) or FF (fast)** corner (*Options → … → Timing Analysis Corner*). The default is probably typical. The SS corner is the one that matters for a worst-case sign-off; I expect it to be slower but it should still pass, given 27 % margin. Please re-run at SS.
3. **Guess: the critical path in Go Configure is the accumulator → overflow path.** That is what the open-source proxy shows, but the Renesas router may pick the multiplier instead. The path list in the Timing Analysis window will settle it.
4. **Hold time** was not recorded from the Go Configure run. A single-clock design rarely has hold problems, but the report should show no hold violations.

---

## 8. What to run locally in Go Configure (Windows)

The Renesas tool is Windows-only and needs a Renesas login, so it can't run in the cloud. Steps:

1. Open the `mac_shrike` project in Go Configure → ForgeFPGA Workshop.
2. **Add the clock constraint.** In the *Source* tree, right-click **Timing Constraints** → **Import**, and choose `ffpga/constraints/mac_shrike.sdc`. (Or *File → New Timing Constraints* and paste the `create_clock` line.) The manual's syntax is:
   ```
   create_clock -name clk -period 20 [get_nets clk]
   ```
   `clk` comes from the internal oscillator, so `get_ports clk` finds nothing; use `get_nets clk`.
3. **Ask for a worst-case, detailed report.** *Options → Project/Bitstream settings*: set **Timing Analysis Corner = SS** and **Maximum number of timing analysis paths = 20**.
4. Click **Generate Bitstream** and wait for the green tick.
5. Open **Timing Analysis** (toolbar, or *Window → Timing Analysis*). Check:
   * *Constrained Period(ps)* reads **20000**. If it reads **20**, the tool wants picoseconds: change the SDC to `-period 20000` and regenerate.
   * **WNS ≥ 0** and **TNS = 0** for `clk`.
   * The worst path's **start and end registers** (expect `acc` → `ovf`, or `a_reg/b_reg` → `prod`).
6. If the SDC was not accepted, open the `build/ta` folder in the project directory: parser warnings land there.
7. Optional: repeat with **Corner = FF** and **typical** to fill the corner table below.
8. Send back a screenshot or the text of the Timing Analysis window (summary + first path) and the `build/ta` warnings, and I'll fill in section 9.

---

## 9. Results to fill in after step 8

| Corner | Constrained period | WNS (ps) | TNS (ps) | Achievable MHz | Critical path (start → end) |
|---|---|---|---|---|---|
| typical (v6.56, no SDC) | (auto) 2000 | −12 580 | – | 68.6 | not recorded |
| SS, 50 MHz SDC | 20000 | _to fill_ | _to fill_ | _to fill_ | _to fill_ |
| typical, 50 MHz SDC | 20000 | _to fill_ | _to fill_ | _to fill_ | _to fill_ |
| FF, 50 MHz SDC | 20000 | _to fill_ | _to fill_ | _to fill_ | _to fill_ |

---

## 10. If more speed is ever needed

Not needed for this board (the oscillator is fixed at 50 MHz and the SPI host limits throughput anyway: about 0.8 ms per MAC from MicroPython vs 40 ns of FPGA work). But in order of effort:

1. **Take overflow off the adder's critical path.** Compute overflow from the adder's carry-in/carry-out of bit 31, or register `sum_ovf` and set `ovf` one cycle later. Removes ~2 LUT levels from the worst path.
2. **Split the 32-bit add into two 16-bit halves** with a registered carry between them (one extra cycle of latency). Roughly halves the carry chain.
3. **Third pipeline stage** in the multiplier (partial products, then sum), if the multiplier becomes the limit after 1 and 2.

Each change needs a re-run of `sim/run_sim.sh` (the testbench checks exact results and the overflow flag).

---

## 11. Reproduce

* RTL simulation: `sh sim/run_sim.sh` → `11852 checks, 0 errors`, `RESULT: PASS` (re-run 16 Dec 2026 with Icarus Verilog).
* Open-source timing cross-check: `pip install yowasp-yosys yowasp-nextpnr-ice40`, then `sh synth/open_timing/run_open_timing.sh`.
* Real timing: section 8.

## Sources
* [ForgeFPGA Workshop user guide](https://www.renesas.com/en/document/gde/forgefpga-workshop-user-guide) §2.5.5 Timing Analysis (supported SDC commands, report columns, `build/ta` warnings) and bitstream options (Timing Analysis Corner, number of paths)
* [SLG47910 datasheet](https://www.renesas.com/en/document/dst/slg47910-datasheet) and [product page](https://www.renesas.com/en/products/slg47910)
* [Vicharak Shrike docs](https://vicharak-in.github.io/shrike/) and [repository](https://github.com/vicharak-in/shrike)
* [nextpnr](https://github.com/YosysHQ/nextpnr) / [Yosys](https://github.com/YosysHQ/yosys) via [YoWASP](https://yowasp.org/)
