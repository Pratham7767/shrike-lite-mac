# mac_shrike.sdc -- timing constraint for the Shrike Lite MAC (ForgeFPGA Workshop)
#
# Tells the timing analyser the real clock: on-chip oscillator, 50 MHz = 20 ns period.
# Without this file the tool assumes 500 MHz ("(auto) 2000" ps) and reports large
# negative slack.
#
# Syntax: the clock object must be a plain object list in braces, as in Renesas
# app note AN-FG-036. Go Configure v6.56 IGNORES both of these forms for this design
# (build/ta_message: "Clock object must either be a clock net or a clock port"):
#     create_clock -name clk -period 20 [get_nets clk]
#     create_clock -period 20 -name clk [get_ports clk]
# The line below was checked on 16 Dec 2026: 0 parser warnings, and the
# Timing Analysis shows "Constrained Period(ps) 20000".
create_clock -period 20.000 -name clk {clk} -waveform {0 10.000}
