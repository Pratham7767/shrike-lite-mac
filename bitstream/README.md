# Bitstream

`main.py` loads `mac_shrike.bin` from the RP2040's filesystem. Copy one of these to the board as `mac_shrike.bin`:

| File | Design | Built with | Status |
|---|---|---|---|
| `mac_shrike.bin` | 4-stage pipelined MAC core (current `ffpga/` source) | Go Configure v6.56, SLG47910V (Rev BB), 350 LUTs, 191 FFs, 71.7 MHz achievable at the typical corner | Simulation passes (11 862 checks); **not yet tested on the board** |
| `mac_shrike_2stage.bin` | Earlier 2-stage MAC core (commit 4caa337 source) | Go Configure v6.56, 366 LUTs, 163 FFs, 62.6 MHz at the typical corner | **Board-tested**: `main.py` prints `RESULT: PASS` |

Both use the same pins and the same SPI protocol, so the firmware works with either. If the pipelined build ever misbehaves, rename `mac_shrike_2stage.bin` to `mac_shrike.bin` on the board.

To rebuild: in Go Configure copy `<project>/ffpga/build/bitstream/FPGA_bitstream_MCU.bin` here and rename it. Do not use `FPGA_bitstream_FLASH_MEM.bin`.
