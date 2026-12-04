// Superfícies 3D projetadas em Canvas, com projeção em perspectiva e luz direcional.
function mala3D(canvas, item, {interativo=false}={}) {
  const ctx=canvas.getContext('2d'), base=cores[item.cor] || cores.Preto;
  const state={angulo:-30, aberta:false, cor:base, tamanho:item.tamanho, desenho:item.desenho||0};
  const brilho=(hex,k)=>{
    const n=parseInt(hex.slice(1),16);
    return 'rgb('+[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255, Math.round(v*k+Math.max(0,k-1)*68)))).join(',')+')';
  };
  function contorno(w,h,r,z,x,y) {
    const p=[];
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2, cx=Math.cos(a+Math.PI/4)*(w/2-r)*Math.SQRT2;
      const cy=Math.sin(a+Math.PI/4)*(h/2-r)*Math.SQRT2;
      for(let j=0;j<=5;j++) {
        const t=a+j*Math.PI/10;
        p.push([x+cx+r*Math.cos(t),y+cy+r*Math.sin(t),z]);
      }
    }
    return p;
  }
  function desenhar() {
    const {width,height}=canvas;
    const faces=[];
    function caixa(x,y,z,w,h,d,r,cor,bevel=.022) {
      r=Math.min(r,w/2,h/2);
      const b=Math.min(bevel,r/2,d/3);
      const anel=[[-d/2,b],[-d/2+b,0],[d/2-b,0],[d/2,b]].map(([f,g])=>
        contorno(w-2*g,h-2*g,r-g,z+f,x,y));
      faces.push([anel[0].slice().reverse(),cor],[anel[3],cor]);
      for(let j=0;j<3;j++) for(let i=0;i<24;i++) {
        const next=(i+1)%24;
        faces.push([[anel[j][i],anel[j][next],anel[j+1][next],anel[j+1][i]],cor]);
      }
    }
    const cor=state.cor, dark='#222b34', steel='#98a9b5';
    const ordem=['P','M','G','XG'].indexOf(state.tamanho);
    const w=.98+.08*ordem,h=1.4+.15*ordem,d=.49+.075*ordem;
    if(state.aberta) {
      for(const p of [-1,1]) {
        const x=p*(w/2+.035);
        caixa(x,0,-.13,w,h,.21,.155,cor,.045);
        caixa(x,0,-.01,w-.10,h-.10,.06,.12,'#3c4d58');
        for(const s of [-1,1]) {
          caixa(x+s*(w/2-.052),0,.075,.08,h-.18,.17,.035,dark);
          caixa(x,s*(h/2-.052),.075,w-.12,.085,.17,.038,dark);
        }
        if(p<0) {
          caixa(x,0,.038,w-.21,h-.23,.055,.09,'#61737d');
          for(let j=-4;j<=4;j++) caixa(x,j*h/12,.073,w-.31,.012,.018,.006,'#465760');
        } else {
          for(let i=-12;i<=12;i++) for(const s of [-1,1]) {
            caixa(x+s*i*w/36,i*h/32,.08,.071,.069,.027,.026,'#8495a0');
          }
          caixa(x,0,.106,.19,.12,.041,.025,dark);
        }
      }
    } else {
      caixa(0,0,0,w,h,d,.145,cor,.065);
      caixa(0,0,.005,w+.009,h+.008,.037,.147,dark,.008);
      for(const s of [-1,1]) {
        if(state.desenho===1 && s===1) {
          caixa(0,-.13,d/2+.009,w*.73,h*.49,.045,.085,dark);
          caixa(0,-.13,d/2+.035,w*.65,h*.41,.026,.065,cor);
        } else if(state.desenho===2 && s===1) {
          for(let i=-3;i<=3;i++) caixa(0,i*h/10,d/2+.005,w*.79,.044,.035,.02,cor);
        } else {
          for(let i=-2;i<=2;i++) caixa(i*w/7,0,s*(d/2+.005),.055,h*.73,.043,.025,cor);
        }
      }
      for(const s of [-1,1]) {
        caixa(s*.21,h/2+.155,-.12,.055,.34,.06,.022,steel);
        for(const z of [-1,1]) {
          caixa(s*(w/2-.135),-h/2-.081,z*(d/2-.085),.135,.17,.13,.066,dark);
          caixa(s*(w/2-.135),-h/2-.092,z*(d/2-.019),.063,.063,.022,.03,steel);
        }
      }
      caixa(0,h/2+.326,-.12,.52,.071,.093,.033,dark);
      caixa(0,h*.26,d/2+.035,.19,.05,.024,.013,steel);
      caixa(w/2-.004,0,0,.09,.35,.10,.039,dark);
    }
    const t=state.angulo*Math.PI/180, pitch=state.aberta?.14:.16;
    function projetar([x,y,z]) {
      const xx=x*Math.cos(t)+z*Math.sin(t), zz=z*Math.cos(t)-x*Math.sin(t);
      return [xx,y*Math.cos(pitch)-zz*Math.sin(pitch),y*Math.sin(pitch)+zz*Math.cos(pitch)];
    }
    const escala=Math.min(width/(state.aberta?2.72:1.95),height/2.8)*.91;
    ctx.clearRect(0,0,width,height);
    const lista=faces.map(([p,c])=>{
      const pts=p.map(projetar), [a,b,e]=pts;
      const u=b.map((v,i)=>v-a[i]), v=e.map((q,i)=>q-a[i]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const m=Math.hypot(...n)||1, luz=(n[0]*-.36+n[1]*.59+n[2]*.72)/m;
      return {pts, z:pts.reduce((sum,p)=>sum+p[2],0)/pts.length, cor:brilho(c,.73+.42*luz+.19*Math.max(0,luz)**4), visible:n[2]>=0};
    }).filter(p=>p.visible).sort((a,b)=>a.z-b.z);
    ctx.fillStyle='#182b3629';ctx.beginPath();
    ctx.ellipse(width/2,height*.86,escala*(state.aberta?.87:.52),escala*.11,0,0,Math.PI*2);
    ctx.fill();
    for(const f of lista) {
      ctx.beginPath();
      f.pts.forEach(([x,y,z],i)=>{
        const depth=5/(5-z), xx=width/2+x*escala*depth, yy=height*.52-y*escala*depth;
        i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);
      });
      ctx.closePath();ctx.fillStyle=f.cor;ctx.strokeStyle=f.cor;ctx.lineWidth=.85;ctx.fill();ctx.stroke();
    }
  }
  let drag=null;
  if(interativo) {
    canvas.addEventListener('pointerdown',e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>{
      if(drag===null)return;
      state.angulo=((state.angulo+(e.clientX-drag)*.75+540)%360)-180;
      drag=e.clientX;desenhar();canvas.dispatchEvent(new CustomEvent('giro',{detail:state.angulo}));
    });
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>{drag=null;});
  }
  desenhar();
  return {atualizar(opcoes){Object.assign(state,opcoes);desenhar();}};
}
