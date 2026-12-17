# Timing analysis report: signed 8×8 MAC on the Shrike Lite (SLG47910)

**Design:** `acc <= acc + a × b` (a, b signed 8-bit, product signed 16-bit, accumulator signed 32-bit, wrap + sticky overflow flag), driven over the RP2040 ↔ FPGA SPI link.
**Target:** Renesas ForgeFPGA SLG47910V (Rev BB) on the Vicharak Shrike Lite, 50 MHz on-chip oscillator.
**Tools:** Go Configure Software Hub v6.56 / ForgeFPGA Workshop (synthesis v.59, "No DSP"; place-and-route v.23) for the real results; Yosys 0.72 + nextpnr-ice40 0.11.1 as an open-source cross-check.
**Date:** 16 Dec 2026 (Go Configure runs made on the user's Windows PC, project `E:\shrike_project\mac_timing_50mhz`).

---

## 1. Summary

| Question | Answer |
|---|---|
| Does the design meet 50 MHz? | **At the typical and fast corners, yes. At the slow (SS) corners, no.** |
| Typical (TT, 1.1 V, 25 °C) | WNS **+4 017 ps**, TNS 0, 0 failing endpoints. Achievable **62.6 MHz**. |
| Slow Case 1 (SS, 0.99 V, 85 °C) | WNS **−7 000 ps**, TNS −359 194 ps, 141 failing endpoints. Achievable **37.0 MHz**. |
| Slow Case 2 (SS, 0.99 V, −40 °C) | WNS **−8 991 ps**, TNS −470 299 ps, 157 failing endpoints. Achievable **34.5 MHz** (worst corner). |
| Fast Case 1 (FF, 1.21 V, 85 °C) | WNS **+9 515 ps**, TNS 0. Achievable **95.4 MHz**. |
| Which path limits it? | The **8×8 multiplier**: operand register (`a_reg`/`b_reg`, loaded from `u_spi.rx_byte`) → LUT6 / MUXF7 / MUXF8 → CARRY4 chain → `prod` register, 7 logic stages, at every corner run. |
| Resources | 366 / 1120 LUT5 (32.7 %), 163 FFs (159 CLB + 4 IOB), 62 / 140 CLBs (44.3 %), 6 / 19 GPIO, 1 OSC, 0 PLL, 0 BRAM |
| Proven on hardware? | Yes, at 50 MHz on one board at room temperature: 10 corner cases + 1000 random MACs matched the Python model (board test, 11 Nov 2026). That matches the typical-corner result; it says nothing about hot or cold silicon. |

**Bottom line:** the MAC works at 50 MHz on a typical part at room temperature with 20 % margin (4.0 of 20 ns), but it cannot be signed off for the full −40 to 85 °C, low-voltage range. The fix is on the multiplier stage (section 7).

### 1.1 Corrections to the first version of this report
* The first version said the **accumulator → overflow** path was "almost certainly" critical. That guess came from the iCE40 proxy (section 6) and was **wrong**: Go Configure reports the multiplier at every corner.
* It said the 68.6 MHz figure "should still pass" at SS. It does not.
* The SDC syntax it gave (`[get_nets clk]`) is **ignored** by Go Configure v6.56 (section 4).

---

## 2. What was analysed

### 2.1 Clock
One clock, `clk`, from the SLG47910's internal oscillator (`OSC_CLK`, 50 MHz, enabled by `OSC_EN`). Period 20 ns. No PLL, no clock-to-clock transfers.

### 2.2 Pipeline

```
SPI pins ──► 2–3 FF synchronisers ──► SPI byte target ──► command decoder
                                                             │  a_reg, b_reg, mac_p
                                                             ▼
                          Stage 1:  prod  <= a_reg × b_reg          (8×8 signed, LUT + carry logic)
                          Stage 2:  acc   <= acc + sign_ext(prod)   (32-bit add)
                                    ovf   <= 1 if signed overflow    (sticky)
```

The SLG47910 has no DSP block, so the multiplier is built from LUTs, wide muxes and CARRY4 cells.

### 2.3 Paths that are not timed (and why that is correct)
* **SPI inputs** are asynchronous to `clk` and go through 2–3 flip-flop synchronisers. Protocol rule: SCK half-period ≥ 6 FPGA clocks, i.e. SCK ≤ 4 MHz; the board runs at 1 MHz.
* **`rst_n`**: asynchronous assert, synchronous release through 2 flops.
* **Outputs** (`spi_miso`, `spi_miso_en`, `led`) change at most once per SPI bit.

Note: the 4 MHz SCK rule assumes a 20 ns FPGA clock. If the clock were ever slowed (section 7, option 4) the SCK limit drops in proportion.

---

## 3. Go Configure results (authoritative)

Project setup: part SLG47910V Rev BB; VDDC 1.05 / 1.10 / 1.15 V, VDDIO 1.71 / 2.50 / 3.465 V, −40 / 25 / 85 °C; source `ffpga/mac_all_in_one.v`; constraint `ffpga/constraints/mac_shrike.sdc`. The corner is chosen in *Options → Settings → Generate Bitstream → Timing Analysis Conditions*. 0 synthesis errors, 0 PnR errors in every run.

### 3.1 Corner table (clock `clk`)

| Corner | Constrained period (ps) | WNS (ps) | TNS (ps) | Failing endpoints | Worst path delay (ps) | Achievable MHz |
|---|---|---|---|---|---|---|
| Typical, **no SDC** | (auto) 2000 | −13 145 | −3 917 778 | 740 | 15 144 | 66.0 |
| **Typical** (TT, 1.1 V, 25 °C) | 20 000 | **+4 017** | 0 | 0 | 15 982 | **62.6** |
| **Slow Case 1** (SS, 0.99 V, 85 °C) | 20 000 | **−7 000** | −359 194 | 141 | 26 999 | **37.0** |
| **Slow Case 2** (SS, 0.99 V, −40 °C) | 20 000 | **−8 991** | −470 299 | 157 | 28 990 | **34.5** |
| **Fast Case 1** (FF, 1.21 V, 85 °C) | 20 000 | **+9 515** | 0 | 0 | 10 484 | **95.4** |
| Fast Case 2 (FF, 1.21 V, −40 °C) | not run | | | | | |

* The "no SDC" row is the same design checked against the tool's automatic 500 MHz target, so its huge TNS is not a real failure. Its 66.0 MHz differs from the SDC run's 62.6 MHz because placement and routing changed between runs (route share 59.8 % vs 57.7 %), not because of the constraint itself.
* An earlier run of this design (10 Nov 2026, typical, no SDC) gave 68.6 MHz and 362 LUT5s. Same picture, normal run-to-run spread.
* The timing log lists **no hold paths**, so hold was not checked by this report (section 8).

### 3.2 Worst path, typical corner with SDC (path 2359)

| Field | Value |
|---|---|
| Start | 8-bit operand register (`a_reg`/`b_reg`): D input from `u_spi.rx_byte`, clock enable from the command decoder |
| Through | LUT6 → MUXF7 → MUXF8 → CARRY4 chain (partial-product sum) |
| End | `prod` register |
| Logic stages | 7 |
| Data path | 15 840 ps (40.2 % logic, 59.8 % routing) |
| Clock launch / capture delay | 2 302 / 2 309 ps |
| Clock uncertainty | 150 ps |

At **Slow Case 1** the same path takes 26 794 ps (47.2 % logic), with clock delays of about 4.6 ns. At **Slow Case 2** it takes 28 941 ps (6 stages). Cold is worse than hot here, which is normal for low-voltage, small-geometry silicon (temperature inversion).

### 3.3 What fails at the SS corners
Of the 141 failing endpoints at Slow Case 1: 93 are on the `prod` / `acc` chain, 30 are `u_spi.rx_byte` bits, and the rest are error flags, `byte_count` and `ovf`. So besides the multiplier, the 32-bit accumulate and parts of the SPI byte logic also exceed 20 ns at SS. Fixing only the multiplier will reduce the failure count but will not by itself close SS timing.

### 3.4 Resources (typical, SDC run)

| Resource | Used | Available | % |
|---|---|---|---|
| CLB LUT5s | 366 | 1120 | 32.7 |
| FFs | 163 (159 CLB + 4 IOB) | – | – |
| CLBs | 62 | 140 | 44.3 |
| GPIOs | 6 | 19 | 31.6 |
| OSCs | 1 | 1 | 100 |
| PLLs | 0 | 1 | 0 |
| 4k BRAMs | 0 | 8 | 0 |

---

## 4. The SDC constraint: what works in Go Configure v6.56

`ffpga/constraints/mac_shrike.sdc` now contains:

```
create_clock -period 20.000 -name clk {clk} -waveform {0 10.000}
```

* Period is in **ns**; the report shows "Constrained Period(ps) 20000".
* Tried first and **ignored** (warning in `build/ta_message`: "Clock object must either be a clock net or a clock port"; the report fell back to `(auto) 2000`):
  * `create_clock -name clk -period 20 [get_nets clk]`
  * `create_clock -period 20 -name clk [get_ports clk]`
* The working form follows Renesas app note AN-FG-036. With it, `build/ta_message` has 0 parser warnings.

Always check that "Constrained Period" reads 20000 after a run: a silently ignored SDC looks like a timing failure, not like a syntax error.

---

## 5. Logic depth estimate (Yosys, generic 5-input LUTs)

`synth -lut 5` then `ltp -noff`: 380 LUT5s, 163 FFs (exact match), longest path **10 LUT levels, `a_reg` → multiplier → `prod`**. This simple estimate agreed with Go Configure about the critical path; the iCE40 runs below did not. Log: `synth/open_timing/lut5_depth.log`.

---

## 6. Open-source cross-check (iCE40 proxy) and why it misled

The same RTL was placed and routed on three Lattice iCE40 parts (303 LUT4 + 43 carry + 163 FF):

| iCE40 part | Seed 1 | Seed 2 | Seed 3 |
|---|---|---|---|
| HX1K | 78.0 MHz | 80.0 MHz | 77.0 MHz |
| LP1K | 52.8 MHz | 51.3 MHz | 55.8 MHz |
| UP5K | 32.1 MHz | 31.5 MHz | 33.4 MHz |

On iCE40 the critical path was `acc` → 33-cell carry chain → overflow detect → `ovf` enable; the multiplier alone ran at 94.6–105.5 MHz on HX1K. iCE40 has very fast dedicated carry logic and LUT4s, which favours the multiplier's many small adds, so the 32-bit ripple looked worst there. The SLG47910 builds the multiplier from LUT6 + MUXF7/MUXF8 + CARRY4 with most of the delay in routing, so its balance is different. **Lesson:** a proxy FPGA can rank paths wrongly; only the vendor timing report counts. Script and logs: `synth/open_timing/`.

---

## 7. Options to close timing at the SS corners

Worst SS path is 29.0 ns against 20 ns, so about 9 ns (31 %) must come out of the multiplier stage, and the accumulate / SPI endpoints in section 3.3 also need room.

1. **Multicycle path on the multiplier (smallest change, needs care).** `a_reg`/`b_reg` are written several SPI bytes before `mac_go`, so they are stable for far more than 2 clocks before `prod` is used. A 2-cycle multicycle constraint (`set_multicycle_path 2 -setup -from … -to …`) would give that path 40 ns. Only valid if the RTL guarantees `prod` is not consumed within 2 clocks of an operand change; check that in `mac_core.v` and add a sim assertion first. Check also that the v6.56 SDC parser supports `set_multicycle_path`. Does not help the `acc` or `rx_byte` endpoints.
2. **Pipeline the multiplier (robust).** Split into partial products → register → sum → `prod` (one extra cycle of latency, invisible over SPI). Roughly halves the 7-stage path. Combine with registering the overflow detect (and, if needed, splitting the 32-bit add into two 16-bit halves) to clear the `acc`/`ovf` endpoints.
3. **Clock-enable the MAC datapath at 25 MHz.** Run the datapath every other clock with a 2-cycle multicycle constraint on it. Simple, but the SPI logic still runs at 50 MHz, so the `rx_byte` endpoints remain.
4. **Accept a typical-only sign-off.** Valid for a lab / demo board kept at room temperature with a healthy supply; the board test already passes. Not valid for a product.

Every change needs `sh sim/run_sim.sh` (11 852 checks) and a new Go Configure run at Slow Case 2.

---

## 7a. Result of option 2: four-stage pipelined MAC core (16 Dec 2026)

Option 2 was implemented in `ffpga/src/mac_core.v` (and `ffpga/mac_all_in_one.v`):

```
S1: pp_lo <= a × {0,b[3:0]} (13 bit),  pp_hi <= a × b[7:4] (12 bit)
S2: prod  <= (pp_hi << 4) + pp_lo                     (16-bit add)
S3: acc[15:0]  <= acc[15:0] + prod, carry registered
S4: acc[31:16] <= acc[31:16] + sign_ext(prod) + carry, overflow check
```

Latency grows by 2 clocks (40 ns), invisible over SPI. Simulation: `sh sim/run_sim.sh full` → 11 862 checks, 0 errors.
Go Configure v6.56, project `mac_pipelined_50mhz`, same 50 MHz SDC:

| Corner | WNS (ps) | TNS (ps) | Failing endpoints | Fmax (MHz) | 2-stage Fmax |
|---|---:|---:|---:|---:|---:|
| Typical | **+6061** | 0 | 0 | **71.7** | 62.6 |
| Slow Case 1 (SS, 85 °C) | −5720 | −235 816 | 114 | 38.9 | 37.0 |
| Slow Case 2 (SS, −40 °C) | −7220 | −300 927 | 135 | 36.7 | 34.5 |

Resources: 350 LUTs (was 366), 191 FFs (was 163), 65 CLBs.

**Conclusion.** The multiplier is no longer the critical path (typical critical path is now `u_spi.ss_fall` → byte counter) and typical slack rose from +4.0 ns to +6.1 ns. The slow corners still fail: at SS even 4-level SPI/control paths take about 27 ns (clock-to-Q 2.1 ns, LUTs 1.4–1.7 ns each, nets 1.5–6.3 ns, CE setup 2.4 ns), so the chip fits only about 3 logic levels in 20 ns there. Full worst-case sign-off at 50 MHz would need the SPI receiver and command decoder pipelined too; running the logic at 25 MHz would pass every corner (slowest path 27.2 ns < 40 ns).

The pipelined bitstream (`bitstream/mac_shrike.bin`) passed simulation but has not yet been run on the board; the 2-stage bitstream (`bitstream/mac_shrike_2stage.bin`) is the board-tested one.

---

## 8. Open items

1. **Fast Case 2** (FF, −40 °C) was not run. Low risk: Fast Case 1 has +9.5 ns slack.
2. **Hold:** no hold paths appeared in the timing log. Either v6.56 does not report hold here or none were analysed; this needs checking in the ForgeFPGA documentation before a full sign-off. The fast corners are where hold would fail.
3. **Root cause of the `rx_byte` failures at SS** was not traced path by path.

---

## 9. How these results were produced (to repeat them)

1. Go Configure → ForgeFPGA Workshop → new project, part **SLG47910V (Rev BB)**.
2. Import `ffpga/mac_all_in_one.v` as the source and `ffpga/constraints/mac_shrike.sdc` under *Timing Constraints*.
3. Pin map: `clk`→OSC_CLK, `clk_en`→OSC_EN, `spi_sck`→GPIO3_IN, `spi_ss_n`→GPIO4_IN, `spi_mosi`→GPIO5_IN, `spi_miso`→GPIO6_OUT, `spi_miso_en`→GPIO6_OE, `rst_n`→GPIO18_IN, `led`→GPIO16_OUT, `led_en`→GPIO16_OE.
4. *Options → Settings → Generate Bitstream → Timing Analysis Conditions*: pick the corner.
5. **Generate Bitstream**, then open **Timing Analysis**. Confirm "Constrained Period(ps)" is 20000, then read WNS / TNS / achievable frequency and the first path.
6. Repeat step 4–5 for each corner.

Other checks:
* RTL simulation: `sh sim/run_sim.sh` → `11852 checks, 0 errors`, `RESULT: PASS` (16 Dec 2026, Icarus Verilog).
* Open-source cross-check: `pip install yowasp-yosys yowasp-nextpnr-ice40`, then `sh synth/open_timing/run_open_timing.sh`.

## Sources
* [ForgeFPGA Workshop user guide](https://www.renesas.com/en/document/gde/forgefpga-workshop-user-guide) §2.5.5 Timing Analysis
* Renesas app note AN-FG-036 (SDC `create_clock` form used here)
* [SLG47910 datasheet](https://www.renesas.com/en/document/dst/slg47910-datasheet)
* [Vicharak Shrike docs](https://vicharak-in.github.io/shrike/)
* [nextpnr](https://github.com/YosysHQ/nextpnr) / [Yosys](https://github.com/YosysHQ/yosys) via [YoWASP](https://yowasp.org/)
