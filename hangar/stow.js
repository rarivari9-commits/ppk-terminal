'use strict';
// Top view uses the real bay and loaded meshes. Pointer coordinates and
// keyboard moves snap to the same decimetre grid the station validates.
window.PPKStow=function({T,scene,canvas,read,save,draw,resize,ready}){
  const F=window.PPKFleet,$=id=>document.getElementById(id);
  const pick=$('parcelPick'),note=$('placeInfo'),main=document.querySelector('main');
  const top=new T.OrthographicCamera(-1,1,1,-1,.1,80);
  top.up.set(0,0,-1);
  const group=new T.Group();scene.add(group);group.visible=false;
  const lines=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({
    color:0xffe6a3,transparent:true,opacity:.46,depthWrite:false}));
  const marker=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({
    transparent:true,opacity:.32,depthWrite:false,depthTest:false}));
  const outline=new T.LineSegments(new T.EdgesGeometry(marker.geometry),new T.LineBasicMaterial({
    transparent:true,depthTest:false,depthWrite:false}));
  marker.renderOrder=12;outline.renderOrder=13;marker.add(outline);group.add(lines,marker);
  let vehicle,stats,identity='',revision,active=false,busy=false,index=-1,drag,trial,origin;
  const box=()=>stats?.boxes.find(o=>o.index===index);
  const info=(message,bad=false)=>{
    note.textContent=message;
    note.classList.toggle('bad',bad);
  };
  function grid(){
    const points=[];
    for(const [x,y,z,r,b] of F.bays[vehicle.model]){
      const h=z+origin+.009;
      for(let i=0;i<=Math.round(10*(r-x));i++)points.push(x+i/10,h,-y,x+i/10,h,-b);
      for(let i=0;i<=Math.round(10*(b-y));i++)points.push(x,h,-y-i/10,r,h,-y-i/10);
    }
    lines.geometry.dispose();
    lines.geometry=new T.BufferGeometry();
    lines.geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  }
  function mark(b,color){
    marker.visible=!!b;
    if(!b)return;
    marker.scale.set(b.w+.005,b.h+.003,b.d+.005);
    marker.position.set(b.x,b.z+origin+b.h/2,-b.y);
    marker.material.color.setHex(color);outline.material.color.setHex(color);
    draw();
  }
  function choose(i){
    index=i;trial=null;pick.value=String(i);
    const b=box();
    mark(b,0xffac29);
    if(b)info(Math.round((b.w+.012)*100)+' × '+Math.round((b.d+.012)*100)+' × '+Math.round((b.h+.004)*100)+' см · '+F.kg(F.lotMass(vehicle.cargo[i])));
  }
  function stop(){
    if(!active)return;
    active=false;identity='';revision=null;index=-1;drag=trial=vehicle=stats=null;
    pick.replaceChildren();note.textContent='';
    main.classList.remove('stowing');
    group.visible=false;$('placeTools').hidden=true;
    resize();draw();
  }
  function sync(){
    const state=read();
    $('arrange').hidden=!state;
    if(!state||active&&identity!==state.id){stop();return;}
    if(!active)return;
    if(revision!==state.revision)drag=trial=null;
    revision=state.revision;vehicle=state.vehicle;stats=state.stats;origin=state.offset;
    const prev=pick.selectedOptions[0]?.dataset.item;
    pick.replaceChildren();
    for(const [i,lot] of vehicle.cargo.entries()){
      const option=new Option((i+1)+'. '+lot.item.name+' × '+lot.item.qty,i);
      option.dataset.item=lot.item.id;
      pick.append(option);
    }
    grid();
    const previous=prev?vehicle.cargo.findIndex(l=>l.item.id===prev):index;
    choose(previous>=0&&previous<vehicle.cargo.length?previous:stats.boxes.at(-1).index);
  }
  function setBusy(flag){
    busy=flag;
    for(const el of [pick,$('spin'),$('repack')])el.disabled=flag;
  }
  $('arrange').onclick=()=>{
    const s=read();
    if(!s||!ready()||busy)return;
    identity=s.id;active=group.visible=true;
    main.classList.add('stowing');$('placeTools').hidden=false;
    sync();resize();canvas.focus({preventScroll:true});draw();
  };
  $('placed').onclick=()=>{stop();$('arrange').focus({preventScroll:true});};
  pick.onchange=()=>{choose(+pick.value);canvas.focus({preventScroll:true});};
  function camera(w,h,upper,lower){
    const areas=F.bays[vehicle.model];
    const x=Math.min(...areas.map(b=>b[0])),r=Math.max(...areas.map(b=>b[3]));
    const y=Math.min(...areas.map(b=>b[1])),d=Math.max(...areas.map(b=>b[4]));
    const scale=Math.max((r-x)/(.87*w),(d-y)/Math.max(80,(lower-upper)*.88));
    top.left=-w*scale/2;top.right=-top.left;top.top=h*scale/2;top.bottom=-top.top;
    top.position.set((x+r)/2,12,-(y+d)/2+(h-lower-upper)*scale/2);
    top.lookAt(top.position.x,0,top.position.z);
    top.updateProjectionMatrix();top.updateMatrixWorld();
    return top;
  }
  function point(e){
    const rect=canvas.getBoundingClientRect();
    const p=new T.Vector3((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height,0).unproject(top);
    return {x:p.x,y:-p.z};
  }
  function aim(bay,x,y,turn){
    if(trial&&trial.bay===bay&&trial.x===x&&trial.y===y&&trial.turn===turn)return;
    const b=box(),swap=b.place.turn!==turn,w=swap?b.d:b.w,d=swap?b.w:b.d;
    const [left,front]=F.bays[vehicle.model][bay];
    const result=F.rearrange(vehicle,index,{bay,x,y,turn});
    trial={bay,x,y,turn,result};
    const ghost=result.box||{...b,w,d,x:left+x*.1+(w+.012)/2,y:front+y*.1+(d+.012)/2};
    mark(ghost,result.error?0xff3527:0x55ffb0);
    info(result.error||(result.box.place.z?'На ящике · ':'На полу · ')+(x*10)+' / '+(y*10)+' см',!!result.error);
  }
  function position(p){
    const b=box(),areas=F.bays[vehicle.model];
    const at=areas.findIndex(([x,y,,r,d])=>p.x>=x&&p.x<=r&&p.y>=y&&p.y<=d);
    const bay=at<0?b.place.bay:at,[x,y]=areas[bay];
    aim(bay,Math.round((p.x-x-(b.w+.012)/2)*10),Math.round((p.y-y-(b.d+.012)/2)*10),b.turn);
  }
  async function commit(reset=false){
    if(!active||busy||!ready()||!reset&&!trial)return;
    const item=box(),a=trial,who=identity;
    const result=reset?F.rearrange(vehicle,null):a.result;
    if(result.error){choose(index);info(result.error,true);return;}
    if(!reset&&['bay','x','y','turn'].every(k=>item.place[k]===a[k])){choose(index);return;}
    setBusy(true);info('Сохраняем…');
    try{
      const data=reset?{action:'repack'}:{action:'position',item:vehicle.cargo[index].item.id,bay:a.bay,x:a.x,y:a.y,turn:a.turn};
      await save(data,result);
      if(active&&identity===who){sync();info(read()?.demo?'Пример · раскладка изменена':'Раскладка сохранена');}
    }catch(error){
      if(active&&identity===who){sync();info(error.message||'Не удалось сохранить.',true);}
    }finally{setBusy(false);draw();}
  }
  function spin(){
    if(!active||busy||!ready())return;
    const p=trial||box().place;
    aim(p.bay,p.x,p.y,!p.turn);commit();
  }
  $('spin').onclick=spin;
  $('repack').onclick=()=>commit(true);
  function down(e){
    if(!active)return false;
    if(!ready()||busy||drag||e.button!==0)return true;
    const p=point(e);
    const b=stats.boxes.filter(o=>Math.abs(p.x-o.x)<=(o.w+.012)/2&&Math.abs(p.y-o.y)<=(o.d+.012)/2)
      .sort((a,b)=>b.z-a.z)[0];
    if(b)choose(b.index);
    drag={id:e.pointerId,x:e.x,y:e.y,dx:b?b.x-p.x:0,dy:b?b.y-p.y:0,empty:!b};
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    return true;
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return active;
    if(drag.empty||Math.hypot(e.x-drag.x,e.y-drag.y)>4){
      const p=point(e);position({x:p.x+drag.dx,y:p.y+drag.dy});
    }
    return true;
  }
  function up(e){
    if(!drag||drag.id!==e.pointerId)return active;
    if(e.type==='pointerup'){move(e);commit();}else choose(index);
    drag=null;return true;
  }
  function key(k){
    if(!active)return false;
    if(k==='Escape'){stop();return true;}
    if(busy||!ready())return false;
    if(k==='Enter'){commit();return true;}
    if(['r','R','к','К'].includes(k)){spin();return true;}
    if(!k.startsWith('Arrow'))return false;
    const p=trial||box().place;
    aim(p.bay,p.x+Number(k==='ArrowRight')-Number(k==='ArrowLeft'),
      p.y+Number(k==='ArrowUp')-Number(k==='ArrowDown'),p.turn);
    return true;
  }
  return {sync,active:()=>active,stop,camera,key,down,move,up};
};
