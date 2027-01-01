"use strict";
// Time zero is the first decoded AAC sample. The four-beat opening sweep
// ends at 1.655 s. The last impact is on the downbeat after phrase 88.
const LOUD={key:'loud',name:'FCKN LOUD',bpm:160,phase:1.655,finish:273.136,count:88};
function loudChart(level,spec=LOUD) {
 const beat=60/spec.bpm,player=[],rival=[],decoys=[];
 // Each row spans 8 beats. Left is the rival, right is Dogi. An odd slot
 // is an authored 187.5 ms pickup. The original grid stays locked to 160 bpm.
 // Strong kick fills at 15+7.5, 18+7.5, 25+3.5, 33+7.5, 43+5.5,
 // 44+0.5 and 83+6.5,+7.5 share their exact attack with the stage cues.
 // Lowercase sustains for three eighths. Dots add ghost accents on Hard.
 const parts=[
 // Call & response, 01.655
 'L-D-RUL- --------|-------- L-R.D-U-',
 'R-U-LDR- ----R---|-------- R-L-d---',
 'D-R-ULD- --------|.-.----- D-U.L-D-',
 'U-L-DRU- --------|.-.-L--- -----.--',
 'L-R-DUL- D---R---|D-.-U--- L-R.D-R-',
 'R-D-ULR- --------|L-.-U--- R-L-d---',
 'U-D-RLU- L---D---|L-.-R--- D-U.L-U-',
 'D-U-LRD- -----U--|.-.-R--- ----U---',
 // Stuttering vocal, snare roll, then the short silence before the kick
 'L-DU-R-L R---D---|U-L.R-D. L-D-R-U-',
 'R-UL-D-R L---U---|D-R-L-U- R-U.L-D-',
 'LDRU-D-L U-R-L---|L.R.D-U- R-D-L-U.',
 'RUDL-RUD --------|R-D-L--- --LR----',
 'D-L-R-UL U-L-R-D-|U-.-D-RU L-D-U-R-',
 'U-D-L--- R-U-L---|R.L-U-.- --R.LU--',
 // Drop I, 43.655. Outward split, inward split, then the first diagonals
 'X---U-R- D-L-D-U-|X-U-D-R. L-U.R.D-',
 'L-D-R-UL R---D---|R-U-L-D. U-L.D.RL',
 'Y-L-D-R- U---R-D-|U-L-R-U. D-L.U.R-',
 'R-L-UDR- L-------|L-D-U-R- --LDR.U-',
 'D-R-LUD- --U-R-L-|A-U-R.D. L-U.D.RL',
 'U-L-RDU- ----D---|U-D-L-U- D-R.U.L-',
 'R-D-ULR- D-L-R---|B-R-D.U. R-L.U.D-',
 'L-U-DRL- R---L-U-|C-L-U.D. L-R--U--',
 // Chopped double hook, 67.655
 'L-R-D-UL R-L-D-U-|X-U-D.R. U-L-D-U-',
 'R-DLU-R- D-UL-R--|U-L-R.D. U-LRD---',
 'D-LUR-D- U-R-D-L-|Y-L-R.L. U-D-L-U-',
 'U-D-R-LR D-------|L-R-U-DL R-u---D-',
 // The bass recedes. Echoes leave space for long poses
 'R-U-r--- D-L-d---|l-----R- u-----D-',
 'L-D-l--- U-R-r---|r-----D- L-U.----',
 'U-D-L-R- URD-L-R-|U-R.D-L. RDU.L-D-',
 'LUDR-LUD -----R--|d------- --UR----',
 'L-R-L-D- U-D-R-L-|R---D--- -.L-----',
 'D-L-U--- RU-L----|--.-R-D- L.R.--.-',
 // Drop II, 97.655. A kick on every beat and a syncopated hat answer
 'X-D-L-R- U-R-D-L-|X-D-U.L. R.DUL-U-',
 'R-L-DUR- L---U-D-|R.U.D.L- R-U-L.DR',
 'A-U-R-L- D-UL-D-R|U-L-D.R. L.U.R-L-',
 'L-DR-U-D r---D-U-|L.D.R.U- l---D---',
 'Y-L-D-R- L-DR-U-L|Y-L-R.U. L.DRU-L-',
 'D-U-RLD- R-U-L---|D.L.U.R- D-L.--U-',
 'U-R-U-R- U-R-U-R-|L-U-R.D- UR.L--D-',
 'L-D-L-D- L-R-----|R.D-U.L- R-LD----',
 // Back to the opening hook, now over the full kick
 'X-D-RUL- R---D-U-|X-U-D.U- L.R.D-U-',
 'R-U-LDR- U---L-D-|R-L-U.D- L.R-D-U-',
 'Y-R-ULD- D-U-L-R-|Y-L-R.D- U.L.R-U-',
 'U-L-DRU- LR-D-UL-|U-L-D.R- U.LRD.-.',
 'A-R-DUL- U-R-D-L-|RUL-U.L- R.D.L-U-',
 'R-D-ULR- L---U---|B-D-R.D- L.U-R---',
 'E-D-RLU- D-L-R-U-|A-U-D.U- L.R.D-U-',
 'D-U-LRD- U---R-D-|E-D-U.R- l----.U-',
 // Breakdown, 145.655. No metronome notes over the stop
 'd------- --------|D------- --------',
 '-------D --L---R-|-------- --------',
 '-----R-- UL-U--D-|-------- --------',
 '-------- L-R-----|-------- --------',
 // Cut-up voice / static
 'R-DUR-L- D-L---R-|X-ULR-D- L-U-R-D-',
 'D-LRD-U- L-R---D-|R-D.U-L- D-R-l---',
 'L-URL-D- R-U---L-|D-LRU-D- L-D.R-U-',
 'U-RLU-D- L-------|U-R.D-L- .-------',
 // Twelve-second crescendo
 'l---u--- r---d---|u---r--- --D-L-.-',
 'r---D-U- l---D-R-|--D---L- u---R-D-',
 'D-L-U-R- LD-RU-D-|L-U.R-D. u-----L.',
 'R-U-D-L- --------|---.-R-U --------',
 // Alternating bass stabs and vocal, 181.655. Pull back before the drop
 'D---L--- D---R---|.-U-.-R- .-D-.-L-',
 'L-R-U-D- L-RU-DL-|U-.-D-R- L-UDR.--',
 'd------- u-------|r------- --------',
 '------L- D-U--R--|------.- D-L-----',
 // Drop III, 193.655
 'X-R-D-L- U-R-L---|X-D.L-U- R-DLU.R-',
 'L-DU---- D-UL-R--|L-U.D-R- U-L.D---',
 'B-D-R-U- L-D-R-U-|C-R.U-D- L-U.D.R-',
 'U-L-D-U- R-L-U-D-|U-L.R-D- L-U.----',
 // Sustained saw lead. First traps are in the holes between notes
 'Y-L-U-R- D-R-U-L-|Y-U.R-D- l---U-D-',
 'R-U-D-L- U-D-R---|R-D.L-U- r---D---',
 'D-R-L-U- R-L-D-U-|A-L-U-D- r---L-D.',
 'L-D-R-L- U-R-D-L-|L-U-R-D- -.R-L.D-',
 // Push the lead against the hats
 'E-D-L-R- U-D-L-R-|B-R.U-L- D.R.U-L.',
 'R-L-U-D- L-UR-L-U|R.U.L-D- U.LRD.R-',
 'C-U-R-L- D-R-L-U-|E-L.D-R- U.D.L-R-',
 'D-UR-L-D R-U-D---|D.L.R-U- L.D.R---',
 // Reprise
 'L-D-RUL- X---R-L-|X-D.R-U- L.R-D-U-',
 'R-U-LDR- D-L-----|R-U.D-L- R.L.--U-',
 'U-R-LDU- Y---D-U-|Y-L.U-D- R.U-L-D-',
 'D-L-RUD- L-D-X---|D-R.U-L- D-R-X---',
 // Final eight phrases, hats and kick in lockstep. Rest before the last hit
 'X-D-U-R- L-D-R-U-|X-U-D-U- R.L-D.U-',
 'L-RD-U-L R-L-D-U-|L-R.U-D- R.L-U.D-',
 'A-R-U-D- L-R-D-U-|E-D-L-D- U.R-L.U-',
 'R-U-L-D- R-L-UDLR|R-U.D-L- U.R-DULR',
 'Y-L-D-R- U-R-D-L-|D-L-R-L- U.D-L.R-',
 'D-U-LR-D U-L-R-D-|D-U.L-R- U.D.R.L-',
 'B-R-D-U- L-D-R-U-|C-L-U.L- R.D.L.U.',
 'U-L-R-D- l---D---|U.L.R.DL ----X---',
 'X------- --------|X------- --------'

 ];
 const masks={L:1,D:2,U:4,R:8,X:9,Y:6,A:3,B:5,C:10,E:12};
 const keyMask=c=>masks[c?.toUpperCase()]||0;
 const when=(i,n)=>spec.phase+beat*(i*8+n*.5);
 for(let i=0;i<parts.length;i++){
   const sides=parts[i].replaceAll(' ','').split('|');
   for(let side=0;side<2;side++){
     const seq=sides[side],out=side?player:rival;
     const simple=side&&level===0;
     let prev=0;
     for(let slot=0;slot<16;slot++){
       let c=seq[slot],mask=keyMask(c);
       if(simple){
         // Keep the response and one or two downbeats from the call.
         // Do not move off-beat notes onto silent beats.
         if(slot%2 || slot<8 && slot%4 && i!==49)continue;
         if(slot===4 && i%4!==3 && keyMask(seq[0]) && i!==60)continue;
         if(mask&(mask-1))mask=i%2?mask&-mask:1<<(31-Math.clz32(mask));
       }else if(c==='.'&&level===2){
         // A pickup never repeats the finger needed on either adjacent eighth.
         const avoid=prev|keyMask(seq[slot+1]||parts[i+1]?.split('|')[side][0]);
         const first=(i*3+slot+(slot>>1))%4;
         for(let j=0;j<4;j++){
           const m=1<<((first+j)%4);
           if(!(avoid&m)){mask=m;break}
         }
       }
       prev=mask;
       if(!mask)continue;
       const time=when(i,slot),len=!simple&&'ldur'.includes(c)?1.5*beat:0;
       for(let lane=0;lane<4;lane++){
         if(mask&(1<<lane))out.push({lane,time,len,mask,pair:!!(mask&(mask-1)),bar:i,state:0});
       }
     }
   }
 }
 // Red crossed notes are placed after real notes so we can also test across
 // phrase boundaries. Even the longest judgement windows cannot overlap.
 for(let i=68;i<88;i++){
   if(!level && i%2)continue;
   const targets=level===2?[3,10,14]:[i%2?4:9];
   for(const target of targets){
     let placed=false;
     for(const shift of [0,-1,1,-2,2,-3,3]){
       const slot=target+shift;
       if(slot<1||slot>15||i===87&&slot>7)continue;
       const time=when(i,slot);
       if(player.some(a=>a.time===time&&(level!==2||a.pair||a.len))||decoys.some(a=>Math.abs(a.time-time)<beat))continue;
       for(let p=0;p<4;p++){
         const lane=(slot*3+i*5+p)%4;
         const close=a=>a.lane===lane&&time>=a.time-.46&&time<=a.time+a.len+.46;
         if(player.some(close)||decoys.some(close))continue;
         decoys.push({lane,time,len:0,bar:i,state:0,mask:1<<lane,trap:true});
         placed=true;break
       }
       if(placed)break;
     }
   }
 }
 decoys.sort((a,b)=>a.time-b.time);
 const field=[...player,...decoys].sort((a,b)=>a.time-b.time);
 return {player,rival,decoys,field,spec,beat,practice:false};
}

// Quantised envelopes measured from the supplied recording, not an oscillator.
// Kick samples use the peak and attack of the 31–125 Hz band per beat.
// The broadband level is smoothed and sampled every 1/16 note from time zero.
const loudEnvelope=(()=>{
 const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
 const decode=s=>Float32Array.from(s,c=>alphabet.indexOf(c)/63);
 const hits=decode(
   'Q520000000000000000000000000000000000000000000000000000000000000XG74420000000000D600000000000000'+
   'NLKLKLLL85100000yyyywvvwxwxwxyxvzzxyyyuwwwwy0004wxvuxvwvwwxxxw-XwyxvwxxvvsuuAKJFuvvstpsqusssutu0'+
   'xuwsqptsusssv000WG30000000000000ONLOMJIIDB6000000000000000300000_____-xy___yzzzs____wyz--___8988'+
   '_____--y-z_-x_000000000000000z00yxxwxuwsutvvwwsswrutxuvttuutQ0vJxvxwwvvttuxuvtuCzvxwysvvtvwwSXXR'+
   'f6410000000000000000000000000000S5100000000000001000000000000000cF66300000000000J700000000000000'+
   'HBGBHJIB00020000E000000000000000lolklom0nllmomn0lmnknnlmlllk0000_zy-___z__zx__z0_yyvzzuV_zwyB060'+
   '_zz-___-_y_y_-_z--_z_-z-_yzzzy-0-__xz_yy-zz__-00zy-y-z-y_yzy00w0______z__y-z-__zz__-yz_-_z_z_-_v'+
   '_______y-z_-_z-_-yz_-zzzz-yy00X0X0000000');
 const power=decode(
   '000001112344578BDHWZUQVSPOTQSTQKKKLGGJSQSTTPTSUQRQSQQNTQOOSQSSPKLKLFGKQNRSUQPRUTTRRQQOTQNMSPRSPK'+
   'KKLFGISQSSTPTSTQRQSQQNUQONSQSSPKKJEB9DMLOPPOMNRRRRXVUSTSRPTSTUSNMLNIHJSRSTUQUSTRRRUTSOSSSOSSTTQM'+
   'MLMHIKROSSUQQRUTUUVSROTSROTRTUSMMLMHHJSQSTTQTSTRRQTSSPVSPPTRTTQMNKGDCEOOQRSSRQTTTUgibbcZYZZXXYZW'+
   'WXaYXYYWVVXWVVXWWWYXWXXVVVXVUVWUUVZXVWWTUVVUTTWVUVbaaaaWXXYVWXXUVXWTVUWTTVVTUWVTUVUTSSTSSRRQOONM'+
   'MLF646KMMNNLMMMMMIScecYcedZcfdZcacZcecYcecYcfdYcecaaZWXYXRTSNMOLIHLKGGMMMOOMMNOMIJp___-___z___z_'+
   '-_y_z-x_z-x_y-x_xzy_z-x_z-y_z_x_yzx_xyx_z-x_xzx-w-y___z___y___y_-_y_z-y_z_w_y-x_yzx_y-x_z-x_z_x_'+
   'yzYMMKNKOOKGMLORTXr___z___z_z_x_z_y_z-x_y-x_y-x-w_y_-_y___y_-_y_ywz_-_y_-_z_-_fionu___y___z_-_y_'+
   'z_x_z-y_y_x_y-w_yzw_y-x_y-x_y-w_yzfYXdeffdfgefeecTp___y___y_-_y_--x_zzx_yyw_xyw-z_x_yzx_zzw_yzw_'+
   'z_x_z-y_y-x_z_hVTUq_-_z_-_y_-_y_-_x_z-x_yzx_xyx-yzx_zzx_y-x_x-x-zz-___iSUUVURUcYYVdgabhfdYYXYbda'+
   'bYaZZbfZZXZYYYdZXUXVVWbWWSVTTVaUVSVUTUbbdbYWZYWXZVdedcfeeddddbecbaaabacaaZZZZYaYZXVXWWWWXVVUTSRQ'+
   'ROB445MQRSRPSRRQQPUYYYYYYYYXYXWWXYXXXVWXYYWXYXYZZXYZXXXXWWXWWUWVVVROQQRPPLQOLKONRMr__y-_-x-_-x-_'+
   'zw-_yvy_wuy_vux_wtx_vux_vux_wux_vux_wux_vtx_vtw-____ywz_xvy_wuy_vux_vtw_vux_wux_vux_vtx_vty_vuy_'+
   'vueTWXVTWWURWWUSVWt__y-_-x-_zxz_zwz_xwy_wuy_wux_wtx_vtx_vtx_vtx_vux_vqu_voYRONTSNOi___w___v___v_'+
   '__v___w___v___v___v___v___v___u___u__u__w_hPQPPPPQp_______z_-_z_y_z_y_y_y_z_y_y-y_y_y-y_x_y_z_z-'+
   'x_y_x_y_y_x-x_y_y_y_xzy-x-y_y_y-x-y_y_y_x_z_y_y-y_y_y-y-x_y_y_y-x-iYeYUSorssknkhecs_y_z___-___-_'+
   '-_z_y_z_y_y_y_z_y-y_y_y_y_y_y_z_y_y-y_y-y-y_y-fSXVq_____-_-_-_-_y_y_y_y_y_y_y_z_z_y_x-z_x-y_y_z-'+
   'x_lccnjmhabmjmhjiSWgYTOMNMIHJIHHHFEDEDDEFDCCCCCCDDCBBBBBCBBAAKXRTYWRYSWTOXUUVOUWYWOJKJKJIJIIMMMN'+
   'NMMMNNOLKNLLOLKNKFHGGHFDECDDCBCBBCMNNOPNNOFCEFHIJOZdSOTSSSSQPMSQNKRQMJLJJJLIEDJIIGPPMKQPRRRPOLRQ'+
   'LJRPLJKIJILIIHJIHHQQNKQPQQRPOLRPLKRPMKKIKJKHEDJIIGPPMKQPQRQPOLRPLMXTGQbUXXRLNXRMVagmeabaZZaaZYZa'+
   'ZYZYXWXXVVYXWVXXWWWVVUWVVVVVUUWVVUVVUVXVVVWVVVWXWVYbaYYXXYXWWUUVVUUUVSTTTSTSRRSSSSTTTSSRSSTTTTTU'+
   'UTRSRQRQPPOOONMLJKRTMKPMJIPTMKPNJIQTMLRUMLRTMLQNJIKHJJKHJJKHJKLHJKONJIOOOQQOPQSPKIOSFAGIIIIIDDGI'+
   'JGHIECGIIHHIIIIIJIIJFDHIIHHHEDHKQNNMJHMNOOPPOOSQPQowwyyxwyyxwyxxwxyxxyyywxxxwvZWbdrxwxyywxxxxyxx'+
   'xxxxwyyxwxxxxwcOMNoxxyxxwxxwwxxwwyyyxxxxwxxxwxxwwxxwwxxxwxxxwxxwvvdUWXXVVRUSQNRRWOrz___z___-___-'+
   '___xzz_wz__yzz-wyy-vxy-wyz-xy__xyz-vxy-wz__xyzhWUWp___w___x___w___v__-u__-v__-rrrsv___w___w___w_'+
   '_-hSVZUWUWVOYWWUVZt_usy_vty_vtz_vty_vsz_vwy_xuy_uty_usy_uty_wuz_vty_vsy_vuy_uty_uty_usy_vuy_wuz_'+
   'vsy_usx_vvy_wuz_wuy_tsy_vty_wuz_wty_usy_vuy_vufRQSq_usy_xvz_wtz_vuy_uty_wwy_yvz_vuy_vtz_xvz_wtz_'+
   'vty_utz_xuRLXZTNUXr_vty_wvz_wtz_vuy_vty_xvz_xuz_vuy_vsy_wvy_vtz_vtfTQPUTTTpdSSSQRQr_-y-_-z-_-x-_'+
   '-x-_ywz_xwy_xwz_wvx_wvy_wvy_wuy_wvy_wvy_wvy_wvy_xvy_wuy_wwy_xvy_wvy_wuz_wvy_wvy_wux_vuy_vuy_wvy_'+
   'wux_wuy_xvy_z_-______z-__y-_-x-_-wz_zwz_xwy_xvy_wuy_xvy_xuy_xvy_xvy_xvy_xux_xvy_wvy_wvy_wvy_wuy_'+
   'wvy_vuy_vuy_wvy_vuy_wuy_vux_vtx_vsZNRQOMRQShonYMQRXdYXMECCDA999988777665554444333332222222211111'+
   '11111111100000000000000000000000000');
 // Sub-bass pressure per beat and drum/syllable attacks per sixteenth, both relative to LOUD.phase.
 const pressure=decode(
   'IEB6444333333333333333333333100033333333333333333343333333331013KKFECA9643332322B9544579BB961000OSUR'+
   'UUUUJC820000oy__zzzxyyzyxyxu-__-zzyxyyzzD407qyzyyyyu--ysz-_lyzzyyzyxxxwxTMPKrxzxvutvvvvxwwwCrwyxvvut'+
   'uvwhwC48LJB5211111111111ILLLKJJIHGC821003444444455241000oy_-ywvvvvwuuuuyzywvuuuvvvvvHA77qy_-ywwvuuvv'+
   'tuB3oy__________w-D3ox-zywvvvwwwwwvvvvvwxwwvvvvvPQWGnx--yxwvvwvxxvvCrwzzxwwwvvvwbWcVXHB8543333333333'+
   '3333333333333311KE964433333333336544433333331000NIHFCA9643332222DA653211468AB952D3E3EFG4458A2100C210'+
   '000000000000jruuuutXqsuuuuuCmruuuuttututD510oy-zyxwvvwvvwvvNtz---yxbwz-zI9A5mtvwwwwwxwwvwwxwxwwwxvvw'+
   'xwwvvwwCnsvvwvvvwvvuwvC3lsvvvvvvwvuvE6P9qwzzywutuuutuuuuuuuvuvuuuuvuuuztyyzxxvutttttuuuuuuuuttututtu'+
   'E6ZASB743211');
 const attackMap=decode(
   '_GE7k766_6q5v584_362_7_5k2F4h4C4_9H4xDC6_Cu2y555_154e2BDZBe4R869R7C5q86A_By4t6A3_252_8_5k5H5Z7A4_DH5'+
   'pCA5_Dk5k5952100O16AF8a45985_GHJ_9E8_9p7o4A4_742_9_8r8G7k588_AEG_CEF_6R2r795_477d28FW9c9LG74_E9B_DC9'+
   '_5h8o6E4_381_7-7j6I7e296_GF6e9B7_Ci7c8H33110V67BXEKGOE5G-JbFsHTCkRc6hHV9hLODZATBkFbEq9K7gMLAjIN8qMP9'+
   '_IMDrLLIjIX7pMO5mBO5tEb7xQZDiEJKZGQBkIT8jJQKfLQBgDb8bQINZOLMgKPEMSJGH200_7-6G6AB7577_J77_Q87_TC7_M_N'+
   '_K7C-NAD_M79_N5A_bhG_aTB_CA9w766O333_9_6i6_9P233_0Qn_0RY_1ON_0_J_4SC_5_E_7_G_3MI_0NB_1LB_0OQ_0_8_5QG'+
   '_3_K_6_H_4_5_0PA_0OE_0TD_0dE_6YF_3_F_1_S_7SG_0RE_0NI_0NT_0La_6BA_7zF_5u8_6CC_DbG_DSB_FaD_AhF_DQD_7_E'+
   '_A_E_8_B_GTD_BSD_LqB_CUx_4V9_6_D_9_B_VKA_AXH_CcA_BfA_AjI_DSF_8_J_4_G_6eJ_DZJ_6RA_DuC_6iF_gbPfHNGKIxH'+
   'RS77_AW8_IUD_DkF_BnA_QgI_BeFySND_EeF_9RA_AXA_BaH_EzD_7XD_DzA_6bByAF7_7XK_7NB_CpC_BvC_JgN_GeK_PRG_9OF'+
   '_DR8_9WG_7QF_z___AX9p9E8LDT9xFJA_CRFnCPFZ8dFuFO8gVcMfDRCZUSCyGN9UAODvEG8SERCz9MAgEQ9jAYGXDMGICJCgCZD'+
   '-BeGh9ZAzGgCnEoEuFnGhIjB_8dEgQPLQOFGQGNKMCKG1000q8k6J7CD7676_CEGSDEJWBDGK99IP7UBZABJNFAGI8DDKBHDV77G'+
   'YAA7iADGiggfoGeEQ800SA94_ip__bz-_e_Q_JnK_____G_K__UK_NX__Ksg_Jzt_T_T_MfM_JXb_KiR__jT___P_Koj_Lwt_c_N'+
   '_IuQ_____M_U__WS_OU__Ctk_Ry-_N_U_IxS_8_At8L8l7GEn896_q_m_p_q_h_P_K_P___u_K_Q__cW_SZg_J_Z_R_S_O_T_InM'+
   '_JUK_KyIaFHIt9E8_aaH_ddM_U_J_XZG_h_UkW_VolIL_aDM_clI-ZcM_TtF_daGzZE_rK_XH4F89B77_BXE_DTC_8vA_9eG_J_M'+
   '_7_9_9VN_8QI_9ZD_8VD_JrE_6hC_K_L_BWJ_GdN_IOI_EWD_AXC_CpH_5mH_KwJ_5_5_9cK_DJF_EbD_BWF_D_C_9aG_NpNw8rL'+
   '_DvC_WoI_E_9_BVF_EnE_4rJ_P_H_DmC_DYD_7SB_GSL_9QE_DiD_2rH_T_M_9WG_Jc9sBL7_GWJ_LTG_CgH_AtI_PwN_5_8_AUJ'+
   '_FVA_GZM_IYM_GoD_6rI_sjZ_TeWVUmT_SE6fK564447346247931344616122434232512121503021C5p8A0759B6A8B93C57B'+
   'A7A2945275qEY6JCsp-dD8_BI_C8z7A48696644253713250_27L_2BOL8A8H786_A57_Dh5x697d6A4_998_ASC_524_9B5_786'+
   '_9rB_BJ3i7A4_766_8T6v7g8_3I6_D44_Dr5_A82kA54_995_AYC_822_7AA_586_Dt5y7A6f595V4730666RJFE9EKGwEAFSDHK'+
   'fGQJcFUFTBEIZDMAYCEHgIIIXBEIfDKFPFNEUGGGYHH7RKFDUBLGUEQIjIWHcDbJUKgEVFcGaFb9UBZGSCTETCeJMMSEIFVCNLdM'+
   'QJaM8CFBGEEAC8CEG8HKVWVWl747_VTQv437_YQQ_SbS_QTS_265_EHB_A64_552_443_A66_7_6mB_5cA48q8B2h8F6L705Z957'+
   'c894c6U6M8S4OBB6O7E5TBHBH304UCK8cA44b58DC6N7GB86_GMA_J_G_HE8_P9H_CGD_I_J_H_EwJIC_KC7_Gj8_HE9_KDB_DHA'+
   '_K_G_J_D_763_HC9_K_F_HE7_M9H_KFB_NwM_FjB_KF8_GIC_NjL_CD7_JJH_WSk_KWFNA20N7A0_APJ_3_C_8CH_85E_2d6_2cC'+
   '_5E9_CCH_267_4VA_GGOwA7N_3v5_Yt9_BDFMD9I_HC9_GUB_MGA_NEA_G-C_En9_KC8_unypHB7_GSC_QF9_KK7aBe8mQ6LpjiQ'+
   'iOVW_HmH_AtN_HZG_8RJ_B_B_5_B_GSD_8_s_K_B_5_O_BbK_8VJ_K_K_B_E_Vxj_9_r_K_9_A_F_AWK_CVG_K_B_C_L_GnG_6XH'+
   '_S_B_BzJ_GWF_6ZM_AsE_8_C_4bI_9I9_PdB_A_E_JOC_DKE_GcC_9VK_KVL_EWP_CU9_8qL_KRL_ASI_DsC_B_F8RYO_ANM_KfB'+
   '_7zS_JNH_AML_HiF_7ZH_LQI_BUG_DSB_5zK_HZF_7TFt9M7_C-7j4PDODI8_UOO_HPS_eVK_EQS_cbP_GVT_XYR_AYN_WTT_DWJ'+
   '_kZJ_KcQ_hXP_LcS_fXJ_CWQ_dUV_LdR_maX_MdP_YUP_GWO_aaN_JUU_jYT_PVR_fdS_DZQ_diR_IgY_Y_I_____VeI_JWG_aSE'+
   '_PVH_WVN_HRF_gYF_EcK_VcE_EhF_hfG_NiK_ecP_NdI_UdJ_LVM_beG_IuJ_jmO_JxN_jiX_GqU_cpV_KmQ_bpS_Muo_upa_Uwl'+
   'ULaURSaFmfdFDTUIq9533311300010100100000000000000');
 const swells=[[8,14],[26,32],[56,60],[62,64],[67.5,68],[71.5,72],[79,80],[84,88]];
 const sections=[
   [0,'ВЫЗОВ'],[8,'РАЗГОН'],[14,'ДРОП I'],[22,'НАТИСК'],
   [26,'ЭХО'],[28,'РАЗГОН'],[32,'ДРОП II'],[38,'СБОЙ'],
   [40,'РЕВАНШ'],[48,'ФРИСТАЙЛ'],[52,'ПЕРЕХВАТ'],[56,'РАЗГОН'],
   [60,'ПУЛЬС'],[62,'ЗАТИШЬЕ'],[64,'ДРОП III'],[68,'ЛОВУШКИ'],
   [76,'ПЕРЕГРУЗ'],[80,'ФИНАЛ'],[88,'ОТБОЙ']
 ];
 const drops=[[14,1],[18,.52],[22,.62],[32,1],[40,.9],[44,.48],[52,.45],[60,.55],[64,1],[68,.95],[72,.86],[76,.56],[80,1],[88,.89]];
 // Extra attacks of the kick between beats, including the two rapid fills.
 const fills=[[15,7.5,.9],[18,7.5,.9],[25,3.25,.84],[25,3.5,.88],[25,3.75,.91],
  [33,7.25,.85],[33,7.5,1],[43,4.5,.41],[43,5.5,.78],[43,6.5,.52],[44,.5,.89],
  [83,6.5,.99],[83,7.25,.92],[83,7.5,.9],[83,7.75,.95]];
 for(let k=0;k<13;k++)fills.push([38,k+.25,.98]);
 const beat=60/LOUD.bpm;
 for(const f of fills)f[0]=LOUD.phase+beat*(f[0]*8+f[1]);
 return t=>{
   const absolute=(t-LOUD.phase)/beat, n=Math.floor(absolute+1e-8),phrase=Math.floor(n/8);
   const elapsed=Math.max(0,absolute-n)*beat;
   let kick=(hits[n]||0)*Math.exp(-elapsed/.083),drop=0,section=sections[0][1];
   for(const f of fills){
     const dt=t-f[0];if(dt>=-1e-8&&dt<.36)kick=Math.max(kick,f[2]*Math.exp(-Math.max(0,dt)/.075));
   }
   for(const [bar,strength] of drops){
     const dt=beat*(absolute-bar*8);
     if(dt>=-1e-8&&dt<.8){drop=strength*(1-Math.max(0,dt)/.8)**2;break}
   }
   for(const [bar,title] of sections){if(phrase<bar)break;section=title}
   const x=Math.max(0,t*4/beat),idx=Math.floor(x),frac=x-idx;
   const energy=(power[idx]||0)*(1-frac)+(power[idx+1]||0)*frac;
   // Ease the level changes but let a big bass arrival strike on the first frame.
   const pressureNow=pressure[n]||0,prev=pressure[n-1]||0;
   const intensity=pressureNow>prev+.25?pressureNow:prev+(pressureNow-prev)*Math.min(1,elapsed/.086);
   const frame=Math.floor(absolute*4+1e-8),q=Math.max(0,absolute*4-frame);
   const attack=Math.max(attackMap[frame]||0,(attackMap[frame-1]||0)*.20)*Math.exp(-1.6*q);
   let rise=0;
   for(const [a,b] of swells){
     const z=absolute/8;
     if(z>=a&&z<b-1e-8){const p=(z-a)/(b-a);rise=p*(1.55-.55*p);break}
   }
   return {kick,energy,drop,section,intensity,attack,rise};
 };
})();
function musicFX(t){return loudEnvelope(t)}
