/* 首屏「组织网络」精致版 — 2026-12-05
   三层节点(中枢/Pod/Agent) + 精致连线 + 信息粒子流动 + hover 呼吸。
   黑白灰为主，橄榄绿只做信号。DPR 适配；reduced-motion 静态；隐藏暂停。
*/
(function(){
  var canvas=document.getElementById('mx-net-canvas');
  if(!canvas) return;
  var ctx=canvas.getContext('2d'); if(!ctx) return;
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function cssVar(n,fb){try{var v=getComputedStyle(document.documentElement).getPropertyValue(n).trim();return v||fb;}catch(e){return fb;}}
  function hexToRgb(h){h=(h||'').trim();if(h.charAt(0)!=='#')return[63,98,18];var c=h.slice(1);if(c.length===3)c=c[0]+c[0]+c[1]+c[1]+c[2]+c[2];var r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);if(isNaN(r))return[63,98,18];return[r,g,b];}
  var AC=hexToRgb(cssVar('--accent','#3F6212'));
  var INK=hexToRgb(cssVar('--text','#1a1a1a'));
  function rgba(c,a){return 'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')';}

  var W=0,H=0,DPR=1,running=true,t0=0;
  var nodes=[],edges=[];
  var mouse={x:-9999,y:-9999,active:false};

  function resize(){
    var rect=canvas.getBoundingClientRect(); if(rect.width<10) return;
    DPR=Math.min(window.devicePixelRatio||1,2);
    W=rect.width; H=rect.height;
    canvas.width=Math.round(W*DPR); canvas.height=Math.round(H*DPR);
    ctx.setTransform(DPR,0,0,DPR,0,0);
    build();
  }

  function build(){
    var cx=W/2, cy=H/2, R=Math.min(W,H);
    nodes=[]; edges=[];
    // 中枢：最大、实心绿
    nodes.push({ang:0,rad:0,r:R*0.05,kind:'hub',ph:0,spd:0});
    // 内环 Pod：环状空心绿圈（带填充点）
    var pn=R<260?5:6;
    for(var i=0;i<pn;i++){var a=(Math.PI*2/pn)*i-Math.PI/2; nodes.push({ang:a,rad:R*0.23,r:R*0.028,kind:'pod',ph:Math.random()*6.28,spd:0.45+Math.random()*0.35});}
    // 外圈 Agent：小实心点
    var an=R<260?8:10;
    for(var j=0;j<an;j++){var b=(Math.PI*2/an)*j-Math.PI/2+0.28; nodes.push({ang:b,rad:R*0.38,r:R*0.013,kind:'agent',ph:Math.random()*6.28,spd:0.6+Math.random()*0.6});}
    var pods=nodes.filter(n=>n.kind==='pod'), ags=nodes.filter(n=>n.kind==='agent');
    pods.forEach(function(p){edges.push({a:nodes[0],b:p,ph:Math.random(),tier:1});});
    ags.forEach(function(g){var best=null,bd=1e9;pods.forEach(function(p){var d=Math.hypot(p._x-g._x,p._y-g._y);if(d<bd){bd=d;best=p;}});if(best)edges.push({a:best,b:g,ph:Math.random(),tier:2});});
  }

  function frame(now){
    if(!running) return;
    if(!t0) t0=now; var time=(now-t0)/1000;
    var cx=W/2,cy=H/2,R=Math.min(W,H);
    ctx.clearRect(0,0,W,H);

    nodes.forEach(function(n){
      var wob=reduce?0:Math.sin(time*(n.spd||0.4)+n.ph)*(n.kind==='hub'?0:0.05);
      var ang=n.ang+wob;
      n._x=cx+Math.cos(ang)*n.rad; n._y=cy+Math.sin(ang)*n.rad;
      if(mouse.active&&!reduce){var dx=mouse.x-n._x,dy=mouse.y-n._y,d=Math.hypot(dx,dy);if(d<R*0.4){var f=(1-d/(R*0.4))*0.25;n._x+=dx*f;n._y+=dy*f;}}
      n.hot=Math.hypot(n._x-mouse.x,n._y-mouse.y)<R*0.16;
      n._r=n.r*(reduce?1:(1+Math.sin(time*1.3+n.ph)*0.10));
    });

    // 连线
    edges.forEach(function(e){
      var hot=e.a.hot||e.b.hot;
      ctx.beginPath(); ctx.moveTo(e.a._x,e.a._y); ctx.lineTo(e.b._x,e.b._y);
      ctx.strokeStyle=hot?rgba(AC,0.55):rgba(INK, e.tier===1?0.16:0.10);
      ctx.lineWidth=hot?1.6:(e.tier===1?1.1:0.8); ctx.stroke();
    });

    // 粒子流
    if(!reduce){
      edges.forEach(function(e){
        e.ph+=0.006; if(e.ph>1)e.ph-=1;
        for(var k=0;k<2;k++){var ph=e.ph-k*0.04;if(ph<0)ph+=1;var x=e.a._x+(e.b._x-e.a._x)*ph,y=e.a._y+(e.b._y-e.a._y)*ph;ctx.beginPath();ctx.arc(x,y,k===0?1.8:1.1,0,7);ctx.fillStyle=rgba(AC,k===0?0.9:0.35);ctx.fill();}
      });
    }

    // 节点绘制
    nodes.forEach(function(n){
      if(n.kind==='hub'){
        var g=ctx.createRadialGradient(n._x,n._y,0,n._x,n._y,R*0.16);
        g.addColorStop(0,rgba(AC,0.22)); g.addColorStop(1,rgba(AC,0));
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(n._x,n._y,R*0.16,0,7); ctx.fill();
        ctx.beginPath(); ctx.arc(n._x,n._y,n._r+(n.hot?1.5:0),0,7); ctx.fillStyle=rgba(AC,1); ctx.fill();
      } else if(n.kind==='pod'){
        ctx.beginPath(); ctx.arc(n._x,n._y,n._r,0,7);
        ctx.fillStyle=n.hot?rgba(AC,1):'rgba(0,0,0,0)'; ctx.fill();
        ctx.lineWidth=1.6; ctx.strokeStyle=rgba(AC,n.hot?1:0.8); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(n._x,n._y,n._r,0,7);
        ctx.fillStyle=rgba(INK, n.hot?0.85:0.42); ctx.fill();
      }
    });
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('mousemove',function(ev){var r=canvas.getBoundingClientRect();mouse.x=ev.clientX-r.left;mouse.y=ev.clientY-r.top;mouse.active=true;});
  canvas.addEventListener('mouseleave',function(){mouse.active=false;});
  var rt;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(resize,150);});
  document.addEventListener('visibilitychange',function(){running=!document.hidden;if(running&&!reduce)requestAnimationFrame(frame);});
  function start(){resize();var w=document.querySelector('.mx-netcv');if(w)w.classList.add('js-on');if(!reduce)requestAnimationFrame(frame);else frame(0);}
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',start);}else{start();}
})();
