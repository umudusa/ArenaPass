import {stands,tiers,blockLabel,blockPrice} from "/catalog.mjs";
// Accessible 2D selection fallback for browsers without WebGL.
// All ticket operations stay available in the booking panel; no simulated POV is claimed.
const angleByStand={N:-Math.PI/2,NE:-Math.PI/4,E:0,SE:Math.PI/4,S:Math.PI/2,SW:Math.PI*3/4,W:Math.PI,NW:Math.PI*5/4};
export class Stadium{
 constructor(canvas,onPick){this.canvas=canvas;this.ctx=canvas.getContext("2d");this.onPick=onPick;this.phase="stand";this.stand=null;this.block=null;this.tier="lower";this.selected=null;this.night=false;this.hits=[];canvas.dataset.renderer="basic-2d";
  this.ro=new ResizeObserver(()=>this.render());this.ro.observe(canvas);canvas.addEventListener("pointerup",e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const h=this.hits.find(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h);if(h)this.onPick(h.tag)});this.render();}
 setInventory(){this.render()}
 setNight(v){this.night=v;this.render()}
 setSelection(phase,stand,block,seat,tier="lower"){Object.assign(this,{phase,stand,block,selected:seat,tier});this.render()}
 reset(){this.render()}
 render(){
  const r=this.canvas.getBoundingClientRect(),w=r.width,h=r.height;if(!w||!h)return;
  const dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr);const c=this.ctx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);this.hits=[];
  c.fillStyle=this.night?"#112635":"#98b2b8";c.fillRect(0,0,w,h);
  const cx=w/2,cy=h*.54,rx=Math.min(w*.37,h*.34),ry=rx*.78;
  c.fillStyle="#536674";c.beginPath();c.ellipse(cx,cy,rx*1.06,ry*1.20,0,0,Math.PI*2);c.fill();
  c.strokeStyle=this.tier==="upper"?"#bfe17a":"#738d9e";c.lineWidth=13;c.beginPath();c.ellipse(cx,cy,rx*.90,ry,0,0,Math.PI*2);c.stroke();
  c.strokeStyle=this.tier==="lower"?"#bfe17a":"#486a83";c.lineWidth=13;c.beginPath();c.ellipse(cx,cy,rx*.74,ry*.80,0,0,Math.PI*2);c.stroke();
  let pw=rx*.90,ph=ry*.96;c.fillStyle="#357d47";c.fillRect(cx-pw/2,cy-ph/2,pw,ph);c.strokeStyle="#d1e8d4";c.lineWidth=1.1;c.strokeRect(cx-pw/2+3,cy-ph/2+3,pw-6,ph-6);c.beginPath();c.moveTo(cx-pw/2,cy);c.lineTo(cx+pw/2,cy);c.stroke();c.beginPath();c.arc(cx,cy,Math.min(pw,ph)*.12,0,Math.PI*2);c.stroke();
  const marker=(x,y,title,tag,color)=>{c.font="bold 11px system-ui";let ww=c.measureText(title).width+16,hh=25,xx=Math.max(3,Math.min(w-ww-3,x-ww/2)),yy=y-hh/2;c.fillStyle="#11292f";c.strokeStyle=color;c.lineWidth=1.2;c.beginPath();c.roundRect(xx,yy,ww,hh,6);c.fill();c.stroke();c.fillStyle="#eef5ee";c.textAlign="center";c.fillText(title,xx+ww/2,yy+16);this.hits.push({x:xx,y:yy,w:ww,h:hh,tag})};
  if(this.phase==="stand"){for(const s of stands){const a=angleByStand[s.id];marker(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry*1.16,s.shortName||s.name,{stand:s.id,tier:this.tier},s.color)}}
  else if(this.phase==="block"){const s=stands.find(x=>x.id===this.stand),a=angleByStand[s.id];for(let b=1;b<=s.blocks;b++){let an=a+(b-(s.blocks+1)/2)*.30;marker(cx+Math.cos(an)*rx,cy+Math.sin(an)*ry*1.06,blockLabel(s.id,b,this.tier),{stand:s.id,block:b,tier:this.tier},s.color)}}
  else {c.font="600 13px system-ui";c.fillStyle="#10292c";c.textAlign="center";c.fillText(this.phase==="seat"?"Choose your row and seat in the booking panel.":"Seat selected · 3D seat view requires WebGL.",cx,h-55);}
 }
}
