(() => {
  'use strict';
  // Vehicle coordinates in metres (X across, -Y forward, Z up).
  // Aim points are on the body skin, never on a camera-facing overlay.
  const strike={
    crane:[1.46,-3.681,2.025,.498,.215,.19],
    mt07:[1.994,-3.634,2.614,.473,.284,-.24],
    rally:[.9,-.134,.838,.403,.186,.28],
    scout:[1.51,-.238,1.943,.383,.166,-.18],
    apc:[1.59,.036,1.877,.436,.154,.21]
  };
  const beam={
    crane:[1.13,-5.032,1.362],mt07:[1.22,-5.498,2.56],rally:[.671,-1.996,.97],
    scout:[.928,-4.177,1.606],apc:[.928,-4.177,1.606]
  };
  // Outer pivot, pivot height, blade reach and inverse cosine of glass rake.
  const wipers={crane:[1.109,2.303,.987,1.235],mt07:[1.39,3.036,1.167,1.046],
    rally:[.519,1.359,.517,1.224]};
  const axle={
    crane:[1.428,-2.85,.677],mt07:[1.691,-4.716,.867],rally:[1.045,-1.235,.393],
    scout:[1.473,-2.322,.654],apc:[1.473,-2.322,.654]
  };
  function aim(id,key){
    const s=key.endsWith('L')?1:-1,mt=id==='mt07',mini=id==='rally';
    const lamp=key.startsWith('lamp'),wheel=key.startsWith('flat');
    const [x,y,z]=(lamp?beam:wheel?axle:strike)[id];
    const factor=lamp?(mini?4.25:6.16):wheel?(mt?2.45:mini?2.91:3.13):mini?2.85:4.27;
    return [s*(lamp?.293:wheel?1.121:1.225),lamp?.112:wheel?.17:.139,s*x,z,-y,factor];
  }
  // Draw a fractured parabolic reflector once. Each lens has independent
  // local UVs so the fracture stays on the glass even while orbiting.
  function brokenGlass(T){
    const canvas=document.createElement('canvas'),n=384;
    canvas.width=canvas.height=n;
    const c=canvas.getContext('2d');
    let seed=2175;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const bg=c.createRadialGradient(195,184,8,192,192,238);
    ['#05090c','#27363b','#14242b','#4a6066','#0c1519','#080b11'].forEach((col,i)=>bg.addColorStop(i/5,col));
    c.fillStyle=bg;c.fillRect(0,0,n,n);
    for(let i=0;i<42;i++){
      c.fillStyle=i%3?'#1e2c3280':'#bcdde34c';
      c.fillRect(i*9.44,0,2.5,n);
    }
    function path(nodes,fill,line,width){
      c.beginPath();for(const [x,y] of nodes)c.lineTo(x,y);
      if(fill){c.closePath();c.fillStyle=fill;c.fill();}
      if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke();}
    }
    const hit=[152,204],rays=16,spokes=[];
    for(let j=0;j<rays;j++){
      const a=(j+random()*.66)*Math.PI*2/rays;
      spokes.push([19,43,86,149,392].map(r=>{
        const angle=a+.157*(random()-.5),d=r*(.81+random()*.34);
        return [hit[0]+Math.cos(angle)*d,hit[1]+Math.sin(angle)*d];
      }));
    }
    for(let i=0;i<rays;i++){
      const p=spokes[i],q=spokes[(i+1)%rays];
      for(let j=0;j<4;j++){
        const color=j===0||j===1&&random()<.33?'#06080b':random()<.47?'#c1dfeb3b':'#08131933';
        path([p[j],q[j],q[j+1],p[j+1]],color,null,0);
        if(random()>.42)path([p[j],q[j]],null,'#ccd8dfab',1.25+random());
      }
      path(p,null,'#090e11',6);
      path(p.map(([x,y])=>[x+1.6,y-2]),null,'#c7e4ea',1.4+random()*2);
      if(i%2)path([p[2],[(p[3][0]+q[3][0])/2,(p[3][1]+q[3][1])/2],q[4]],null,'#cfedf8',1.2);
    }
    path(spokes.map(p=>p[1]),'#040608','#474e52',2);
    for(let j=0;j<70;j++){
      const a=random()*6.283,r=27+random()*67,x=hit[0]+r*Math.cos(a),y=hit[1]+r*Math.sin(a);
      path([[x,y],[x+random()*8,y+random()*13],[x+random()*11,y-4]],random()>.5?'#070a0f':'#a0b7bc');
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  function lampUV(geo,id,cut,T){
    const pos=geo.attributes.position,data=new Float32Array(pos.count*2);
    for(let j=0;j<pos.count;j++){
      const x=Math.abs(pos.getX(j)),z=pos.getZ(j);
      let [cx,,cz]=beam[id],w=.174,h=.088;
      if(id==='mt07'){
        cx=cut?(pos.getX(j)>0?1.613:1.341):x<1.217?1.069:1.364;
        cz=cut?2.597:cz;h=w=cut?.204:x<1.217?.18:.201;
      }else if(id==='crane'){
        cx=x<1.13?1.05:1.21;w=h=.138;
      }else if(id==='rally'){
        const lower=z<.816;
        if(lower){cx=.794;cz=.633;}
        w=lower?.178:.204;h=lower?.089:.204;
      }
      // Flip or rotate the pattern between neighbouring sealed beams.
      const u=(x-cx)/w,v=(z-cz)/h;
      const flip=pos.getX(j)>0?1:-1;
      if(w===h&&cx>beam[id][0]){
        data[2*j]=.5+v*flip;data[2*j+1]=.5-u;
      }else{
        data[2*j]=.5+u*flip;data[2*j+1]=.5+v;
      }
    }
    geo.setAttribute('uv',new T.BufferAttribute(data,2));
  }
  function brokenLamps(T,root,id,cut,mats,mask){
    if(root.userData.lens===mask)return;
    root.userData.lens=mask;
    for(const obj of root.children){
      if(obj.material!==mats.lamp&&!obj.userData.lenses)continue;
      const geo=obj.geometry;
      geo.clearGroups();obj.material=mats.lamp;
      if(!mask)continue;
      if(!geo.attributes.uv)lampUV(geo,id,cut,T);
      if(!mats.shards.map){mats.shards.map=brokenGlass(T);mats.shards.needsUpdate=true;}
      const p=geo.attributes.position,i=geo.index.array;
      let start=0,last=-1,found=false;
      for(let a=0;a<i.length;a+=3){
        const j=i[a],side=p.getX(j)>0?1:2;
        // The small roof spotlights, tail lights and fitted auxiliaries have
        // their own housings. Only the matching factory front cluster fails.
        const m=(mask&side)&&p.getY(j)<-1.6&&p.getZ(j)<2.89?1:0;
        if(m!==last){
          if(last!==-1)geo.addGroup(start,a-start,last);
          start=a;last=m;
        }
        if(m)found=true;
      }
      if(!found){geo.clearGroups();continue;}
      geo.addGroup(start,i.length-start,last);
      obj.userData.lenses=true;obj.material=[mats.lamp,mats.shards];
    }
  }

  // Localise the gouge in metres. Only the exposed ridges catch bare metal
  // highlights. Surface deposits use the same noise field as the base paint.
  const coating=`
    float deposit=0.,rime=0.,metalCut=0.;
    if(impact.x+impact.y>0. && abs(vMetal.x)>impact.z && wear>.18){
      vec2 scar=(vMetal.yz-buckle.xy)/buckle.zw;
      float swing=scar.y-scar.x*impact.w*1.59;
      float cutOff=1.-smoothstep(.59,1.17,length(vec2(scar.x,scar.y*.84)));
      float wall=vMetal.x>0.?impact.x:impact.y;
      float side=cutOff*wall*abs(vPanel.x);
      float flake=smoothstep(.35,.71,.3*dust.x+.36*speck.b+speck.r*.48);
      float nick=smoothstep(.03,.07,abs(swing+.019+speck.r*.1));
      float slash=1.-smoothstep(.016,.052,abs(swing+.047*speck.y));
      float streak=1.-smoothstep(.007,.031,abs(swing-.161+.061*dust.b));
      float seam=1.-smoothstep(.011,.042,abs(swing+.235-speck.r*.058));
      float fine=(slash+streak+seam)*smoothstep(.22,.62,dust.g+speck.b*.32);
      float scuff=side*clamp(fine*.8+(1.-smoothstep(.08,.51,abs(swing)))*flake,0.,1.);
      metalCut=clamp(side*fine*.97+scuff*(1.-nick),0.,1.);
      diffuseColor.rgb*=1.-side*(.14+flake*.29);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.069,.034,.016),scuff*.87);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.339,.323,.278),metalCut*(.54+speck.b*.42));
    }
    if(climate.x+climate.y>0. && wear>.01){
      float z=vMetal.z*climate.z;
      float crust=clamp(.24*dust.x+.31*speck.b+.45*speck.r,0.,1.);
      float exposed=climate.w<0.?1.:max(smoothstep(climate.w-.26,climate.w,abs(vMetal.x)),1.-smoothstep(.83,1.19,z));
      float sill=min(min(shelter.x-abs(vMetal.x),shelter.w-vMetal.z),
                     min(vMetal.y-shelter.y,shelter.z-vMetal.y));
      float cabin=smoothstep(.012,.115,sill)*smoothstep(.96,1.223,z);
      exposed*=1.-cabin*(1.-glazing);
      float upper=smoothstep(.26,.967,vPanel.z);
      float wall=1.-smoothstep(.17,.95,abs(vPanel.z));
      if(climate.x>0.){
        float splash=clamp(.97-z*.488+(dust.r-.5)*1.59+(speck.r-.5)*1.17,0.,1.);
        float bed=(1.-smoothstep(.11,1.46,z))*.58;
        float spat=smoothstep(.53,.73,crust+bed*.57);
        float under=smoothstep(.68,.87,dust.g)*(1.-smoothstep(.5,2.98,z));
        deposit=climate.x*exposed*clamp(bed*.83+splash*spat*1.67+under*.61,0.,1.)*(1.-.7*glazing);
        vec3 clay=mix(vec3(.042,.023,.011),vec3(.25,.155,.066),smoothstep(.22,.85,dust.r*.43+speck.b*.57));
        diffuseColor.rgb=mix(diffuseColor.rgb,clay,deposit*.96);
      }
      if(climate.y>0.){
        float runoff=smoothstep(.55,.84,dust.g+.24*(speck.g-.5));
        float spill=wall*(.06+smoothstep(.51,.69,crust)*.65+runoff*.57);
        float air=smoothstep(.04,.835,z);
        float band=smoothstep(.37,.65,speck.r*.33+dust.r*.45+speck.b*.22);
        float frost=upper*(.59+.47*band)+spill*(.31+.8*band)+glazing*(.14+.52*band);
        rime=climate.y*exposed*clamp(frost*(.52+.48*air),0.,1.);
        if(glazing>.5 && sweep.z>0. && abs(vPanel.y)>.63 && vMetal.y<0. && vMetal.z>sweep.y){
          float dx=sweep.x-abs(vMetal.x);
          if(sweep.x<.6)dx=(vMetal.x>0.?sweep.x:-.201)-vMetal.x;
          vec2 pos=vec2(dx,(vMetal.z-sweep.y)*sweep.w)/sweep.z;
          float d=length(pos);
          float feather=.035*speck.b+.017*dust.g;
          float arc=(1.-smoothstep(.95,1.04,d+feather))*smoothstep(.21,.32,d+feather);
          arc*=smoothstep(.094,.159,pos.y+feather)*smoothstep(-.23,-.075,pos.x);
          float trace=pow(.5+.5*cos(d*119.+dust.b*2.),5.)*.17;
          rime*=1.-arc*(.854-trace);
        }
        vec3 ice=mix(vec3(.25,.377,.46),vec3(.898,.954,1.),clamp(crust+.25*upper,0.,1.));
        diffuseColor.rgb=mix(diffuseColor.rgb,ice,rime*.975);
      }
    }
  `;
  window.PPKWear=function(T){
    const shards=new T.MeshStandardMaterial({name:'shards',color:0xe9f3f6,roughness:.287,metalness:.27,side:T.DoubleSide});
    const climate={value:new T.Vector4()},buckle={value:new T.Vector4()},impact={value:new T.Vector4()};
    // Cabin limits in closed-body coordinates. Trim inside an open door
    // stays dry while ice and mud on its exterior travel with the panel.
    const cabins={
      rally:[.86,-.762,1.682,1.917],crane:[1.398,-4.505,-2.613,3.257],
      scout:[1.308,-3.04,1.70,2.184],apc:[1.33,-3.04,1.70,2.59],
      mt07:[1.95,-5.147,5.13,4.228]
    };
    const shelter={value:new T.Vector4()},sweep={value:new T.Vector4()};
    function extend(shader){
      Object.assign(shader.uniforms,{climate,buckle,impact,sweep,shelter});
      shader.vertexShader='varying vec3 vPanel;\n'+shader.vertexShader.replace('vMetal=position;','vMetal=position; vPanel=normal;');
      shader.fragmentShader='varying vec3 vPanel; uniform vec4 climate,buckle,impact,sweep,shelter;\n'+shader.fragmentShader
        .replace('#include <alphamap_fragment>',coating+'\n#include <alphamap_fragment>')
        .replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          metalnessFactor=mix(metalnessFactor,.73,metalCut)*(1.-max(deposit,rime)*.95);
          roughnessFactor=mix(roughnessFactor,.868,deposit);
          roughnessFactor=mix(roughnessFactor,.398,rime);
        `)
        .replace('#include <opaque_fragment>',`
          if(glazing>.5){
            outgoingLight=mix(outgoingLight,vec3(.104,.066,.028),deposit);
            outgoingLight=mix(outgoingLight,mix(vec3(.18,.31,.38),vec3(.75,.872,.951),speck.b),rime*.9);
          }
          #include <opaque_fragment>
        `);
    }
    function apply(id,marks,cut,mats,slots,beams){
      const on=k=>Number(marks.includes(k)),[x,y,z,ry,rz,rake]=strike[id];
      shelter.value.set(...cabins[id]);
      sweep.value.set(...(wipers[id]||[0,0,0,0]));
      const show=!cut||id==='rally';
      impact.value.set(show?on('dentL'):0,show?on('dentR'):0,x-.2,rake);
      buckle.value.set(y,z,ry,rz);
      climate.value.set(on('dirt'),on('ice'),id==='rally'?1.69:id==='mt07'?.7:1,cut?x-.11:-1);
      const left=on('lampL'),right=on('lampR');
      const aux=slots.has('lamps')?.31:0;
      beams.value.set(left?aux:1,right?aux:1);
      brokenLamps(T,slots.get(''),id,cut,mats,left+2*right);
    }
    return {apply,extend,shards,aim,dispose(){shards.map?.dispose();}};
  };
})();
