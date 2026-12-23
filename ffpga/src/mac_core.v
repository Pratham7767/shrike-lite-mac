// -----------------------------------------------------------------------------
// mac_core.v  --  signed 8x8 multiply, 32-bit accumulate.
//
//   acc <= acc + (a * b)        a, b : signed 8-bit  (-128 .. 127)
//                               a*b  : signed 16-bit (-16256 .. 16384), exact
//                               acc  : signed 32-bit two's complement
//
// Overflow policy: WRAP + STICKY FLAG.
//   The 32-bit accumulator wraps modulo 2^32 (normal two's-complement
//   behaviour).  If the mathematically exact sum leaves the range
//   [-2^31, 2^31-1], 'ovf' is set and stays set until 'clear'.
//   From a cleared state at least 131071 MACs are needed before overflow is
//   possible (2^31 / 16384 = 131072).
//
// Pipeline (4 clocks from mac_go to final acc), added 16 Dec 2026 to
// shorten the multiplier path (critical path of the 2-stage version):
//   S1  two partial products:  pp_lo = a * b[3:0] (unsigned nibble)
//                              pp_hi = a * b[7:4] (signed nibble)
//   S2  prod   = (pp_hi << 4) + pp_lo                       (16-bit add)
//   S3  acc[15:0]  += prod[15:0], carry out registered      (16-bit add)
//   S4  acc[31:16] += sign_ext(prod) + carry, overflow check (16-bit add)
// No stage has more than one 16-bit carry chain. The SPI host reads acc
// microseconds after mac_go, so the extra latency is invisible.
// 'clear' has priority and cancels any product still in flight.
// The multiplier is plain LUT logic (the SLG47910 has no DSP blocks).
// -----------------------------------------------------------------------------
module mac_core (
    input  wire               clk,
    input  wire               rst_n,
    input  wire               clear,     // 1-clk pulse
    input  wire               mac_go,    // 1-clk pulse
    input  wire signed [7:0]  a,
    input  wire signed [7:0]  b,
    output reg  signed [31:0] acc,
    output reg                ovf,       // sticky signed-overflow flag
    output wire               busy
);

    // S1: partial products
    reg signed [12:0] pp_lo;    // a (s8) * {0,b[3:0]} (s5)  -> s13
    reg signed [11:0] pp_hi;    // a (s8) * b[7:4]     (s4)  -> s12
    reg               v1;
    // S2: full product
    reg signed [15:0] prod;
    reg               v2;
    // S3: low half added
    reg               c16;      // carry out of acc[15:0]
    reg               psign;    // sign of prod, for the upper half
    reg               v3;

    wire signed [15:0] prod_full = {pp_hi, 4'b0000} + {{3{pp_lo[12]}}, pp_lo};
    wire        [16:0] lo_sum    = {1'b0, acc[15:0]} + {1'b0, prod[15:0]};
    wire        [15:0] hi_sum    = acc[31:16] + {16{psign}} + {15'd0, c16};
    // signed overflow: both operands same sign, result sign differs
    wire               sum_ovf   = (acc[31] == psign) && (hi_sum[15] != acc[31]);

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            pp_lo <= 13'sd0;
            pp_hi <= 12'sd0;
            prod  <= 16'sd0;
            c16   <= 1'b0;
            psign <= 1'b0;
            v1    <= 1'b0;
            v2    <= 1'b0;
            v3    <= 1'b0;
            acc   <= 32'sd0;
            ovf   <= 1'b0;
        end else begin
            v1 <= 1'b0;
            v2 <= 1'b0;
            v3 <= 1'b0;
            if (clear) begin
                acc <= 32'sd0;
                ovf <= 1'b0;
            end else begin
                if (mac_go) begin
                    pp_lo <= a * $signed({1'b0, b[3:0]});
                    pp_hi <= a * $signed(b[7:4]);
                    v1    <= 1'b1;
                end
                if (v1) begin
                    prod <= prod_full;
                    v2   <= 1'b1;
                end
                if (v2) begin
                    acc[15:0] <= lo_sum[15:0];
                    c16       <= lo_sum[16];
                    psign     <= prod[15];
                    v3        <= 1'b1;
                end
                if (v3) begin
                    acc[31:16] <= hi_sum;
                    if (sum_ovf)
                        ovf <= 1'b1;
                end
            end
        end
    end

    assign busy = v1 | v2 | v3;

endmodule
