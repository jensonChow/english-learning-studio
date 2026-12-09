'use strict';
// The willow on the home page. It grows with the days studied: a leaf a day, seven leaves to a
// twig, twigs to a bough, then a trunk and a whole tree of 364 leaves. A day's leaf comes in four
// grades by how much was studied that day. Everything drawn is a function of one number, the days
// as a fraction, so growing a new leaf and replaying the whole growth are the same code.
// It began as a standalone animation study and keeps that study's geometry.
window.willowTree=svg=>{
  const NS='http://www.w3.org/2000/svg', TOTAL=364, PER=7;
  const make=(tag,parent,cls)=>{const n=document.createElementNS(NS,tag);if(cls)n.setAttribute('class',cls);parent.append(n);return n;};
  // A fixed seed, so it is the same tree every time.
  const rand=(()=>{let a=20261206;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();
  const between=(a,b)=>a+(b-a)*rand();
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  const spring=t=>{t=clamp(t);const c=1.6;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
  function cubic(p0,p1,p2,p3){
    const mix=(t,k)=>{const m=1-t;return m*m*m*p0[k]+3*m*m*t*p1[k]+3*m*t*t*p2[k]+t*t*t*p3[k];};
    const slope=(t,k)=>{const m=1-t;return 3*m*m*(p1[k]-p0[k])+6*m*t*(p2[k]-p1[k])+3*t*t*(p3[k]-p2[k]);};
    return {at:t=>[mix(t,0),mix(t,1)],tan:t=>[slope(t,0),slope(t,1)],d:'M'+p0+' C'+p1+' '+p2+' '+p3};
  }
  // A limb is a filled shape that tapers, so it can be drawn for any stretch of its curve.
  function ribbon(curve,from,to,width){
    const left=[],right=[],steps=26;
    for(let k=0;k<=steps;k++){
      const u=lerp(from,to,k/steps),[x,y]=curve.at(u),[tx,ty]=curve.tan(u),len=Math.hypot(tx,ty)||1,w=width(u)/2;
      left.push((x-ty/len*w).toFixed(2)+','+(y+tx/len*w).toFixed(2));
      right.unshift((x+ty/len*w).toFixed(2)+','+(y-tx/len*w).toFixed(2));
    }
    return 'M'+left.join(' L')+' L'+right.join(' L')+'Z';
  }
  // Where the leaves sit along a twig, and on which side of it (the last one ends the twig).
  const NODES=Array.from({length:PER},(_,j)=>({at:.14+.86*j/(PER-1),side:j===PER-1?0:(j%2?1:-1)}));
  // A real willow twig is not one smooth stroke: at each leaf it bends a few degrees away from that
  // leaf, so it zigzags gently down. The bends alternate, so the twig keeps its line.
  function kinked(curve,length){
    const off=u=>{let slope=0,v=0,prev=0;for(const n of NODES){if(n.at>=u)break;v+=slope*(n.at-prev);prev=n.at;slope=-n.side*.025;}return (v+slope*(u-prev))*length;};
    const at=u=>{const [x,y]=curve.at(u),[tx,ty]=curve.tan(u),len=Math.hypot(tx,ty)||1,o=off(u);return [x-ty/len*o,y+tx/len*o];};
    return {at,tan:u=>{const a=at(Math.max(0,u-.002)),b=at(Math.min(1,u+.002));return [b[0]-a[0],b[1]-a[1]];}};
  }
  // A twig is drawn like a limb, from its start to the given point, with a round end where it starts.
  function twigShape(curve,to,width){
    const left=[],right=[],steps=40;let start=0;
    for(let k=0;k<=steps;k++){
      const u=to*k/steps,[x,y]=curve.at(u),[tx,ty]=curve.tan(u),len=Math.hypot(tx,ty)||1,w=width(u)/2;
      if(!k)start=w;
      left.push((x-ty/len*w).toFixed(2)+','+(y+tx/len*w).toFixed(2));
      right.unshift((x+ty/len*w).toFixed(2)+','+(y-tx/len*w).toFixed(2));
    }
    return 'M'+left.join(' L')+' L'+right.join(' L')+' A'+start.toFixed(2)+','+start.toFixed(2)+' 0 0 0 '+left[0]+'Z';
  }

  svg.replaceChildren();
  svg.insertAdjacentHTML('beforeend',
    '<defs><linearGradient id="willow-gold" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" style="stop-color:var(--w-gold-a)"/><stop offset=".5" style="stop-color:var(--w-gold-b)"/><stop offset="1" style="stop-color:var(--w-gold-c)"/></linearGradient>'+
    '<linearGradient id="willow-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--w-gold-hi);stop-opacity:0"/><stop offset=".5" style="stop-color:var(--w-gold-hi);stop-opacity:.75"/><stop offset="1" style="stop-color:var(--w-gold-hi);stop-opacity:0"/>'+
    '<animateTransform attributeName="gradientTransform" type="translate" values="-1 0;1 0;1 0" keyTimes="0;.3;1" dur="6s" repeatCount="indefinite"/></linearGradient>'+
    '<radialGradient id="willow-halo"><stop offset="0" style="stop-color:var(--w-gold-b);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--w-gold-b);stop-opacity:0"/></radialGradient>'+
    '<radialGradient id="willow-today"><stop offset="0" style="stop-color:var(--dusk);stop-opacity:.42"/><stop offset=".55" style="stop-color:var(--dusk);stop-opacity:.16"/><stop offset="1" style="stop-color:var(--dusk);stop-opacity:0"/></radialGradient></defs>');
  // Each tree on a page numbers its own twig gradients, so two trees never share an id.
  const made=window.willowTree.made=(window.willowTree.made||0)+1;
  const defs=svg.querySelector('defs'), world=make('g',svg), ground=make('ellipse',world,'w-ground');
  ground.setAttribute('cx',4);ground.setAttribute('cy',3);ground.setAttribute('ry',6);
  const layers={back:make('g',world,'w-back'),trunk:make('g',world),front:make('g',world)};
  // Today's leaf is lifted out of its twig into a layer above the whole tree, so no other leaf covers
  // it, and a soft dusk light sits behind it. The layer turns with that twig, so the leaf still hangs
  // where it grew. Once the tree is big enough that a leaf is only a few pixels long, a dusk colour
  // alone is lost among the gold leaves, so a thin ring comes in around it as well.
  const raised=make('g',world), glow=make('circle',raised,'w-glow'), ring=make('circle',raised,'w-ring');
  let todayLeaf=null;

  // The grown tree. The ground is y = 0 and the tree rises towards negative y.
  const trunk=cubic([0,0],[-12,-70],[18,-135],[4,-205]);
  const trunkPath=make('path',layers.trunk,'w-bark');
  const boughs=[
    {at:.80,side:1,reach:150,rise:62,droop:22,twigs:7},
    {at:.84,side:-1,reach:140,rise:70,droop:20,twigs:7},
    {at:.93,side:1,reach:122,rise:96,droop:26,twigs:6,back:true},
    {at:.95,side:-1,reach:112,rise:100,droop:24,twigs:6,back:true},
    {at:.70,side:1,reach:178,rise:34,droop:30,twigs:7},
    {at:.72,side:-1,reach:172,rise:36,droop:28,twigs:7},
    {at:1,side:1,reach:72,rise:104,droop:34,twigs:6,back:true},
    {at:1,side:-1,reach:80,rise:98,droop:32,twigs:6,back:true}
  ];
  // Small, plain, large with a midrib, and gold with veins and a moving sheen.
  const GRADES=[null,{size:.72,wide:.088},{size:1,wide:.105},{size:1.2,wide:.122},{size:1.42,wide:.136}];
  function leafOf(parent,grade,base){
    const node=make('g',parent,'w-leaf w-t'+grade), long=base*GRADES[grade].size, wide=1.2+long*GRADES[grade].wide, f=n=>n.toFixed(2);
    // The base narrows to a fine point that starts just inside the twig, so the leaf grows out of it
    // (the join of leaf and twig has to look smooth; the base used to meet the twig as a
    // blunt corner of about 70 degrees). The rest of the outline is the same size as before.
    const p=-.2, span=long-p;
    const outline='M'+f(p)+',0 C'+[p+span*.18,-wide*.6,p+span*.58,-wide*1.85,long,0].map(f).join(' ')+' C'+[p+span*.66,wide*.85,p+span*.22,wide*.3,p,0].map(f).join(' ')+'Z';
    if(grade===4){const halo=make('ellipse',node,'w-halo');halo.setAttribute('cx',f(long*.5));halo.setAttribute('rx',f(long*.9));halo.setAttribute('ry',f(long*.55));}
    make('path',node,'w-body').setAttribute('d',outline);
    if(grade===4)make('path',node,'w-sheen').setAttribute('d',outline);
    if(grade>=3)make('path',node,'w-vein').setAttribute('d','M'+f(long*.05)+',0 Q'+f(long*.5)+','+f(-wide*.3)+' '+f(long*.94)+',0');
    if(grade===4)for(const at of [.26,.44,.62]){
      const rise=1-(at-.26)*1.1;
      make('path',node,'w-vein').setAttribute('d','M'+f(long*at)+','+f(-wide*.2)+' L'+f(long*(at+.13))+','+f(-wide*.86*rise)+' M'+f(long*at)+','+f(-wide*.2)+' L'+f(long*(at+.14))+','+f(wide*.36*rise));
    }
    return {node,long};
  }
  const twigs=[], slots=[];
  let born=0, hover=null;
  boughs.forEach((b,index)=>{
    const [ax,ay]=trunk.at(b.at), s=b.side;
    b.curve=cubic([ax,ay],[ax+s*b.reach*.22,ay-b.rise*.9],[ax+s*b.reach*.72,ay-b.rise*1.1],[ax+s*b.reach,ay-b.rise*.5+b.droop]);
    b.start=born;b.index=index;
    const layer=b.back?layers.back:layers.front;
    b.path=make('path',layer,'w-bark');
    b.where=[];
    for(let k=0;k<b.twigs;k++){
      // The first bough fills from its tip back towards the trunk; the later ones grow outwards from the trunk.
      const slot=index?k:b.twigs-1-k, u=.3+.7*slot/(b.twigs-1), [px,py]=b.curve.at(u);
      b.where.push(u);
      const first=!twigs.length, length=first?112:clamp(between(.42,.72)*(-py-8),50,128), sweep=length*(first?.3:between(.2,.34));
      const [bx,by]=b.curve.tan(u), along=length*.15/(Math.hypot(bx,by)||1);
      const curve=kinked(cubic([px,py],[px+bx*along+sweep*.02,py+Math.max(0,by*along)+length*.2],[px+sweep*.42,py+length*.72],[px+sweep,py+length*.97]),length);
      const group=make('g',layer), stem=make('path',group,'w-twig');
      const twig={birth:born,curve,group,stem,origin:[px,py],phase:between(0,6.28),leaves:[],first};
      // The front twigs shade from bark at the bough to the lighter young wood at the growing tip.
      if(!b.back){
        const shade=make('linearGradient',defs);
        shade.id='willow-twig-'+made+'-'+twigs.length;shade.setAttribute('gradientUnits','userSpaceOnUse');
        shade.setAttribute('x1',px.toFixed(2));shade.setAttribute('y1',py.toFixed(2));
        make('stop',shade).setAttribute('style','stop-color:var(--w-bark)');
        const young=make('stop',shade);young.setAttribute('offset','1');young.setAttribute('style','stop-color:var(--w-young)');
        stem.style.fill='url(#'+shade.id+')';twig.shade=shade;
      }
      for(let j=0;j<PER;j++){
        const {at,side}=NODES[j], [x,y]=curve.at(at), [tx,ty]=curve.tan(at);
        const leaf={index:born+j,group,at,x,y,base:between(15,20),long:18,grade:0,node:null,
          turn:Math.atan2(ty,tx)*180/Math.PI+side*27+between(-7,7),
          // Before the first twig exists its leaves lie loose, a little way from where they will hang.
          loose:[between(-17,17),between(-12,12),between(-55,55)],bob:between(0,6.28)};
        leaf.twig=twig;twig.leaves.push(leaf);slots.push(leaf);
      }
      twigs.push(twig);born+=PER;
    }
  });

  const set=(node,name,value)=>{if(node['_'+name]!==value){node['_'+name]=value;node.setAttribute(name,value);}};
  const show=(node,on)=>{if(node._on!==on){node._on=on;node.style.display=on?'':'none';}};
  let box;
  const reach=(x,y,r=0)=>{box[0]=Math.min(box[0],x-r);box[1]=Math.min(box[1],y-r);box[2]=Math.max(box[2],x+r);box[3]=Math.max(box[3],y+r);};
  const reachCurve=(curve,from,to,r)=>{for(let k=0;k<=6;k++){const [x,y]=curve.at(lerp(from,to,k/6));reach(x,y,r);}};

  let unit=.2, camera=null;
  function render(d,time){
    box=[1e9,1e9,-1e9,-1e9];
    const mature=.45+.55*ease((d-49)/300), joined=ease((d-47)/4);

    const since=d-49;
    if(since>0){
      const low=lerp(.8,0,ease(since/8)), high=lerp(.8,1,ease(since/.5));
      set(trunkPath,'d',ribbon(trunk,low,high,t=>(7+12*Math.pow(1-t,1.5)+12*Math.pow(clamp((.12-t)/.12),2))*mature*(low>.001?ease((t-low)/.1):1)*(.35+.65*ease((high-t)/.08+(high>.999?.6:0)))));
      show(trunkPath,true);reachCurve(trunk,low,high,12*mature);
      if(low<.02)reach(0,6,70*mature);
    }else show(trunkPath,false);
    const settled=ease((d-57)/6);
    show(ground,settled>0);ground.style.opacity=(.11*settled).toFixed(3);
    set(ground,'rx',(70+50*mature).toFixed(1));

    for(const b of boughs){
      const local=d-b.start, n=b.twigs, grown=clamp(local/(PER*n));
      let from=0,to=0,on=false;
      if(!b.index){
        if(d>PER){
          on=true;from=b.where[0];to=1;
          for(let k=1;k<n;k++)from=lerp(from,b.where[k],ease((d-PER*k)/.6));
          from=lerp(from,0,ease((d-47)/2));
        }
      }else if(local>0){
        on=true;
        for(let k=0;k<n;k++)to=lerp(to,b.where[k],ease((local-PER*k-(b.index===1&&!k?.4:0))/.55));
      }
      if(on&&to-from>.004){
        const girth=(b.back?5:7)*(.3+.7*grown)*mature;
        set(b.path,'d',ribbon(b.curve,from,to,u=>.9+girth*Math.pow(1-u,1.15)*(b.index?(to>.999?1:ease((to-u)/.18)):lerp(ease((u-from)/.2),1,joined))));
        show(b.path,true);reachCurve(b.curve,from,to,3);
      }else show(b.path,false);
    }

    // The width the twigs used to have as a plain line: about 1.3 pixels on screen, up to 3 when one twig fills the view.
    const stemWidth=(1.25+2*clamp(1-unit/.5))*unit;
    let lit=false;
    for(const twig of twigs){
      const count=d-twig.birth;
      if(count<=0){show(twig.group,false);continue;}
      show(twig.group,true);
      // The loose leaves of days 1 to 4 join into the first twig as the fifth leaf grows; the other
      // twigs grow leaf by leaf. Before that there is no stem at all, or a stub of it hangs above the
      // loose leaves.
      const gathered=twig.first?ease(d-4):1, lead=Math.min(PER,count+.35), whole=Math.floor(lead);
      const drawn=(lead>=PER?1:lerp(whole?twig.leaves[whole-1].at:0,twig.leaves[whole].at,ease(lead-whole)))*gathered;
      show(twig.stem,drawn>.004);
      // A twig tapers: twice that old line where it hangs from the bough, under half of it at the
      // tip, and a little fuller once its leaves are all out. While it grows, the new end runs to a
      // point. Until the first bough appears, the top of the first twig narrows a little as well, so
      // it does not end in a blunt stub (a bare line looked unfinished).
      const full=lerp(.8,1,ease(count/PER)), hung=twig.first?ease((d-PER)/.6):1, end=drawn>=1?.05:.12;
      const key=drawn.toFixed(4)+' '+stemWidth.toFixed(4)+' '+full.toFixed(3)+' '+hung.toFixed(3);
      if(drawn>.004&&twig.key!==key){
        twig.key=key;
        set(twig.stem,'d',twigShape(twig.curve,drawn,u=>stemWidth*full*(.4+1.6*Math.pow(1-u,1.3))*lerp(.25,1,ease((drawn-u)/end))*lerp(lerp(.45,1,ease(u/.07)),1,hung)));
        if(twig.shade){const [ex,ey]=twig.curve.at(drawn);set(twig.shade,'x2',ex.toFixed(2));set(twig.shade,'y2',ey.toFixed(2));}
      }
      const sway=(Math.sin(time*.9+twig.phase)*1.5+Math.sin(time*.37+twig.phase*1.7)*.8)*ease(count/3)*gathered;
      const turned='rotate('+sway.toFixed(3)+' '+twig.origin[0].toFixed(1)+' '+twig.origin[1].toFixed(1)+')';
      set(twig.group,'transform',turned);
      if(twig===todayLeaf?.twig)set(raised,'transform',turned);
      reach(twig.origin[0],twig.origin[1],2);
      twig.leaves.forEach((leaf,j)=>{
        if(!leaf.node)return;
        const age=count-j;
        if(age<=0){show(leaf.node,false);return;}
        show(leaf.node,true);
        // Today's leaf breathes a little, and so does the light behind it.
        const today=leaf===todayLeaf, beat=Math.sin(time*2.2);
        const free=1-gathered, size=spring(age/.8)*(1+(today?.05*clamp(1-(age-1)/.8)*beat:0));
        const x=leaf.x+(leaf.loose[0]+Math.sin(time*1.1+leaf.bob)*1.4)*free, y=leaf.y+(leaf.loose[1]+Math.cos(time*.8+leaf.bob)*1.1)*free;
        const turn=leaf.turn+leaf.loose[2]*free+(1-clamp(age/.8))*24;
        set(leaf.node,'transform','translate('+x.toFixed(2)+' '+y.toFixed(2)+') rotate('+turn.toFixed(1)+') scale('+size.toFixed(3)+')');
        reach(x,y,leaf.long*.8);
        if(today){
          // The light is at least 13 pixels in radius, so it can still be found once the whole tree is in view.
          const a=turn*Math.PI/180, mid=leaf.long*.5*size, cx=(x+Math.cos(a)*mid).toFixed(2), cy=(y+Math.sin(a)*mid).toFixed(2), grown=clamp(age/.8);
          set(glow,'cx',cx);set(glow,'cy',cy);
          set(glow,'r',Math.max(leaf.long*.66*size,13*unit).toFixed(2));
          glow.style.opacity=(grown*(.8+.2*beat)).toFixed(3);
          // The ring comes in as the leaf shrinks below about 24 pixels on screen and is whole by 14.
          const small=clamp((24-leaf.long*size/unit)/10)*grown;
          show(ring,small>.01);
          if(small>.01){
            set(ring,'cx',cx);set(ring,'cy',cy);
            set(ring,'r',Math.max(leaf.long*.62*size,11*unit).toFixed(2));set(ring,'stroke-width',(1.4*unit).toFixed(3));
            ring.style.opacity=(small*(.75+.25*beat)).toFixed(3);
          }
          lit=true;
        }
      });
    }
    show(raised,lit);
  }
  // The camera frames whatever has grown: one leaf fills the view on the first day, the whole tree at the end.
  function frameCamera(dt){
    if(box[0]>box[2])return;
    const wide=svg.clientWidth||400, high=svg.clientHeight||210, ratio=wide/high;
    const w=box[2]-box[0], h=box[3]-box[1], pad=.085*Math.max(w,h)+6;
    const viewW=Math.max(w+2*pad,(h+2*pad)*ratio,70), viewH=viewW/ratio;
    const aim=[(box[0]+box[2])/2-viewW/2,(box[1]+box[3])/2-viewH/2,viewW,viewH];
    if(!camera)camera=aim;
    else{const k=1-Math.exp(-dt/.3);camera=camera.map((v,i)=>lerp(v,aim[i],k));}
    svg.setAttribute('viewBox',camera.map(v=>v.toFixed(2)).join(' '));
    unit=camera[2]/wide;
  }

  let shown=0, shownTo=0, replaying=false, running=false, last=0;
  function tick(now){
    // Nothing is drawn while the home page is out of sight.
    if(!svg.isConnected||!svg.getClientRects().length||document.hidden){running=false;return;}
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(replaying){
      shown=Math.min(shownTo,shown+(1.6+shown*.09)*dt);
      if(shown>=shownTo)replaying=false;
    }else if(shown!==shownTo){
      shown+=(shownTo-shown)*(1-Math.exp(-dt*2.2));
      if(Math.abs(shownTo-shown)<.003)shown=shownTo;
    }
    render(shown,now/1000);frameCamera(dt);
    requestAnimationFrame(tick);
  }
  const start=()=>{if(!running){running=true;last=performance.now();requestAnimationFrame(tick);}};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)start();});

  return {
    total:TOTAL,
    // grades: one entry (1 to 4) for each day studied, oldest first. from: how many leaves were on
    // the tree when it was last looked at, so the new ones are seen growing. today: whether the
    // last leaf is today's.
    show(grades,{from,today=false,onHover}={}){
      grades=grades.slice(-TOTAL);
      const last=today&&grades.length?grades.length-1:-1;
      slots.forEach((leaf,i)=>{
        const grade=grades[i]||0;
        if(leaf.grade!==grade){
          leaf.node?.remove();leaf.node=null;leaf.grade=grade;
          if(grade){
            const made=leafOf(leaf.group,grade,leaf.base);
            leaf.node=made.node;leaf.long=made.long;
            made.node.onpointerenter=()=>hover?.(i);
            made.node.onpointerleave=()=>hover?.(null);
          }
        }
        leaf.node?.classList.toggle('w-today',i===last);
      });
      // Yesterday's leaf goes back onto its twig; today's is lifted above the tree.
      const was=todayLeaf;
      todayLeaf=last<0?null:slots[last];
      if(was&&was!==todayLeaf&&was.node)was.group.append(was.node);
      if(todayLeaf)raised.append(todayLeaf.node);
      hover=onHover||null;
      const first=!shownTo&&!shown;
      shownTo=grades.length;replaying=false;
      if(Number.isFinite(from)&&from<shownTo)shown=Math.max(0,Math.min(shown||from,from));
      else if(first)shown=shownTo;
      if(first||!camera){render(shown,0);camera=null;frameCamera(1);render(shown,0);}
      start();
    },
    replay(){if(!shownTo)return;shown=.02;replaying=true;start();}
  };
};
