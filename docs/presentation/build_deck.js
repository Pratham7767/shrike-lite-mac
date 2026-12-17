const pptxgen = require('pptxgenjs');
// Rebuild: npm install pptxgenjs && node build_deck.js
// The committed mac_presentation.pptx already has the teal/amber theme applied.
// Without a theme helper the rebuilt deck falls back to Office's stock theme colours.
let applyTheme = async () => {};
try { applyTheme = require('./apply_theme.js').applyTheme; } catch (e) {}
const IMG=__dirname+'/../report/img/';
const THEME={name:'Shrike MAC',headFontFace:'Cambria',bodyFontFace:'Calibri',colors:{
 dk1:'1B2A30',lt1:'FFFFFF',dk2:'0B3C49',lt2:'EEF3F4',accent1:'0B7A75',accent2:'F2A541',accent3:'C8553D',accent4:'5C8A99',accent5:'8FB8B5',accent6:'3D5A64',hlink:'0B7A75',folHlink:'5C8A99'}};
const pres=new pptxgen(); pres.layout='LAYOUT_16x9';
pres.theme={headFontFace:THEME.headFontFace,bodyFontFace:THEME.bodyFontFace};
pres.title='Pipelined MAC Unit on the Shrike Lite FPGA';
const C=pres.SchemeColor;
const FOOT='Dept. of E&CE, SIT Tumakuru  |  ABL-1, Synthesis and Timing Analysis';
pres.defineSlideMaster({title:'DARK',background:{color:C.text2},objects:[
 {placeholder:{options:{name:'title',type:'title',x:0.6,y:1.25,w:8.8,h:1.5,fontSize:32,bold:true,color:C.background1,valign:'bottom',align:'left'},text:''}},
 {placeholder:{options:{name:'body',type:'body',x:0.6,y:2.85,w:8.8,h:2.2,fontSize:16,color:'8FB8B5',valign:'top'},text:''}}]});
pres.defineSlideMaster({title:'CONTENT',background:{color:C.background1},
 objects:[{placeholder:{options:{name:'title',type:'title',x:0.5,y:0.3,w:9,h:0.75,fontSize:26,bold:true,color:C.text2,valign:'middle',align:'left'},text:''}},
 {text:{text:FOOT,options:{x:0.5,y:5.22,w:7.5,h:0.3,fontSize:10,color:'5C8A99',fontFace:'Calibri'}}}],
 slideNumber:{x:9.0,y:5.22,w:0.5,h:0.3,fontSize:10,color:'5C8A99',align:'right'}});
const T=(s,txt,o)=>s.addText(txt,Object.assign({isTextBox:true,fontFace:'Calibri',color:C.text1,fontSize:15,margin:0},o));
const card=(s,x,y,w,h,name,fill)=>s.addShape(pres.shapes.ROUNDED_RECTANGLE,{x,y,w,h,rectRadius:0.08,fill:{color:fill||C.background2},line:{color:fill||C.background2},objectName:name});
const shot=(s,f,x,y,w,name)=>{const h=w*819/1456;s.addShape(pres.shapes.RECTANGLE,{x:x-0.03,y:y-0.03,w:w+0.06,h:h+0.06,fill:{color:'D5DFE1'},line:{color:'D5DFE1'},objectName:name+' frame'});s.addImage({path:IMG+f,x,y,w,h,objectName:name,altText:name});};

// 1 Title
pres.addSection({title:'Introduction'});
let s=pres.addSlide({masterName:'DARK',sectionTitle:'Introduction'});
s.addImage({path:IMG+'sit_logo.png',x:0.6,y:0.4,w:0.7,h:0.74,objectName:'SIT logo',altText:'SIT logo'});
s.addText('Pipelined Signed MAC Unit and its Timing Analysis on the Shrike Lite FPGA',{placeholder:'title'});
s.addText([
 {text:'Chaitanya Dhingra (1SI23EC018)  ·  Aryan Kumar Sinha (1SI23EC011)',options:{breakLine:true}},
 {text:'Aradhya Langer (1SI23EC006)  ·  Chetan Agarwalla (1SI23EC024)',options:{breakLine:true}},
 {text:' ',options:{breakLine:true}},
 {text:'Guide: Dr. Raveesh S, Assistant Professor, Dept. of E&CE, SIT Tumakuru',options:{color:'F2A541',bold:true}}],{placeholder:'body'});
s.addNotes('Introduce the team and the topic: a multiply-accumulate unit built on a low-cost FPGA board and checked for timing.');

// 2 MAC operation
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Introduction'});
s.addText('A MAC unit multiplies and keeps a running total',{placeholder:'title'});
card(s,0.5,1.35,4.4,2.0,'equation card',C.text2);
T(s,'acc = acc + a × b',{x:0.7,y:1.55,w:4.0,h:0.9,fontSize:32,bold:true,color:C.background1,fontFace:'Cambria',align:'center'});
T(s,'Example: 1×4 + (−2)×5 + 3×(−6) is three MAC steps',{x:0.7,y:2.5,w:4.0,h:0.6,fontSize:14,color:'8FB8B5',align:'center'});
const uses=[['Digital filters','FIR filters are long chains of MAC steps'],['Neural networks','Every layer is millions of multiply-adds'],['Our unit','Signed 8-bit × 8-bit, 32-bit accumulator, overflow flag']];
uses.forEach((u,i)=>{const y=1.35+i*0.72;
 s.addShape(pres.shapes.OVAL,{x:5.3,y:y+0.08,w:0.45,h:0.45,fill:{color:C.accent2},line:{color:C.accent2},objectName:'bullet '+(i+1)});
 T(s,String(i+1),{x:5.3,y:y+0.08,w:0.45,h:0.45,fontSize:16,bold:true,align:'center',valign:'middle',color:C.text2});
 T(s,u[0],{x:5.95,y:y,w:3.6,h:0.3,fontSize:16,bold:true,color:C.text2});
 T(s,u[1],{x:5.95,y:y+0.3,w:3.6,h:0.32,fontSize:14,color:'3D5A64'});});
T(s,'The design runs on the Vicharak Shrike Lite board: an SLG47910V FPGA driven by an RP2040 microcontroller over SPI.',{x:0.5,y:3.75,w:9,h:0.8,fontSize:15});

// 3 Problem
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Introduction'});
s.addText('A tiny FPGA makes timing the real challenge',{placeholder:'title'});
[['1120','LUTs in the whole chip'],['0','hardware multipliers (no DSP)'],['20 ns','per clock at 50 MHz']].forEach((d,i)=>{const x=0.5+i*3.1;
 card(s,x,1.3,2.8,1.7,'stat '+(i+1));
 T(s,d[0],{x:x+0.2,y:1.4,w:2.4,h:0.9,fontSize:44,bold:true,color:C.accent1,fontFace:'Cambria',align:'center'});
 T(s,d[1],{x:x+0.2,y:2.3,w:2.4,h:0.5,fontSize:14,color:'3D5A64',align:'center'});});
T(s,[{text:'The multiplier must be built from LUTs, so it is slow. ',options:{}},{text:'It has to fit in 20 ns on every chip, from −40 °C to 85 °C, not just on a typical chip at room temperature.',options:{}}],{x:0.5,y:3.35,w:9,h:0.7});
T(s,'Goal: build the MAC in Go Configure, run timing at every corner, then pipeline it to go faster.',{x:0.5,y:4.2,w:9,h:0.5,bold:true,color:C.accent3});

// 4 System
pres.addSection({title:'Design'});
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Design'});
s.addText('The RP2040 talks to the MAC over built-in SPI wires',{placeholder:'title'});
s.addImage({path:IMG+'01_wiring_diagram.png',x:0.5,y:1.25,w:5.4,h:5.4*706/1344,objectName:'wiring diagram',altText:'RP2040 to FPGA wiring'});
card(s,6.2,1.25,3.3,2.85,'commands card');
T(s,'Three commands',{x:6.4,y:1.35,w:2.9,h:0.4,fontSize:18,bold:true,color:C.text2});
T(s,[{text:'CLEAR  01',options:{bold:true,breakLine:true}},{text:'Reset the total',options:{breakLine:true,color:'3D5A64'}},
 {text:'MAC  02 aa bb',options:{bold:true,breakLine:true}},{text:'Add a × b to the total',options:{breakLine:true,color:'3D5A64'}},
 {text:'READ  03',options:{bold:true,breakLine:true}},{text:'Get the 32-bit total + status',options:{color:'3D5A64'}}],{x:6.4,y:1.8,w:2.9,h:2.2,fontSize:14,paraSpaceAfter:2});
T(s,'Wrong-length messages are rejected, so a broken message never changes the total.',{x:0.5,y:4.3,w:9,h:0.5,fontSize:14,italic:true,color:'3D5A64'});

// 5 Pipeline
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Design'});
s.addText('Pipelining splits the slow multiplier into four steps',{placeholder:'title'});
T(s,'Before: 2 stages',{x:0.5,y:1.2,w:3,h:0.35,fontSize:16,bold:true,color:C.accent3});
const box=(x,y,w,t,fill,name)=>{s.addShape(pres.shapes.ROUNDED_RECTANGLE,{x,y,w,h:0.75,rectRadius:0.08,fill:{color:fill},line:{color:fill},objectName:name});T(s,t,{x,y,w,h:0.75,fontSize:13,align:'center',valign:'middle',color:C.background1,bold:true});};
const reg=(x,y,name)=>s.addShape(pres.shapes.RECTANGLE,{x,y:y-0.08,w:0.14,h:0.91,fill:{color:C.accent2},line:{color:C.accent2},objectName:name});
reg(0.5,1.7,'reg b0');box(0.75,1.7,3.6,'8×8 multiply (slowest path)',C.accent3,'old multiply');reg(4.45,1.7,'reg b1');box(4.7,1.7,2.0,'32-bit add',C.accent6,'old add');reg(6.8,1.7,'reg b2');
T(s,'After: 4 stages',{x:0.5,y:2.8,w:3,h:0.35,fontSize:16,bold:true,color:C.accent1});
const st=['S1  two 8×4 partial products','S2  combine into product','S3  lower 16-bit add','S4  upper 16-bit add + overflow'];
st.forEach((t,i)=>{const x=0.75+i*2.2;reg(x-0.25,3.3,'reg a'+i);box(x,3.3,1.85,t,C.accent1,'stage '+(i+1));});
reg(9.15,3.3,'reg a4');
T(s,'Only 2 extra clocks (40 ns), far shorter than the next SPI command, so the software is unchanged. Orange bars are registers.',{x:0.5,y:4.35,w:9,h:0.6,fontSize:14,color:'3D5A64'});

// 6 Tool flow
pres.addSection({title:'Tool flow'});
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Tool flow'});
s.addText('Six Go Configure steps produce the bitstream',{placeholder:'title'});
const steps=[['New project','Pick SLG47910V (Rev BB)'],['Import files','Verilog + SDC clock file'],['Synthesize','0 errors, 0 warnings'],['Map pins','10 signals in I/O Planner'],['Pick corner','Typical / Slow / Fast'],['Generate','Place-and-route + timing']];
steps.forEach((d,i)=>{const col=i%3,row=Math.floor(i/3);const x=0.5+col*3.07,y=1.3+row*1.75;
 card(s,x,y,2.8,1.45,'step '+(i+1));
 s.addShape(pres.shapes.OVAL,{x:x+0.2,y:y+0.2,w:0.55,h:0.55,fill:{color:C.accent1},line:{color:C.accent1},objectName:'step num '+(i+1)});
 T(s,String(i+1),{x:x+0.2,y:y+0.2,w:0.55,h:0.55,fontSize:18,bold:true,align:'center',valign:'middle',color:C.background1});
 T(s,d[0],{x:x+0.9,y:y+0.25,w:1.8,h:0.45,fontSize:17,bold:true,color:C.text2});
 T(s,d[1],{x:x+0.2,y:y+0.85,w:2.45,h:0.45,fontSize:14,color:'3D5A64'});});
s.addNotes('Open Go Configure Software Hub, start a new project, then follow these six steps. The demo guide has a screenshot for each one.');

// 7 SDC
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Tool flow'});
s.addText('The clock constraint had to be written a special way',{placeholder:'title'});
shot(s,'08_sdc.jpg',0.5,1.25,5.3,'SDC screenshot');
card(s,6.1,1.25,3.4,3.0,'sdc note');
T(s,'Ignored silently',{x:6.3,y:1.35,w:3.0,h:0.35,fontSize:16,bold:true,color:C.accent3});
T(s,'create_clock … [get_nets clk]',{x:6.3,y:1.72,w:3.0,h:0.35,fontSize:12,fontFace:'Courier New'});
T(s,'Works (AN-FG-036)',{x:6.3,y:2.25,w:3.0,h:0.35,fontSize:16,bold:true,color:C.accent1});
T(s,'create_clock -period 20.000 -name clk {clk} -waveform {0 10.000}',{x:6.3,y:2.62,w:3.0,h:0.65,fontSize:12,fontFace:'Courier New'});
T(s,'Without it the tool checks against 500 MHz and shows fake failures.',{x:6.3,y:3.35,w:3.0,h:0.75,fontSize:14,color:'3D5A64'});

// 8 Results chart
pres.addSection({title:'Results'});
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Results'});
s.addText('Pipelining sped up the typical chip by 15%',{placeholder:'title'});
s.addChart(pres.charts.BAR,[{name:'Two-stage',labels:['Typical','Slow 85 °C','Slow −40 °C'],values:[62.6,37.0,34.5]},{name:'Four-stage',labels:['Typical','Slow 85 °C','Slow −40 °C'],values:[71.7,38.9,36.7]}],
 {x:0.5,y:1.2,w:5.9,h:3.85,barDir:'col',chartColors:['8FB8B5','0B7A75'],showValue:true,dataLabelPosition:'outEnd',dataLabelFormatCode:'0.0',dataLabelFontSize:12,dataLabelFontFace:'+mn-lt',dataLabelColor:'1B2A30',
  showLegend:true,legendPos:'b',legendFontSize:12,legendFontFace:'+mn-lt',catAxisLabelFontSize:12,catAxisLabelFontFace:'+mn-lt',catAxisLabelColor:'3D5A64',valAxisLabelColor:'3D5A64',valAxisLabelFontSize:11,valAxisLabelFontFace:'+mn-lt',
  valAxisMaxVal:80,valGridLine:{color:'E0E6E8',size:0.5},catGridLine:{style:'none'},showTitle:true,title:'Highest usable clock (MHz)',titleFontSize:14,titleFontFace:'+mn-lt',titleColor:'0B3C49',objectName:'fmax chart'});
card(s,6.7,1.2,2.8,1.7,'pass card');
T(s,'+6.1 ns',{x:6.85,y:1.3,w:2.5,h:0.75,fontSize:36,bold:true,color:C.accent1,fontFace:'Cambria'});
T(s,'slack at Typical: passes 50 MHz',{x:6.85,y:2.1,w:2.5,h:0.6,fontSize:14,color:'3D5A64'});
card(s,6.7,3.1,2.8,1.95,'fail card');
T(s,'−7.2 ns',{x:6.85,y:3.2,w:2.5,h:0.75,fontSize:36,bold:true,color:C.accent3,fontFace:'Cambria'});
T(s,'slack at Slow −40 °C: still fails, the SPI logic is also too slow there',{x:6.85,y:4.0,w:2.5,h:0.9,fontSize:14,color:'3D5A64'});

// 9 Timing screenshot
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Results'});
s.addText('Go Configure confirms 71.7 MHz at the typical corner',{placeholder:'title'});
shot(s,'20_timing_typical.jpg',0.5,1.25,5.9,'timing summary screenshot');
const kv=[['Constrained period','20000 ps'],['Worst slack','+6061 ps'],['Max frequency','71.746 MHz'],['Critical path','now in SPI logic, not the multiplier']];
kv.forEach((d,i)=>{const y=1.25+i*0.85;T(s,d[0],{x:6.75,y,w:2.8,h:0.3,fontSize:13,color:'5C8A99'});T(s,d[1],{x:6.75,y:y+0.3,w:2.8,h:0.45,fontSize:17,bold:true,color:C.text2});});

// 10 Verification & resources
s=pres.addSlide({masterName:'CONTENT',sectionTitle:'Results'});
s.addText('The faster design is verified and even smaller',{placeholder:'title'});
[['11,862','simulation checks passed, 0 errors',C.accent1],['350','LUTs used (was 366) of 1120',C.text2],['+28','flip-flops for the new registers',C.accent6]].forEach((d,i)=>{const x=0.5+i*3.1;
 card(s,x,1.3,2.8,1.9,'result '+(i+1));
 T(s,d[0],{x:x+0.2,y:1.45,w:2.4,h:0.95,fontSize:44,bold:true,color:d[2],fontFace:'Cambria',align:'center'});
 T(s,d[1],{x:x+0.2,y:2.45,w:2.4,h:0.6,fontSize:14,color:'3D5A64',align:'center'});});
T(s,'The testbench sends SPI messages exactly like the RP2040 and checks every answer against a Python model. The older two-stage design also passed 1010 operations on the real board.',{x:0.5,y:3.55,w:9,h:0.9,fontSize:15});

// 11 Conclusion
pres.addSection({title:'Conclusion'});
s=pres.addSlide({masterName:'DARK',sectionTitle:'Conclusion'});
s.addText('Pipelining took the multiplier off the critical path',{placeholder:'title'});
s.addText([
 {text:'Key results',options:{bold:true,color:'F2A541',breakLine:true}},
 {text:'Working 50 MHz clock constraint found for Go Configure',options:{bullet:true,breakLine:true}},
 {text:'Typical corner: 62.6 to 71.7 MHz, with fewer LUTs',options:{bullet:true,breakLine:true}},
 {text:'Slow corners still below 50 MHz because the control logic is slow there too',options:{bullet:true}}],{placeholder:'body',paraSpaceAfter:6});
s=pres.addSlide({masterName:'DARK',sectionTitle:'Conclusion'});
s.addText('Thank you',{placeholder:'title'});
s.addText('Questions welcome  ·  Code: github.com/Pratham7767/shrike-lite-mac',{placeholder:'body'});

(async()=>{await pres.writeFile({fileName:__dirname+'/mac_presentation.pptx'});await applyTheme(__dirname+'/mac_presentation.pptx',THEME);console.log('ok');})();
