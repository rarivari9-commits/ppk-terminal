// Путь после конца. Cartography from nodes/map.2c2a49246727.js.
// Preserve the original survey grid (1 200 × 2 025, 30 units = 25 km).
(() => {
  'use strict';
  const sites = [
    ["nw", 707, 71.5, "Нефтяная вышка", "Стратегический ресурс", "Источник топлива для корабля «Ковчег».", "94867f7e-0716-44f1-ab02-0e3df69d7603"],
    ["lp", 893, 343.5, "Лёд-Порт", "Северный маршрутный узел", "Стоянка корабля «Ковчег».", "6362f66f-154f-4343-9c71-5eaf1a455b2e"],
    ["ok", 882, 532.5, "Окоп", "Перевалочный пункт", "Укрепления на подступах к порту.", "7d4f64c4-f716-48ae-96f4-96f12af27198"],
    ["ct", 484, 670, "Чайнотаун", "Главный аванпост", "Центр торговли, воды и продовольствия.", "89c064f8-e60a-432a-a66d-1a314671e86c"],
    ["vs", 814, 800.5, "Станция связи", "Перевалочный пункт", "Радиовышка Чайнотауна и Отщепенцев.", "10fae1d8-96bc-485d-8630-c5f86ca86e8e"],
    ["mt", 243.5, 843.5, "Метеорологи", "Нейтральный перевалочный пункт", "Высокогорное поселение учёных.", "65ca4fd4-f396-49fd-8a50-c570e2d09e44"],
    ["fd", 376, 961, "Фрау Дэрт", "Перевалочный пункт", "Перекрёсток дорог из Чайнотауна, с завода «Ульм» и от Метеорологов.", "504fce6e-ca92-45f1-b7ae-2582f775d91e"],
    ["ot", 1011.5, 973, "Отщепенцы", "Главный аванпост", "Связь, бункерные маршруты и эфир.", "69743257-8f4f-4052-ad77-63ebedc60a5b"],
    ["ul", 259.5, 1203.5, "Завод «Ульм»", "Главный аванпост", "Промышленный и ресурсный центр острова.", "8dd30480-91eb-4bae-b97b-a241c89d76c6"],
    ["ho", 528, 1388.5, "Храм огня", "Особая зона", "Горный узел с горячими источниками.", "49d41a37-0004-4532-bc33-6b373fdb2ef4"],
    ["sh", 396, 1503, "Шахты", "Ресурсная зона", "Сырьё, древесина, материалы.", "aa4831dd-582c-42de-8295-14f14c00d54e"],
    ["ug", 915, 1546, "Угодья", "Особая природная зона", "Район обитания животных.", "e1926f67-1378-45fc-b2b7-3ed4c9810a14"],
    ["ab", 598.5, 1796.5, "Арт-батарея", "Военный узел", "Укрепления ББМ для обороны от крупных существ.", "4907c5e6-9158-4367-954a-c97b2adb9f91"],
    ["bm", 956, 1885.5, "ББМ", "Главный аванпост", "Добыча топлива и производство имплантов.", "d49f3a43-4ca9-4658-b004-c29fd72d51ce"],
  ].map(([id,x,y,name,type,description,record])=>({id,x,y,name,type,description,record}));
  const site = id=>sites.find(place=>place.id===id);
  // The old trips CT–UL, CT–MT and UL–MT overlap in pairs. Split them
  // once at the junction, retaining all three original totals and times.
  const roads = [
    ["ct", "vs", 250, 6.25, true, "484,670 551,694 643,731 728,765 814,800.5"],
    ["ct", "fd", 312.5, 7.8, true, "484,670 502,710 520,754 528,794 522,836 494,867 457,895 414,916 376,961"],
    ["ct", "ok", 325, 8.1, false, "484,670 553,647 635,620 718,594 790,566 844,546 882,532.5"],
    ["fd", "mt", 112.5, 2.8, false, "376,961 344,957 316,940 273,924 225,906 186,884 170,866 172,848 192,841 221,849 243.5,843.5"],
    ["vs", "ot", 175, 4.4, true, "814,800.5 870,835 914,862 948,889 978,916 1002,939 1011.5,973"],
    ["vs", "ok", 225, 5.6, false, "814,800.5 834,725 849,674 865,607 882,532.5"],
    ["ot", "ug", 475, 11.9, true, "1011.5,973 994,986 979,1005 954,1045 945,1083 932,1131 921,1182 915,1255 912,1341 913,1430 915,1546"],
    ["ug", "bm", 275, 6.9, true, "915,1546 914,1598 913,1645 917,1691 927,1748 938,1803 946,1854 956,1885.5"],
    ["bm", "ab", 350, 8.75, true, "956,1885.5 943,1838 928,1795 914,1766 900,1752 873,1745 848,1757 820,1778 795,1800 765,1815 736,1821 697,1817 648,1807 598.5,1796.5"],
    ["ab", "sh", 250, 6.25, true, "598.5,1796.5 574,1769 557,1725 546,1688 531,1659 489,1637 451,1620 415,1601 405,1575 419,1552 412,1529 396,1503"],
    ["sh", "ul", 250, 6.25, true, "396,1503 373,1475 365,1446 374,1416 384,1383 388,1354 382,1324 355,1312 334,1296 315,1268 287,1232 259.5,1203.5"],
    ["ul", "ho", 225, 5.6, false, "259.5,1203.5 287,1232 315,1268 334,1296 355,1312 382,1324 412,1338 435,1377 457,1391 481,1370 501,1371 517,1380 528,1388.5"],
    ["ul", "fd", 187.5, 4.7, true, "259.5,1203.5 275,1175 294,1140 328,1110 361,1070 366,1037 360,1000 376,961"],
    ["ok", "lp", 150, 3.75, false, "882,532.5 887,488 890,442 890,393 893,343.5"],
  ].map(([a,b,km,days,rail,points])=>({id:a+'-'+b,a,b,km,days,rail,points}));
  const trips = [
    ['ct','ul',500,12.5,true],['ct','mt',425,10.6,false],['ul','mt',300,7.5,false]
  ].map(([a,b,km,days,rail])=>({id:a+'-'+b,a,b,km,days,rail,via:'fd'}));
  const touches=(r,id)=>r.a===id||r.b===id;
  const other=(r,id)=>site(r.a===id?r.b:r.a);
  // New legs use estimates, e.g. CT–FD = (CT–UL + CT–MT − UL–MT) / 2.
  const estimate=r=>touches(r,'fd')?'≈ ':'';
  const km = r=>estimate(r)+r.km.toLocaleString('ru')+' км';

  const coast='M266 52L279 31 293 24 316 21 333 26 345 25 359 39 363 65 374 85 380 99 372 108 344 99 336 71 329 60 308 44 294 43 272 56Z '+
    'M124 131L150 139 168 149 193 150 210 163 226 184 257 204 279 214 304 207 327 204 353 207 378 204 398 188 406 157 416 160 420 184 437 194 463 200 475 217 490 256 494 278 477 301 478 324 490 345 501 376 499 398 506 423 524 441 517 464 497 493 479 524 465 548 456 581 444 613 442 646 448 665 449 694 447 712 441 761 455 778 458 802 480 824 475 885 457 904 420 901 401 876 402 850 408 817 392 823 366 837 339 845 311 842 272 859 249 854 232 818 221 779 203 746 173 736 147 745 134 735 125 714 126 685 135 672 139 631 135 594 97 586 73 579 53 583 41 576 43 556 58 547 78 545 90 531 87 491 79 470 47 451 28 433 27 417 40 410 63 396 57 381 65 358 62 341 42 329 31 323 29 310 41 309 63 322 91 339 121 358 144 374 166 369 150 347 137 305 150 278 153 222 164 192 137 180 119 176 113 165Z '+
    'M179 302L180 283 206 285 220 304 226 330 229 372 194 365 187 347 193 324Z';
  let serial=0;
  // All geometry and labels below are fixed survey data. Editable content
  // is resolved on demand and always written as plain text in the sidebar.
  function terrain(preview){
    const uid='survey-'+(++serial);
    return `<defs>
      <path id="${uid}" fill-rule="evenodd" d="${coast}"/>
      <clipPath id="${uid}-land"><use href="#${uid}"/></clipPath>
      <pattern id="${uid}-hatch" width="7" height="7" patternUnits="userSpaceOnUse">
        <path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" stroke="#76c890" stroke-width=".7" opacity=".34"/>
      </pattern>
      <pattern id="${uid}-grid" width="150" height="150" patternUnits="userSpaceOnUse">
        <path d="M0 150V0H150" stroke="#72be94" fill="none" stroke-width="2" opacity=".28"/>
        <path d="M30 0V150M60 0V150M90 0V150M120 0V150M0 30H150M0 60H150M0 90H150M0 120H150" stroke="#84c8a9" fill="none" opacity=".14"/>
        <path d="M0 6V0H6M144 0H150V6M0 144V150H6M150 144V150H144" stroke="#a9edbd" fill="none" stroke-width="2" opacity=".6"/>
      </pattern>
    </defs>
    <g transform="scale(2.181818)">
      <use href="#${uid}" fill="none" stroke="#467561" stroke-width="19" opacity=".12"/>
      <use href="#${uid}" fill="none" stroke="#6fa885" stroke-width="9" opacity=".2"/>
      <use href="#${uid}" fill="#183c32" stroke="#76b28a" stroke-width="1.7"/>
      <g clip-path="url(#${uid}-land)">
        <use href="#${uid}" fill="url(#${uid}-hatch)"/>
        <path d="M72 143Q181 199 180 236T273 317Q377 396 311 487T259 659Q375 712 401 647T498 472L520 397Q430 335 427 266T403 133Z" fill="#32634b" opacity=".55"/>
        <path d="M-5 325Q151 328 167 417T213 553Q274 620 248 667T307 880H80Z" fill="#4a6947" opacity=".57"/>
        <g fill="none" stroke="#86c893" stroke-width="1.2" opacity=".3">
          <path d="M23 384C79 460 180 401 184 510S289 579 270 688S381 734 373 866M-20 369C79 440 201 398 203 509S305 572 286 684S403 721 397 880M14 354C91 427 223 392 217 503S320 589 302 675S440 732 419 892"/>
          <path d="M183 144Q144 228 253 258T338 412Q340 506 433 523T523 557M205 140Q177 217 279 242T354 397Q363 489 432 500T514 523M221 126Q195 204 293 228T375 393Q378 462 445 478T525 486"/>
          <path d="M81 473Q183 471 150 528T236 682Q254 779 330 812M64 490Q162 477 132 530T207 675Q240 801 324 834"/>
        </g>
      </g>
    </g>
    <rect x="-2500" y="-2500" width="6200" height="7025" fill="url(#${uid}-grid)"/>
    ${roads.map(r=>`<polyline class="road-base" points="${r.points}"/>`).join('')}
    ${roads.map(r=>`<polyline class="road" points="${r.points}" data-road="${r.id}"/>`).join('')}
    ${preview?'':roads.map(r=>`<polyline class="road-hit" points="${r.points}" data-leg="${r.id}" tabindex="0" role="button" aria-label="${site(r.a).name} — ${site(r.b).name}"/>`).join('')}`;
  }
  function preview(button){
    // Crop the preview to the actual junction, retaining the survey scale.
    button.innerHTML=`<svg class="map-preview" viewBox="0 530 1110 775" aria-hidden="true">
     ${terrain(true)}
     ${sites.filter(p=>p.y>600&&p.y<1300).map(p=>`<g transform="translate(${p.x} ${p.y})">
       <circle r="13" stroke="#a4ebbc" stroke-width="4" fill="#0a251b"/><circle r="5" fill="#a4ebbc"/>
       <text y="${p.id==='fd'?51:-30}" text-anchor="middle">${p.name}</text>
     </g>`).join('')}
     </svg>`;
  }
  const main=p=>p.type==='Главный аванпост';
  const $=key=>document.getElementById(key);
  function el(tag,cls,text){
    const node=document.createElement(tag);node.className=cls;
    if(text)node.textContent=text;
    return node;
  }
  function action(cls,text,fn){
    const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;
  }
  window.PPKIslandMap=({find,read,confirm})=>{
    const modal=$('map-dialog'),pan=$('map-pan'),svg=$('map-svg'),panel=$('map-info');
    let pick=null, width=0, height=0, scale=1, fit=1, cx=600, cy=1012.5;
    const points=[],lines=[],hands=new Map();
    let bars, pending=0, lastScale, lastFit;
    function drawSelection(){
      for(const {p,b} of points){
        b.classList.toggle('on',p===pick);
        b.classList.toggle('related',!!pick?.a&&(touches(pick,p.id)||pick.via===p.id));
        b.setAttribute('aria-pressed',String(p===pick));
      }
      for(const {r,line,hit} of lines){
        const on=r===pick||!!pick?.via&&touches(r,pick.via)&&(touches(r,pick.a)||touches(r,pick.b));
        // At the fork south of Ulm both routes share the same first
        // bends. Paint the active line above its neighbour.
        if(on||pick&&touches(r,pick.id))svg.insertBefore(line,lines[0].hit);
        line.classList.toggle('on',on);
        line.classList.toggle('related',!!pick&&touches(r,pick.id));
        hit.setAttribute('aria-pressed',String(on));
      }
    }
    function row(name,caption,fn){
      const b=action('chart-row',name,fn);
      b.append(el('span','',caption));panel.append(b);return b;
    }
    function describe(){
      panel.replaceChildren();
      if(!pick){
        panel.append(el('h3','chart-legend','Остров Забытой Надежды'));
        for(const p of sites){
          const b=row(p.name,'',()=>select(p,true));
          b.classList.add(main(p)?'station':'point');
        }
      } else {
        panel.append(action('chart-back','← Все точки',()=>select(null,true)));
        if(pick.a){
          const path=[pick.a,pick.via,pick.b].filter(Boolean).map(site);
          const title=el('h3','chart-route');
          for(const [i,p] of path.entries()){
            if(i)title.append(' → ');
            title.append(action('chart-ref',p.name,()=>select(p,true)));
          }
          panel.append(title,el('p','chart-total',km(pick)),
            el('p','chart-description',estimate(pick)+pick.days.toLocaleString('ru',{maximumFractionDigits:2})+' сут. в пути'),
            el('p','chart-kind',pick.rail?'Есть железная дорога':'Без железной дороги'));
          if(pick.via){
            for(const p of [site(pick.a),site(pick.b)]){
              const leg=roads.find(r=>touches(r,p.id)&&touches(r,pick.via));
              row(p.name+' — '+site(pick.via).name,km(leg),()=>select(leg,true));
            }
          }
        } else {
          const p=pick,record=find(p.record,p.name);
          panel.append(el('p','chart-kind',p.type),el('h3','',p.name),
            el('p','chart-description',record?.description||p.description));
          if(record)panel.append(action('chart-ref chart-record','Открыть запись ↗',()=>read(record.id)));
          const direct=roads.filter(r=>touches(r,p.id)),via=trips.filter(r=>touches(r,p.id));
          for(const list of [direct,via]){
            if(!list.length)continue;
            panel.append(el('h4','',list===via?'Через Фрау Дэрт':'Дороги'));
            for(const r of list)row(other(r,p.id).name,km(r),()=>select(r,true));
          }
        }
      }
      panel.scrollTop=0;
    }
    function select(p,center=false){
      if(center&&!p)reset();
      if(center&&p){
        const a=p.a?site(p.a):p,b=p.b?site(p.b):p;
        if(Math.max(Math.abs(cx-a.x),Math.abs(cx-b.x))*scale>width*.42||
           Math.max(Math.abs(cy-a.y),Math.abs(cy-b.y))*scale>height*.43){
          cx=(a.x+b.x)/2;cy=(a.y+b.y)/2;
          scale=Math.max(fit,Math.min(scale,width*.75/(Math.abs(a.x-b.x)||1),height*.75/(Math.abs(a.y-b.y)||1)));
          layout();
        }
      }
      if(pick===p)return;
      pick=p;drawSelection();describe();confirm();
      if(center)panel.focus({preventScroll:true});
      labels();
    }
    const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
    // Try the seaward side of each marker first. Labels yield to points,
    // picked routes and main outposts. Cache font metrics between resizes.
    function labels(){
      const margin=scale<.18?7:10;
      const busy=points.map(({x,y})=>({x,y,h:margin,w:margin}));
      const priority=p=>p===pick?0:pick?.a&&touches(pick,p.id)?1:main(p)?2:p.id==='fd'?3:4;
      for(const mark of [...points].sort((a,b)=>priority(a.p)-priority(b.p))){
        const {p,b,x,y,w,h}=mark;
        const label=b.firstChild;
        if(x<=0||x>=width||y<=0||y>=height){
          if(label.style.visibility!=='hidden')label.style.visibility='hidden';
          continue;
        }
        const left=['nw','ct','mt','ul','ab','sh'].includes(p.id);
        const dx=(left?-1:1)*(w+13),dy=h+13;
        const offsets=[[dx,0],[0,-dy],[0,dy],[-dx,0],[dx,-dy],[dx,dy],[-dx,-dy],[-dx,dy],[dx,6],[dx,-6],[-dx,6],[-dx,-6]];
        if(p.id==='mt')offsets.unshift([0,-dy]);
        let visible='hidden';
        for(const [a,d] of offsets){
          const u=x+a,v=y+d;
          if(u<w+2||u>width-w-2||v<h+2||v>height-h-2)continue;
          if(busy.some(r=>Math.abs(r.x-u)<r.w+w+2&&Math.abs(r.y-v)<r.h+h+2))continue;
          busy.push({x:u,y:v,w,h});
          if(mark.dx!==a||mark.dy!==d){
            mark.dx=a;mark.dy=d;
            label.style.transform='translate(calc(-50% + '+a+'px),calc(-50% + '+d+'px))';
          }
          visible='visible';break;
        }
        if(label.style.visibility!==visible)label.style.visibility=visible;
      }
    }
    function bound(){
      // Keep at least a margin of sea available for edge labels.
      const hx=width/scale/2,hy=height/scale/2;
      cx=clamp(cx,Math.min(600,hx-90/scale),Math.max(600,1200-hx+90/scale));
      cy=clamp(cy,Math.min(1012.5,hy-45/scale),Math.max(1012.5,2025-hy+45/scale));
    }
    function layout(){
      if(pending){cancelAnimationFrame(pending);pending=0;}
      bound();
      const hx=width/scale/2,hy=height/scale/2;
      svg.setAttribute('viewBox',[cx-hx,cy-hy,hx*2,hy*2].join(' '));
      for(const mark of points){
        const x=mark.x=(mark.p.x-cx)*scale+width/2,y=mark.y=(mark.p.y-cy)*scale+height/2;
        mark.b.style.transform='translate('+x+'px,'+y+'px)';
      }
      labels();
      if(lastScale===scale&&lastFit===fit)return;
      lastScale=scale;lastFit=fit;
      pan.classList.toggle('compact',scale<.18);
      const cells=[10,5,4,2,1].find(n=>n*30*scale<110)||1;
      bars.style.width=cells*30*scale+'px';
      bars.textContent=(cells*25)+' км';
      $('map-scale').textContent=Math.round(100*scale/fit)+'%';
      $('map-in').disabled=scale>=maxScale();$('map-out').disabled=scale<=fit;
    }
    function maxScale(){return Math.max(2,fit*6);}
    function resize(){
      if(!modal.open)return;
      width=pan.clientWidth;height=pan.clientHeight;
      if(!width||!height)return;
      for(const mark of points){
        mark.w=mark.b.firstChild.offsetWidth/2;
        mark.h=mark.b.firstChild.offsetHeight/2;
      }
      const zoom=scale/fit;
      fit=Math.max(.04,Math.min((width-20)/1200,(height-28)/2025));
      scale=clamp(zoom*fit,fit,maxScale());layout();
    }
    // Integrate every sample (including a change of direction at the edge).
    // Only the last camera pose in a frame needs a new SVG and label layout.
    function zoom(k,x=0,y=0,dx=0,dy=0){
      const next=clamp(scale*k,fit,maxScale());
      const prevX=cx,prevY=cy,prevScale=scale;
      cx+=(x-dx)/scale-x/next;cy+=(y-dy)/scale-y/next;
      scale=next;bound();
      if(pending||cx===prevX&&cy===prevY&&scale===prevScale)return;
      pending=requestAnimationFrame(()=>{
        pending=0;
        if(modal.open)layout();
      });
    }
    function reset(){cx=600;cy=1012.5;scale=fit;layout();}
    function init(){
      svg.innerHTML=terrain(false);
      bars=el('span','map-ruler');pan.append(bars);
      for(const r of roads){
        const line=svg.querySelector('[data-road="'+r.id+'"]'),hit=svg.querySelector('[data-leg="'+r.id+'"]');
        hit.onpointerenter=()=>line.classList.add('aim');hit.onpointerleave=()=>line.classList.remove('aim');
        hit.onfocus=()=>line.classList.add('aim');hit.onblur=()=>line.classList.remove('aim');
        hit.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(r,true);}};
        lines.push({r,line,hit});
      }
      for(const p of sites){
        const b=action('chart-site'+(main(p)?' station':''),'',()=>select(p));
        b.dataset.site=p.id;b.setAttribute('aria-label',p.name);b.append(el('span','',p.name));pan.append(b);points.push({p,b});
      }
      $('map-close').onclick=()=>modal.close();
      $('map-scale').onclick=reset;
      $('map-in').onclick=()=>zoom(1.42);$('map-out').onclick=()=>zoom(1/1.42);
      modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
      pan.addEventListener('focusin',e=>{
        if(!e.target.matches(':focus-visible'))return;
        const index=e.target.dataset.site,leg=e.target.dataset.leg;
        if(!index&&!leg)return;
        const ends=index?[site(index)]:leg.split('-').map(site);
        const first=ends[0],last=ends.at(-1),x=(first.x+last.x)/2,y=(first.y+last.y)/2;
        if(Math.abs(x-cx)*scale>width*.45||Math.abs(y-cy)*scale>height*.45){
          cx=x;cy=y;layout();
        }
      });
      pan.addEventListener('wheel',e=>{
        e.preventDefault();const rect=pan.getBoundingClientRect();
        zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?20:1),-400,400)*.002),e.clientX-rect.left-width/2,e.clientY-rect.top-height/2);
      },{passive:false});
      pan.onkeydown=e=>{
        const moves={ArrowUp:[0,54],ArrowDown:[0,-54],ArrowLeft:[54,0],ArrowRight:[-54,0]};
        if(moves[e.key])zoom(1,0,0,...moves[e.key]);
        else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?1/1.42:1.42);
        else if(e.key==='0')reset();else return;
        e.preventDefault();
      };
      // Capture only after a real drag, preserving native keyboard/click events.
      let dragged=false;
      const point=e=>({x:e.clientX,y:e.clientY});
      function gesture(){
        const [a,b=a]=hands.values();
        return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.hypot(a.x-b.x,a.y-b.y)};
      }
      pan.onpointerdown=e=>{
        if(e.button!==0)return;
        dragged=hands.size>0;
        hands.set(e.pointerId,point(e));
      };
      pan.onpointermove=e=>{
        if(!hands.has(e.pointerId))return;
        const old=gesture(),a=hands.get(e.pointerId);
        if(!dragged&&Math.hypot(a.x-e.clientX,a.y-e.clientY)<4)return;
        if(!pan.hasPointerCapture(e.pointerId))pan.setPointerCapture(e.pointerId);
        dragged=true;
        hands.set(e.pointerId,point(e));
        const now=gesture(),dx=now.x-old.x,dy=now.y-old.y;
        if(!old.gap||old.gap===now.gap)return zoom(1,0,0,dx,dy);
        const rect=pan.getBoundingClientRect();
        zoom(now.gap/old.gap,now.x-rect.left-width/2,now.y-rect.top-height/2,dx,dy);
      };
      pan.onpointerup=pan.onpointercancel=e=>hands.delete(e.pointerId);
      pan.onlostpointercapture=e=>{if(e.target===pan)hands.delete(e.pointerId);};
      pan.onpointerleave=e=>{if(!pan.hasPointerCapture(e.pointerId))hands.delete(e.pointerId);};
      pan.addEventListener('click',e=>{
        if(dragged&&e.detail){e.preventDefault();e.stopPropagation();return;}
        const leg=e.target.dataset.leg;
        if(leg)select(roads.find(r=>r.id===leg));
        else if(e.target===svg)select(null);
      },true);
      modal.addEventListener('close',()=>{
        hands.clear();
        if(pending){cancelAnimationFrame(pending);pending=0;}
      });
      new ResizeObserver(resize).observe(pan);
    }
    function open(){
      if(!points.length)init();
      modal.showModal();resize();drawSelection();describe();pan.focus({preventScroll:true});confirm();
    }
    return {open,preview,refresh(){if(modal.open)describe();}};
  };
})();
