// Cargo is drawn in the hold's Z-up coordinates. All fittings, fasteners
// and handles fit within the footprint and height reserved by the packer.
(() => {
  'use strict';
  const signs=[-1,1],tau=2*Math.PI;
  // Join two rings with a smooth perimeter while keeping sharp creases
  // between strips. This also avoids hidden end caps inside a rolled seam.
  function strip(g,a,b,material){
    const n=a.length;
    const normals=a.map((p,i)=>{
      const next=a[(i+1)%n],prev=a[(i+n-1)%n];
      const x=next[0]-prev[0],y=next[1]-prev[1],z=next[2]-prev[2];
      const u=b[i][0]-p[0],v=b[i][1]-p[1],w=b[i][2]-p[2];
      const X=y*w-z*v,Y=z*u-x*w,Z=x*v-y*u,k=1/Math.hypot(X,Y,Z);
      return [X*k,Y*k,Z*k];
    });
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      g.quad(material,[a[i],a[j],b[j],b[i]],[normals[i],normals[j],normals[j],normals[i]]);
    }
  }
  function build(g,box){
    const {x,y,z,w,d,h,kind,turn,seed}=box;
    // The local X axis follows the long edge of a parcel. The packer
    // has already exchanged w and d if it turned the item.
    const across=w<d||(w===d&&turn);
    const W=(across?d:w)*.999,D=(across?w:d)*.999,H=h*.999,S=Math.min(D,H);
    const P=(u,v,t)=>across?[x-v*D,y+u*W,z+.000002+t*H]:[x+u*W,y+v*D,z+.000002+t*H];
    const V=(u,v,t)=>across?[-v*D,u*W,t*H]:[u*W,v*D,t*H];
    const B=(m,u,v,t,a,b,c,r=0)=>g.box(m,P(u,v,t),across?[b*D,a*W,c*H]:[a*W,b*D,c*H],r*S);
    const C=(m,u,v,t,r,len,n=12,top=r)=>g.cyl(m,P(u,v,t),r*D,len*H,'z',n,top*D);
    const Y=(m,loop,v0,v1)=>g.plate(m,loop.map(([u,t])=>P(u,v0,t)),V(0,v1-v0,0));
    let state=Math.imul(seed|0,0x9e3779b1);
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);

    // Flat steel band with a folded clip. Side strips are separate pieces
    // so the straps can wrap a raised lid without passing through its lip.
    function band(u,width,v,t,material='ink'){
      B(material,u,0,t+.008,width,2*v+.032,.016);
      for(const s of signs){
        B(material,u,s*(v+.008),(t+.041)/2,width,.016,t-.041);
        B('alloy',u,s*(v+.02),t*.71,width*1.29,.013,.124);
        B(material,u,s*(v+.03),t*.71,width*.73,.009,.057);
      }
    }
    function crate(){
      // Recessed planks sit between the end rails and rest on two runners.
      B('ink',0,0,.487,.867,.839,.768);
      for(const s of signs){
        B('timber',s*.327,0,.052,.121,.933,.104);
        B('timber',s*.453,0,.531,.079,.931,.854,.007);
        for(const q of signs)B('birch',s*.451,q*.466,.532,.087,.052,.852,.006);
        for(let i=0;i<4;i++){
          const t=.2025+i*.195;
          B(random()<.66?'timber':'birch',0,s*.439,t,.826,.05,.187);
        }
      }
      for(let j=0;j<5;j++){
        B(random()<.68?'birch':'timber',0,(j-2)*.185,.906,.826,.178,.111);
      }
      for(const s of signs){
        B('birch',s*.452,0,.97,.084,.978,.045);
        for(const q of signs){
          C('steel',s*.452,q*.369,.995,.012,.008,6);
          B('steel',s*.475,q*.487,.827,.045,.02,.133);
          B('steel',s*.496,q*.44,.827,.006,.088,.133);
        }
        B('ink',s*.494,0,.689,.008,.328,.119);
        B('alloy',s*.497,0,.735,.005,.242,.043);
        band(s*.286,.031,.464,.962,'steel');
      }
    }
    function ration(){
      // Waxed carton with overlapping flaps, gummed seam and paper seals.
      B('parcel',0,0,.48,.974,.914,.96,.033);
      for(const s of signs){
        B(s<0?'parcel':'birch',0,s*.232,.968,.973,.455,.027,.006);
        B('timber',s*.492,0,.479,.009,.126,.952);
        band(s*.325,.028,.461,.982,'mark');
      }
      B('timber',0,0,.989,.974,.118,.012);
      B('mark',-.064,-.238,.986,.335,.207,.008);
      B('olive',-.189,-.238,.993,.054,.204,.006);
      B('rust',.036,-.289,.993,.042,.034,.006);
      for(const s of signs)B('mark',0,s*.464,.534,.28,.009,.164);
    }
    function hardcase(med,tool){
      const body=med?'mark':tool?'danger':random()>.5?'olive':'steel';
      const edge=med?'olive':tool?'ink':'trim';
      const height=tool?.805:.931;
      B('gasket',0,0,.05,.898,.813,.1,.036);
      B(body,0,0,.371,.914,.849,.643,.057);
      B(edge,0,0,.651,.95,.878,.064,.023);
      B(body,0,0,(height+.67)/2,.949,.876,height-.67,.033);
      for(const s of signs){
        // Corner protectors and recessed side grips.
        for(const q of signs){
          B(edge,s*.421,q*.431,.347,.07,.048,.566);
          B('ink',s*.303,q*.455,.643,.104,.04,.268);
          B('alloy',s*.303,q*.482,.652,.074,.021,.156);
          B('trim',s*.303,q*.496,.688,.046,.006,.039);
        }
        B('ink',s*.478,0,.412,.042,.362,.242);
        B('steel',s*.494,0,.469,.011,.247,.067);
        B(edge,s*.399,0,(height+.991)/2,.057,.816,1.005-height,.012);
      }
      if(med){
        // Enamel identification patch on the lid, with a white aid symbol.
        const k=D/W;
        B('olive',0,0,.951,.535*k,.535,.049,.021);
        B('light',0,0,.985,.126*k,.404,.024);
        for(const s of signs)B('light',s*.131*k,0,.985,.136*k,.126,.024);
        for(const s of signs)B('olive',0,s*.435,.377,.238,.024,.314);
      }else if(tool){
        B('steel',0,0,.811,.642,.219,.035,.012);
        for(const s of signs){
          B(body,0,s*.269,.893,.718,.301,.199,.021);
          B('alloy',s*.213,0,.897,.039,.096,.152);
        }
        B('rubber',0,0,.947,.469,.119,.092,.025);
      }else{
        for(let i=-2;i<=2;i++)B(body,i*.129,0,.963,.058,.786,.068,.011);
        for(const s of signs){
          B('ink',0,s*.45,.424,.285,.065,.192);
          B('alloy',0,s*.483,.477,.22,.022,.038);
        }
        B('mark',.193,-.171,.936,.063,.193,.014);
      }
    }

    // True circular barrel, rolled seams, raised hoops and two different
    // bungs. Keep all circular parts concentric even on a rectangular pallet.
    function drum(){
      const body=random()>.48?'rust':'steel';
      const profile=[
        [.47,0],[.487,.012,'steel'],[.487,.042,'alloy'],[.455,.055,'ink'],
        [.455,.286,body],[.48,.3,body],[.48,.323,'alloy'],[.455,.337,'steel'],
        [.455,.439,body],[.455,.603,'mark'],[.455,.692,body],
        [.48,.706,body],[.48,.729,'alloy'],[.455,.743,'steel'],
        [.455,.928,body],[.484,.939,'steel'],[.484,.985,'alloy'],[.436,.985,'steel'],[.423,.97,'ink']
      ];
      const rim=Array.from({length:20},(_,i)=>[Math.cos(tau*i/20)*D/W,Math.sin(tau*i/20)]);
      const indices=rim.map((_,i)=>i);
      let prev;
      for(const [r,t,material] of profile){
        const row=rim.map(([u,v])=>P(r*u,r*v,t));
        if(prev)strip(g,prev,row,material);
        else g.poly('steel',row,[indices.slice().reverse()]);
        prev=row;
      }
      g.poly(body,prev,[indices]);
      for(const s of signs){
        const u=s*.292*D/W,r=s>0?.079:.046;
        C('gasket',u,0,.978,r,.02,10);
        C('bright',u,0,.993,r*.75,.012,8);
      }
    }
    function water(){
      const color=random()>.51?'steel':'olive';
      C('gasket',0,0,.046,.436,.092,18);
      C(color,0,0,.408,.442,.67,20);
      C('alloy',0,0,.114,.458,.053,20);
      C('trim',0,0,.593,.466,.158,20);
      C(color,0,0,.784,.442,.092,20,.279);
      C('alloy',0,0,.843,.281,.026,16);
      C('ink',0,0,.919,.321,.131,18);
      C('bright',0,0,.867,.33,.021,18);
      C('trim',0,0,.99,.269,.019,18);
      for(let j=0;j<12;j++){
        const a=tau*j/12;
        C('steel',.321*Math.cos(a)*D/W,.321*Math.sin(a),.927,.016,.099,5);
      }
    }
    function fuel(){
      const body=random()>.56?'olive':'danger';
      Y(body,[[-.446,0],[.446,0],[.478,.041],[.478,.754],[.408,.819],[-.317,.819],[-.478,.682],[-.478,.05]],-.424,.424);
      B('ink',0,0,.045,.967,.877,.052,.018);
      for(const s of signs){
        // Pressing crosses on each face, relieved around the centre panel.
        const a=s*.424,b=s*.447;
        for(const i of signs)for(const j of signs){
          Y(body,[[.399*i,.426+j*.267],[.328*i,.426+j*.294],[.084*i,.426+j*.096],[.097*i,.426+j*.04]],a,b);
          Y('trim',[[.399*i,.426+j*.267],[.37*i,.426+j*.278],[.092*i,.426+j*.062],[.097*i,.426+j*.04]],b,s*.45);
        }
        B(body,0,s*.438,.426,.22,.04,.2,.018);
      }
      // Three forged grips with true open space underneath.
      for(const v of [-.266,0,.266]){
        Y(body,[[-.181,.816],[-.106,.816],[-.056,.94],[-.123,.973]],v-.052,v+.052);
        Y(body,[[.342,.816],[.424,.816],[.36,.975],[.291,.94]],v-.052,v+.052);
        B(body,.1185,v,.963,.484,.107,.068,.018);
      }
      const k=Math.min(D/W,.773);
      C('steel',-.306,0,.81,.119,.083,12);
      C('ink',-.306,0,.862,.127,.056,14);
      C('alloy',-.306,0,.896,.113,.018,12);
      B('steel',-.306,0,.918,.282*k,.056,.037,.006);
      B('steel',-.306-.12*k,0,.861,.069*k,.107,.116);
      B('rust',-.306-.12*k,0,.914,.074*k,.106,.019);
      for(const s of signs)B('ink',s*.477,0,.398,.018,.046,.68);
    }

    // A soft-sided load follows a rounded, pinched profile, rather than a
    // rigid box with straps floating above its shoulders.
    function soft(roll){
      const m=roll?(random()>.5?'seat':'olive'):(random()>.5?'olive':'trim');
      const n=roll?16:12;
      const curve=v=>roll?v:Math.sign(v)*Math.pow(Math.abs(v),.576);
      const origin=.417*1.02*curve(Math.cos(Math.PI/n));
      function ring(u,f){
        const path=[];
        for(let j=0;j<n;j++){
          const a=tau*(j+.5)/n;
          const v=.457*f*curve(Math.cos(a)),t=.417*f*curve(Math.sin(a));
          path.push(P(u,v,origin+t));
        }
        return path;
      }
      const wrap=(a,b,mat)=>strip(g,a,b,mat);
      const stations=[[-.476,.836],[-.421,1],[-.296,1],[-.256,.952],[-.213,1],[0,1.02],[.213,1],[.256,.952],[.296,1],[.421,1],[.476,.836]];
      const rows=stations.map(([u,f])=>ring(u,f));
      for(let j=1;j<rows.length;j++)wrap(rows[j-1],rows[j],m);
      for(const s of signs){
        const end=s<0?rows[0]:rows[rows.length-1];
        const indices=end.map((p,i)=>i);
        if(s<0)indices.reverse();
        if(!roll)g.poly(m,end,[indices]);
        const l=s*.256-.039,r=s*.256+.039;
        wrap(ring(l,1.008),ring((l+r)/2,.976),'gasket');
        wrap(ring((l+r)/2,.976),ring(r,1.008),'gasket');
        B('alloy',s*.256,0,.829,.104,.156,.036,.009);
        B('ink',s*.256,0,.85,.057,.086,.013);
        if(roll){
          const first=ring(s*.48,.724),second=ring(s*.486,.49),third=ring(s*.492,.257);
          if(s<0){wrap(first,end,m);wrap(second,first,'trim');wrap(third,second,m);}
          else{wrap(end,first,m);wrap(first,second,'trim');wrap(second,third,m);}
          g.poly('gasket',third,[indices]);
        }else{
          B('trim',s*.216,0,.87,.046,.113,.116);
          B(m,s*.486,0,.408,.022,.452,.371,.018);
          B('ink',s*.491,0,.528,.014,.453,.056);
          B(m,0,s*.454,.411,.394,.076,.387,.025);
          B('gasket',0,s*.492,.558,.362,.011,.036);
          B('alloy',s*.123,s*.496,.516,.029,.006,.071);
        }
      }
      if(roll){
        B('ink',0,0,.874,.307,.083,.106,.014);
        for(const s of signs)B('gasket',s*.156,0,.902,.039,.074,.177);
        B('rubber',0,0,.967,.344,.104,.065,.022);
      }else{
        B('gasket',0,0,.952,.449,.102,.091,.024);
        B('ink',0,.104,.836,.411,.037,.036);
        B('alloy',.117,.106,.867,.053,.036,.032);
      }
    }
    function parts(){
      // Open tray with two machined hubs, retaining rings and a pin block.
      B('trim',0,0,.181,.944,.929,.293,.038);
      B('gasket',0,0,.339,.902,.883,.028);
      for(const s of signs){
        B('steel',s*.454,0,.477,.063,.95,.954,.029);
        B('steel',0,s*.446,.405,.855,.057,.81,.021);
        const u=s*.209,r=Math.min(.325,.194*W/D);
        C('ink',u,0,.48,r,.248,12);
        C('alloy',u,0,.648,r,.093,12);
        C('steel',u,0,.776,r*.739,.172,12);
        C('gasket',u,0,.869,r*.509,.023,12);
        C('bright',u,0,.883,r*.327,.016,10);
        C('ink',u,0,.895,r*.264,.011,10);
        for(const q of signs){
          B('stripe',s*.461,q*.298,.947,.059,.127,.057);
          B('trim',s*.298,q*.472,.379,.052,.044,.688);
        }
        B('alloy',0,s*.476,.621,.296,.02,.081);
      }
      for(const v of [-.298,0,.298])B('alloy',0,v,.971,.927,.083,.054);
    }
    switch(kind){
      case 'case':hardcase(false,false);break;
      case 'med':hardcase(true,false);break;
      case 'tool':hardcase(false,true);break;
      case 'ration':ration();break;
      case 'barrel':drum();break;
      case 'water':water();break;
      case 'fuel':fuel();break;
      case 'bag':soft(false);break;
      case 'roll':soft(true);break;
      case 'parts':parts();break;
      default:crate();
    }
  }
  globalThis.PPKParcels=Object.freeze({build});
})();
