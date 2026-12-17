import * as THREE from "/vendor/three.module.min.js";
import {mergeGeometries} from "/vendor/BufferGeometryUtils.js";
import {stands,seatId,allSeats,geometry,tiers,seatCount,cornerTotal,straightHalf,blockPrice,tierName,blockLabel,formatUSD} from "/catalog.mjs";

// Araz Horizon Arena — original procedural football stadium. Units: metres.
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const S={
 N:{out:V(0,0,-1),along:V(1,0,0),span:60,edge:58},
 E:{out:V(1,0,0),along:V(0,0,1),span:98,edge:39},
 S:{out:V(0,0,1),along:V(-1,0,0),span:60,edge:58},
 W:{out:V(-1,0,0),along:V(0,0,-1),span:98,edge:39}
};
const {radius:R,lowerRows,upperRows,lowerStep,upperStep,lowerRise,upperRise,upperOffset,upperY}=geometry;
const outerOffset=upperOffset+upperRows*upperStep+3.4;
const at=(s,a,d,y)=>s.along.clone().multiplyScalar(a).addScaledVector(s.out,d).setY(y);
const center=(s,b)=>(b-2)*s.span/3;
const lowerFloor=r=>.85+(r-1)*lowerRise;
const rnd=(n)=>{let x=Math.sin(n*91.231+9.173)*43758.5453;return x-Math.floor(x)};
const mat=(color,roughness=.74,metalness=0,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
const corners=[[30,49,0,"SE"],[-30,49,Math.PI/2,"SW"],[-30,-49,Math.PI,"NW"],[30,-49,Math.PI*1.5,"NE"]];
const C=Object.fromEntries(corners.map(([x,z,start,id])=>[id,{x,z,start,out:V(Math.cos(start+Math.PI/4),0,Math.sin(start+Math.PI/4))}]));
const cornerPoint=(id,offset,y,fraction=.5)=>{const c=C[id],a=c.start+fraction*Math.PI/2,r=R+offset;return V(c.x+Math.cos(a)*r,y,c.z+Math.sin(a)*r);};
const rowY=(row,tier)=>tier==="upper"?upperY+(row-1)*upperRise:lowerFloor(row);
const rowOffset=(row,tier)=> (tier==="upper"?upperOffset:0)+(row-.5)*(tier==="upper"?upperStep:lowerStep);
const groupKey=(tier,stand,block)=>tier+":"+stand+":"+block;
function outline(offset,y,segments=15){
 const points=[];for(const [x,z,start] of corners)for(let i=0;i<=segments;i++){let a=start+i/segments*Math.PI/2;points.push(V(x+Math.cos(a)*(R+offset),typeof y==="function"?y(a):y,z+Math.sin(a)*(R+offset)));}return points;
}
function surface(a,b){let positions=[],indices=[];for(let i=0;i<a.length;i++){positions.push(...a[i].toArray(),...b[i].toArray());let j=(i+1)%a.length;indices.push(i*2,j*2,j*2+1,i*2,j*2+1,i*2+1)}let g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;}
function ring(inner,outer,y1,y2,material){return new THREE.Mesh(surface(outline(inner,y1),outline(outer,y2)),material);}
function wall(off,y1,y2,material){return ring(off,off,y1,y2,material);}
function canvasTexture(w,h,fn){const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function textureGrass(){return canvasTexture(2048,3072,(c,w,h)=>{
 c.fillStyle="#397a3f";c.fillRect(0,0,w,h);
 for(let i=0;i<12;i++){c.fillStyle=i%2?"#438f49":"#347a3c";c.fillRect(0,i*h/12,w,h/12+1)}
 // Fine randomized mowing and grass detail.
 for(let i=0;i<330000;i++){const x=rnd(i*4+1)*w,y=rnd(i*4+2)*h,alpha=.028+rnd(i*4+3)*.092;c.fillStyle=rnd(i*4+4)>.5?"rgba(185,218,122,"+alpha+")":"rgba(8,43,18,"+alpha+")";c.fillRect(x,y,1+rnd(i)*1.25,1+rnd(i+44)*2)}
 for(let i=0;i<140;i++){c.fillStyle="rgba(11,45,14,.018)";c.fillRect(i*w/140,0,1,h)}
 });}
function blankTexture(){return canvasTexture(768,768,(c,w,h)=>{c.fillStyle="#9a9b90";c.fillRect(0,0,w,h);for(let i=0;i<30000;i++){const n=Math.floor(120+rnd(i)*95);c.fillStyle="rgba("+n+","+n+","+n+",.13)";c.fillRect(rnd(i+1)*w,rnd(i+2)*h,1,1)}for(let i=0;i<12;i++){c.strokeStyle="rgba(58,63,59,.28)";c.lineWidth=1;c.beginPath();c.moveTo(i*w/12,0);c.lineTo(i*w/12,h);c.stroke();c.beginPath();c.moveTo(0,i*h/12);c.lineTo(w,i*h/12);c.stroke()}})}
function rounded(w,h,depth,r=.045){const shape=new THREE.Shape(),x=-w/2,y=-h/2;shape.moveTo(x+r,y);shape.lineTo(x+w-r,y);shape.quadraticCurveTo(x+w,y,x+w,y+r);shape.lineTo(x+w,y+h-r);shape.quadraticCurveTo(x+w,y+h,x+w-r,y+h);shape.lineTo(x+r,y+h);shape.quadraticCurveTo(x,y+h,x,y+h-r);shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.016,bevelSize:.012,bevelSegments:1,curveSegments:3,steps:1});g.translate(0,0,-depth/2);return g;}
function chairGeos(){
 const back=rounded(.46,.45,.045,.065);back.rotateX(.13);back.translate(0,.595,.185);
 const bottom=rounded(.455,.36,.045,.065);bottom.rotateX(-Math.PI/2);bottom.translate(0,.385,-.008);
 const foot=new THREE.BoxGeometry(.075,.34,.29);foot.translate(0,.17,.02);return [back,bottom,foot];
}

export class Stadium {
 constructor(canvas,onPick){
  this.canvas=canvas;this.onPick=onPick;this.phase="stand";this.tier="lower";this.night=false;this.stand=null;this.block=null;this.selected=null;this.sold=new Set();this.dirty=true;this.anim=null;this.drag=null;this.labels=[];this.roofEnabled=true;this.eventName="";
  this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(45,1,.06,1200);this.target=V(0,4,0);
  this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:"high-performance"});
  const gl=this.renderer.getContext(),ext=gl.getExtension("WEBGL_debug_renderer_info"),name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):"";this.software=/swiftshader|llvmpipe|software/i.test(name);this.renderer.setPixelRatio(this.software?.82:Math.min(devicePixelRatio||1,1.5));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.04;
  this.renderer.shadowMap.enabled=!this.software;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;
  this.roof=new THREE.Group();this.scene.add(this.roof);
  this.materials={concrete:mat("#9a9da0",.96,0,{side:THREE.DoubleSide}),tread:mat("#b9bcbb",.85,0,{side:THREE.DoubleSide}),riser:mat("#8f9397",.91,0,{side:THREE.DoubleSide}),wall:mat("#78838a",.7,.12,{side:THREE.DoubleSide}),glass:mat("#205163",.19,.43,{side:THREE.DoubleSide}),glassDark:mat("#123a4c",.23,.45,{side:THREE.DoubleSide}),roof:mat("#dce0e4",.36,.38,{side:THREE.DoubleSide}),roofEdge:mat("#738795",.38,.43,{side:THREE.DoubleSide}),steel:mat("#525d67",.3,.64),rail:mat("#b4bdc3",.28,.6),black:mat("#131d25",.75),seat:mat("#ffffff",.48),foot:mat("#434b52",.72),asphalt:mat("#455354",.97),led:mat("#111d28",.75,0,{emissive:"#122a46",emissiveIntensity:.65})};
  this.daySky=canvasTexture(32,512,(c,w,h)=>{let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,"#4c7899");g.addColorStop(.55,"#b6cbd4");g.addColorStop(1,"#dce7e5");c.fillStyle=g;c.fillRect(0,0,w,h)});
  this.nightSky=canvasTexture(32,512,(c,w,h)=>{let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,"#081427");g.addColorStop(.65,"#253c56");g.addColorStop(1,"#63738b");c.fillStyle=g;c.fillRect(0,0,w,h)});
  this.hemi=new THREE.HemisphereLight(0xdbe9ff,0x675b47,2.0);this.scene.add(this.hemi);
  this.sun=new THREE.DirectionalLight(0xfff1d6,3.4);this.sun.position.set(-90,165,85);this.scene.add(this.sun);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1536,1536);Object.assign(this.sun.shadow.camera,{left:-108,right:108,top:115,bottom:-115,near:10,far:350});this.sun.shadow.bias=-.00025;this.sun.shadow.normalBias=.025;this.sun.shadow.radius=3;
  this.fill=new THREE.DirectionalLight(0xaac9ff,.65);this.fill.position.set(115,60,-55);this.scene.add(this.fill);
  this.pitchLights=[];this.build();this.batchStatic(this.scene);this.batchStatic(this.roof);this.setNight(false);
  this.labelLayer=document.createElement("div");this.labelLayer.className="stadium-labels";canvas.parentElement.appendChild(this.labelLayer);
  this.roofButton=document.createElement("button");this.roofButton.className="icon-button roof-toggle";this.roofButton.textContent="▱";this.roofButton.title="Toggle arena roof";this.roofButton.setAttribute("aria-label","Toggle arena roof");canvas.parentElement.querySelector(".stage-controls")?.appendChild(this.roofButton);this.roofButton.addEventListener("click",e=>{e.stopPropagation();this.roofEnabled=!this.roofEnabled;this.updateRoof()});
  this.ray=new THREE.Raycaster();this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);
  canvas.addEventListener("pointerdown",e=>this.down(e));canvas.addEventListener("pointermove",e=>this.move(e));canvas.addEventListener("pointerup",e=>this.up(e));canvas.addEventListener("pointercancel",()=>this.drag=null);
  canvas.addEventListener("wheel",e=>{e.preventDefault();if(this.phase==="view")return;this.anim=null;let dir=this.camera.position.clone().sub(this.target),f=e.deltaY>0?1.10:.9;const length=THREE.MathUtils.clamp(dir.length()*f,5,470);this.camera.position.copy(this.target).add(dir.setLength(length));this.camera.lookAt(this.target);this.dirty=true;},{passive:false});
  this.resize();const c=this.cameraFor();this.camera.position.copy(c.eye);this.target.copy(c.target);this.camera.lookAt(this.target);this.buildLabels();this.updateRoof();requestAnimationFrame(t=>this.loop(t));
  canvas.dataset.renderer="three-webgl";
 }
 batchStatic(parent){
  const groups=new Map();
  for(const m of [...parent.children]){
   if(!m.isMesh||m.isInstancedMesh||Array.isArray(m.material)||m.material.transparent)continue;
   const key=m.material.uuid+"-"+m.castShadow+"-"+m.receiveShadow;
   if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);
  }
  for(const list of groups.values()){
   if(list.length<3)continue;
   const first=list[0],geos=[];
   for(const m of list){m.updateMatrix();const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrix);
    for(const k of Object.keys(g.attributes))if(k!=="position"&&k!=="normal"&&k!=="uv")g.deleteAttribute(k);
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.uv)g.setAttribute("uv",new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    geos.push(g);}
   const merged=mergeGeometries(geos,false);for(const g of geos)g.dispose();if(!merged)continue;
   const batched=new THREE.Mesh(merged,first.material);batched.castShadow=first.castShadow;batched.receiveShadow=first.receiveShadow;parent.add(batched);
   for(const m of list){parent.remove(m);m.geometry.dispose();}
  }
 }
 add(mesh,parent=this.scene,cast=false,receive=true){mesh.castShadow=cast;mesh.receiveShadow=receive;parent.add(mesh);return mesh;}
 box(x,y,z,w,h,d,material,ry=0,parent=this.scene,cast=false){let m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.rotation.y=ry;return this.add(m,parent,cast);}
 cylinder(a,b,r,material,parent=this.scene,segments=8,cast=false){const dir=b.clone().sub(a),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,dir.length(),segments),material);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return this.add(mesh,parent,cast);}
 plane(w,h,y,material){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);mesh.rotation.x=-Math.PI/2;mesh.position.y=y;return this.add(mesh);}
 build(){
  const M=this.materials;
  // Environment and paved forecourt.
  const groundMat=mat("#687a6a",.98);this.plane(1300,1300,-.35,groundMat);
  const plazaTexture=blankTexture();plazaTexture.wrapS=plazaTexture.wrapT=THREE.RepeatWrapping;plazaTexture.repeat.set(3,4);
  this.plane(175,214,-.11,mat("#ffffff",.91,0,{map:plazaTexture}));
  this.plane(192,230,-.17,M.asphalt);
  // Ground level structure and concourse.
  this.add(ring(-1,outerOffset+.6,.04,.04,M.concrete),this.scene,false,true);
  this.add(wall(outerOffset,0,3.8,M.wall),this.scene,true,true);
  this.add(wall(outerOffset,3.8,10.2,M.glass),this.scene,true,true);
  this.add(wall(outerOffset,10.2,11.5,M.concrete),this.scene,true,true);
  this.add(wall(outerOffset,11.5,18.1,M.glassDark),this.scene,true,true);
  this.add(ring(outerOffset-.45,outerOffset+1.05,3.85,3.85,M.roofEdge),this.scene,true,true);
  this.add(ring(outerOffset-.55,outerOffset+1.1,11.2,11.2,M.roofEdge),this.scene,true,true);
  this.add(ring(outerOffset-.35,outerOffset+1,18.1,18.1,M.roofEdge),this.scene,true,true);
  // Continuous outer facade fins with angled metallic finish.
  const facade=outline(outerOffset+.34,0,23);for(let i=0;i<facade.length;i++){const a=facade[i],b=facade[(i+1)%facade.length],length=a.distanceTo(b),n=Math.max(1,Math.round(length/2.6));
   for(let k=0;k<n;k++){const p=a.clone().lerp(b,k/n),normal=V(p.x-THREE.MathUtils.clamp(p.x,-30,30),0,p.z-THREE.MathUtils.clamp(p.z,-49,49)).normalize(),angle=Math.atan2(normal.x,normal.z);this.box(p.x,9.1,p.z,.31,18.2,.70,M.roofEdge,angle,this.scene,true);}}
  // Athletic pitch: regulation size, turf surrounds and real field markings.
  const grass=textureGrass();this.plane(74,111,.075,mat("#ffffff",.94,0,{map:grass}));
  
  this.field();
  // Lower grandstand. Each tread and vertical riser are real geometry.
  for(let r=1;r<=lowerRows;r++){const inner=(r-1)*lowerStep,outer=r*lowerStep,y=lowerFloor(r);this.add(ring(inner,outer,y,y,M.tread));this.add(wall(inner,r===1?.1:lowerFloor(r-1),y,M.riser));}
  const lEnd=lowerRows*lowerStep,ly=lowerFloor(lowerRows);
  this.add(ring(lEnd,upperOffset,ly,ly,M.concrete));
  this.add(wall(lEnd,ly,ly+.77,M.glassDark));
  this.add(wall(upperOffset-.35,ly,upperY-.1,M.glassDark));
  this.add(ring(upperOffset-.4,upperOffset,upperY-.1,upperY-.1,M.roofEdge));
  // Upper bowl with uninterrupted rounded corners.
  for(let r=1;r<=upperRows;r++){const inner=upperOffset+(r-1)*upperStep,outer=upperOffset+r*upperStep,y=upperY+(r-1)*upperRise;this.add(ring(inner,outer,y,y,M.tread));this.add(wall(inner,r===1?upperY-.2:y-upperRise,y,M.riser));}
  const uEnd=upperOffset+upperRows*upperStep,uy=upperY+(upperRows-1)*upperRise;
  this.add(ring(uEnd,outerOffset,uy,uy,M.concrete));this.add(wall(outerOffset-.12,uy,uy+1.3,M.wall));
  // The spectator concourse ribbon is glass and continuous rail.
  this.add(wall(lEnd+.22,ly+.12,ly+.68,mat("#467182",.21,.22,{transparent:true,opacity:.72,side:THREE.DoubleSide})));
  this.add(wall(lEnd+.24,ly+.70,ly+.76,M.rail));
  this.aisles();this.seats();
  this.buildRoof();this.boards();this.surroundings();
 }
 field(){
  const M=this.materials,white=mat("#f4f3e4",.95);
  const line=(x1,z1,x2,z2,width=.17)=>{const length=Math.hypot(x2-x1,z2-z1),m=this.box((x1+x2)/2,.13,(z1+z2)/2,width,.022,length,white,Math.atan2(x2-x1,z2-z1));return m};
  const rect=(x,z,w,d)=>{line(x-w/2,z-d/2,x+w/2,z-d/2);line(x+w/2,z-d/2,x+w/2,z+d/2);line(x+w/2,z+d/2,x-w/2,z+d/2);line(x-w/2,z+d/2,x-w/2,z-d/2)};
  const arc=(x,z,rad,a,b,n=64)=>{for(let i=0;i<n;i++){let s=a+(b-a)*i/n,t=a+(b-a)*(i+1)/n;line(x+Math.cos(s)*rad,z+Math.sin(s)*rad,x+Math.cos(t)*rad,z+Math.sin(t)*rad)}};
  rect(0,0,68,105);line(-34,0,34,0);arc(0,0,9.15,0,Math.PI*2);
  this.box(0,.13,0,.23,.022,.23,white);
  for(const k of [-1,1]){rect(0,k*(52.5-8.25),40.32,16.5);rect(0,k*(52.5-2.75),18.32,5.5);this.box(0,.13,k*41.5,.23,.022,.23,white);
   const goalZ=k*52.5,backZ=k*54.4,postV=(x,y,z)=>V(x,y+.09,z);
   for(const x of [-3.66,3.66]){this.cylinder(postV(x,0,goalZ),postV(x,2.44,goalZ),.062,white);this.cylinder(postV(x,2.44,goalZ),postV(x,1.95,backZ),.036,white);this.cylinder(postV(x,0,backZ),postV(x,1.95,backZ),.036,white);}
   this.cylinder(postV(-3.66,2.44,goalZ),postV(3.66,2.44,goalZ),.06,white);this.cylinder(postV(-3.66,1.95,backZ),postV(3.66,1.95,backZ),.035,white);
   let seg=[];const push=(a,b)=>seg.push(...a.toArray(),...b.toArray());for(let x=-3.66;x<=3.67;x+=.18){push(postV(x,2.44,goalZ),postV(x,1.95,backZ));push(postV(x,1.95,backZ),postV(x,0,backZ));}for(let y=0;y<=1.95;y+=.18)push(postV(-3.66,y,backZ),postV(3.66,y,backZ));for(let z=goalZ;Math.abs(z)<=Math.abs(backZ);z+=k*.18){const y=2.44-.49*Math.abs(z-goalZ)/1.9;push(postV(-3.66,y,z),postV(3.66,y,z));}
   const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(seg,3));this.scene.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xe8e9de,transparent:true,opacity:.55})));
   for(const x of [-34,34]){this.cylinder(V(x,.09,goalZ),V(x,1.55,goalZ),.025,M.rail);const flag=new THREE.Mesh(new THREE.PlaneGeometry(.55,.31),mat("#ffcc5b",.75,0,{side:THREE.DoubleSide}));flag.position.set(x+.275,1.4,goalZ);this.add(flag);}
  }
  // Perimeter tunnel and LED boards. Respect pitch clearance.
  const ledFace=canvasTexture(768,96,(c,w,h)=>{c.fillStyle="#0d263c";c.fillRect(0,0,w,h);c.fillStyle="#e1ebef";c.font="bold 36px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("ARAZ HORIZON  /  ARENAPASS",w/2,h/2)});
  const ledMat=mat("#ffffff",.45,0,{map:ledFace,emissiveMap:ledFace,emissive:0xffffff,emissiveIntensity:.38});
  for(const [st,s] of Object.entries(S)){const n=st==="N"||st==="S"?5:8;const len=s.span/n;
   for(let i=0;i<n;i++){const p=at(s,-s.span/2+(i+.5)*len,s.edge-1.15,.47),ang=Math.atan2(s.out.x,s.out.z);this.box(p.x,p.y,p.z,len-.22,.88,.19,M.black,ang);const face=new THREE.Mesh(new THREE.PlaneGeometry(len-.3,.74),new THREE.MeshStandardMaterial({map:ledFace,emissiveMap:ledFace,emissive:0xffffff,emissiveIntensity:.35,side:THREE.DoubleSide,roughness:.6}));face.position.copy(p).addScaledVector(s.out,-.11);face.rotation.y=ang+Math.PI;this.add(face);}
  }
  // Home and away technical areas along the western touchline.
  for(const z of [-12,12]){this.box(-36.6,.65,z,2.25,1.2,9.0,M.glassDark);this.box(-36.6,1.7,z,2.25,.13,9.2,M.roofEdge);}
 }
 aisles(){
  const M=this.materials;
  // Aisle stairs cross every level and reading guides lead back to the exits.
  for(const s of Object.values(S))for(const a of [-s.span/2,-s.span/6,s.span/6,s.span/2]){
   const angle=Math.atan2(s.out.x,s.out.z);
   for(let r=1;r<=lowerRows;r++){const p=at(s,a,s.edge+(r-.5)*lowerStep,lowerFloor(r)+.018);this.box(p.x,p.y,p.z,1.12,.035,lowerStep-.01,M.concrete,angle);}
   for(let r=1;r<=upperRows;r++){const p=at(s,a,s.edge+upperOffset+(r-.5)*upperStep,upperY+(r-1)*upperRise+.018);this.box(p.x,p.y,p.z,1.12,.035,upperStep-.01,M.concrete,angle);}
   // Handrails following the staircase pitch.
   for(const sign of [-1,1]){
    let p1=at(s,a+sign*.51,s.edge+.22,lowerFloor(1)+.84),p2=at(s,a+sign*.51,s.edge+lowerRows*lowerStep-.2,lowerFloor(lowerRows)+.84);this.cylinder(p1,p2,.021,M.rail);
    for(let r=1;r<=lowerRows;r+=4){const p=at(s,a+sign*.51,s.edge+(r-.5)*lowerStep,lowerFloor(r));this.cylinder(p,p.clone().add(V(0,.86,0)),.018,M.rail);}
   }
  }
 }
 seats(){
  const groups=new Map(),book=[];
  const add=(item)=>{book.push(item);const key=groupKey(item.tier,item.stand,item.block);if(!groups.has(key))groups.set(key,{seats:[],meshes:[]});groups.get(key).seats.push(item);};
  for(const t of tiers){const tier=t.id;
   for(const [id,s] of Object.entries(S))for(let r=1;r<=t.rows;r++)for(let b=1;b<=3;b++){
    const n=seatCount(id,b,r,tier),half=straightHalf(id),offset=rowOffset(r,tier),y=rowY(r,tier);
    for(let j=0;j<n;j++){const a=center(s,b)+(j-half+.5)*geometry.seatSpacing,point=at(s,a,s.edge+offset,y),angle=Math.atan2(s.out.x,s.out.z);add({id:seatId(id,b,r,j+1,tier),tier,stand:id,block:b,row:r,seat:j+1,point,angle,out:s.out});}
   }
   for(let r=1;r<=t.rows;r++){const offset=rowOffset(r,tier),radius=R+offset,y=rowY(r,tier),n=cornerTotal(r,tier),half=Math.floor(n/2);
    for(const [x,z,start,id] of corners)for(let j=0;j<n;j++){
     const a=start+(geometry.cornerGap/2+(j+.5)*geometry.seatSpacing)/radius,point=V(x+Math.cos(a)*radius,y,z+Math.sin(a)*radius),angle=Math.atan2(Math.cos(a),Math.sin(a)),b=j<half?1:2,seat=j-(b===2?half:0)+1;
     add({id:seatId(id,b,r,seat,tier),tier,stand:id,block:b,row:r,seat,point,angle,out:V(Math.cos(a),0,Math.sin(a))});
    }
   }
  }
  // All seats are interactive, while low-poly instanced chairs keep ~26k seats practical.
  // Forty sector groups allow raycasting only the selected block.
  const back=new THREE.BoxGeometry(.455,.45,.05),base=new THREE.BoxGeometry(.455,.055,.36);
  back.rotateX(.13);back.translate(0,.59,.185);base.translate(0,.385,-.008);
  const dummy=new THREE.Object3D(),M=this.materials;
  for(const g of groups.values()){
   g.meshes=[new THREE.InstancedMesh(back,M.seat,g.seats.length),new THREE.InstancedMesh(base,M.seat,g.seats.length)];
   for(let i=0;i<g.seats.length;i++){const item=g.seats[i];dummy.position.copy(item.point);dummy.rotation.set(0,item.angle,0);dummy.updateMatrix();item.shade=rnd(i+7)*.18;
    for(const mesh of g.meshes)mesh.setMatrixAt(i,dummy.matrix);
   }
   for(const mesh of g.meshes){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();this.add(mesh,this.scene,false,true);}
  }
  this.groups=groups;this.bookSeats=book;this.bookMap=new Map(book.map(s=>[s.id,s]));const expected=allSeats();
  if(this.bookMap.size!==book.length||expected.length!==book.length||expected.some(s=>!this.bookMap.has(s.id)))throw new Error("The 3D model and ticket inventory do not match.");
  this.seatCount=book.length;this.canvas.dataset.modelSeats=String(book.length);this.canvas.dataset.bookableSeats=String(book.length);this.canvas.dataset.upperSeats=String(book.filter(s=>s.tier==="upper").length);
  this.highlight();
 }
 buildRoof(){
  const M=this.materials,ry=25.3,inner=upperOffset+1.8,outer=outerOffset+2.7;
  this.add(ring(inner,outer,ry,ry-2.5,M.roof),this.roof,true,true);
  this.add(wall(inner,ry-.8,ry+.02,M.roofEdge),this.roof,true,true);this.add(wall(outer,ry-3.1,ry-2.5,M.roofEdge),this.roof,true,true);
  const innerPts=outline(inner,ry-.9,12),outerPts=outline(outer,ry-2.9,12);
  for(let i=0;i<innerPts.length;i++){const a=innerPts[i],b=outerPts[i];this.cylinder(a,b,.135,M.steel,this.roof,8,true);const lower=b.clone().setY(18.2);this.cylinder(b,lower,.12,M.steel,this.roof,8,true);}
  // Raised standing seams divide the metallic canopy into narrow structural panels.
  const seamMat=mat("#8798a5",.52,.38),innerTop=outline(inner,ry+.045,17),outerTop=outline(outer,ry-2.455,17);
  for(let i=0;i<innerTop.length;i++){
   const j=(i+1)%innerTop.length,length=outerTop[i].distanceTo(outerTop[j]),count=Math.max(1,Math.round(length/3.0));
   for(let k=0;k<count;k++){const t=k/count,a=innerTop[i].clone().lerp(innerTop[j],t),b=outerTop[i].clone().lerp(outerTop[j],t);this.cylinder(a,b,.042,seamMat,this.roof,5);}
  }
  this.add(ring(inner,inner+.65,ry+.03,ry-.04,M.roofEdge),this.roof);
  // Under-canopy structural ring and visible LED floodlight housings.
  this.add(ring(inner+.15,inner+.5,ry-1.1,ry-1.1,M.steel),this.roof,true);
  const lamp=mat("#e6f2ff",.3,.05,{emissive:"#c6e4ff",emissiveIntensity:2.1});
  for(const st of ["N","E","S","W"]){const s=S[st];for(let b=1;b<=4;b++){const p=at(s,(b-2.5)*s.span/4,s.edge+inner+.65,ry-1.25);const a=Math.atan2(s.out.x,s.out.z);this.box(p.x,p.y,p.z,5.0,.40,.76,M.steel,a,this.roof);for(let j=-4;j<=4;j++){const l=p.clone().addScaledVector(s.along,j*.5).addScaledVector(s.out,-.44);const mesh=this.box(l.x,l.y-.05,l.z,.37,.25,.07,lamp,a,this.roof);mesh.rotation.x=-.35;}}}
  this.lampMat=lamp;
  // Exterior illuminated name integrated into arena shell.
  const title=canvasTexture(1024,144,(c,w,h)=>{c.fillStyle="#133348";c.fillRect(0,0,w,h);c.fillStyle="#e8f1f5";c.textAlign="center";c.textBaseline="middle";c.font="bold 58px sans-serif";c.fillText("ARAZ HORIZON ARENA",w/2,h/2);});
  const signMat=mat("#ffffff",.5,.05,{map:title,emissiveMap:title,emissive:0xffffff,emissiveIntensity:.22,side:THREE.DoubleSide});
  for(const st of ["E","W"]){const s=S[st],p=at(s,0,s.edge+outerOffset+.82,14.8),m=new THREE.Mesh(new THREE.PlaneGeometry(40,5.6),signMat);m.position.copy(p);m.rotation.y=Math.atan2(s.out.x,s.out.z);this.add(m);}
 }
 boards(){
  const boardTex=canvasTexture(1024,400,(c,w,h)=>{c.fillStyle="#112b41";c.fillRect(0,0,w,h);const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,"#173b58");g.addColorStop(1,"#0b182c");c.fillStyle=g;c.fillRect(0,0,w,h);c.textAlign="center";c.fillStyle="#d7f26d";c.font="700 46px sans-serif";c.fillText("ARAZ HORIZON ARENA",w/2,78);c.fillStyle="white";c.font="800 116px sans-serif";c.fillText("MATCHDAY",w/2,240);c.font="36px sans-serif";c.fillStyle="#c3dce8";c.fillText("WELCOME TO NAKHCHIVAN",w/2,330);});
  const material=mat("#ffffff",.5,0,{map:boardTex,emissiveMap:boardTex,emissive:0xffffff,emissiveIntensity:.65,side:THREE.DoubleSide});
  for(const st of ["N","S"]){const s=S[st],p=at(s,0,s.edge+outerOffset-1.4,22.4),angle=Math.atan2(s.out.x,s.out.z)+Math.PI;this.box(p.x,p.y,p.z,16,6.35,.35,this.materials.black,angle,this.roof);const m=new THREE.Mesh(new THREE.PlaneGeometry(15.6,6.04),material);m.position.copy(p).addScaledVector(s.out,-.21);m.rotation.y=angle;this.add(m,this.roof);}
 }
 surroundings(){
  const M=this.materials;
  // Entry plaza road markings, landscape beds, gate pylons and lamps.
  const paving=mat("#c8c6b8",.91),dark=mat("#42564e",.96),trunk=mat("#695b46",1),leaf=mat("#365a40",.95),leaf2=mat("#557b49",1);
  for(const side of [-1,1]){
   for(let i=0;i<7;i++){const z=-82+i*27;this.box(side*87,.015,z,5.2,.10,11,paving);this.box(side*88,.13,z,3.3,.24,8.6,dark);
    for(let j=0;j<2;j++){const x=side*(87.5+j*.8),zz=z-2+j*4;this.cylinder(V(x,.14,zz),V(x,2.7,zz),.16,trunk,this.scene,6,true);const geo=new THREE.IcosahedronGeometry(1.8,2),mesh=new THREE.Mesh(geo,j?leaf2:leaf);mesh.scale.set(.88,1.10,.9);mesh.position.set(x,3,zz);this.add(mesh,this.scene,true);}
   }
   for(let i=0;i<6;i++){const x=-66+i*26,z=side*105;this.box(x,.01,z,11,.12,4.8,paving);this.box(x,.12,z,8.2,.22,3.3,dark);for(let j=0;j<2;j++){const zz=z+(j-.5)*1.2,xx=x-2+j*4;this.cylinder(V(xx,.14,zz),V(xx,2.7,zz),.15,trunk,this.scene,6,true);const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(1.85,2),j?leaf2:leaf);mesh.position.set(xx,3.1,zz);mesh.scale.y=1.12;this.add(mesh,this.scene,true);}}
  }
  for(const st of ["N","E","S","W"]){const s=S[st],p=at(s,0,s.edge+outerOffset+4.5,0),angle=Math.atan2(s.out.x,s.out.z);
   for(const a of [-5,5]){let c=p.clone().addScaledVector(s.along,a);this.box(c.x,2.8,c.z,1.1,5.6,1.1,M.roofEdge,angle,this.scene,true);}
   this.box(p.x,5.7,p.z,12.2,.65,1.05,M.glassDark,angle,this.scene,true);
  }
 }
 highlight(){
  if(!this.groups)return;const standColor=new Map(stands.map(s=>[s.id,new THREE.Color(s.color)]));
  const lowerBase=new THREE.Color("#225574"),upperBase=new THREE.Color("#263e58"),blue=new THREE.Color("#6d8a9b"),soldColor=new THREE.Color("#35434a"),availableColor=new THREE.Color("#d6f46e"),selectedColor=new THREE.Color("#ffc14a"),blockColor=new THREE.Color("#8cc5d0"),c=new THREE.Color();
  for(const g of this.groups.values()){
   for(let i=0;i<g.seats.length;i++){const a=g.seats[i],sameTier=a.tier===this.tier,same=sameTier&&a.stand===this.stand&&a.block===this.block,sold=this.sold.has(a.id);
    c.copy(a.tier==="upper"?upperBase:lowerBase).lerp(blue,a.shade);
    if(a.id===this.selected)c.copy(selectedColor);
    else if(this.phase==="seat"&&same)c.copy(sold?soldColor:availableColor);
    else if(this.phase==="block"&&sameTier&&a.stand===this.stand)c.copy(sold?soldColor:blockColor).lerp(standColor.get(a.stand),.16);
    else if(this.phase==="stand"&&sameTier)c.lerp(standColor.get(a.stand),.16);
    for(const mesh of g.meshes)mesh.setColorAt(i,c);
   }
   for(const mesh of g.meshes)mesh.instanceColor.needsUpdate=true;
  }
  this.dirty=true;
 }
 setInventory(sold){this.sold=new Set(sold);this.highlight()}
 setNight(value){
  this.night=!!value;this.scene.background=this.night?this.nightSky:this.daySky;
  this.scene.fog=new THREE.Fog(this.night?0x20364c:0xaec2ce,250,650);
  this.hemi.intensity=this.night?1.08:1.95;this.hemi.color.set(this.night?0x9fc6ff:0xe0edff);this.sun.intensity=this.night?1.30:3.20;this.sun.color.set(this.night?0xd0e4ff:0xffedd1);this.sun.position.set(this.night?-75:-90,this.night?115:165,this.night?-55:85);this.fill.intensity=this.night?1.45:.52;this.renderer.toneMappingExposure=this.night?1.08:1.03;if(this.lampMat)this.lampMat.emissiveIntensity=this.night?4.2:1.25;
  this.renderer.shadowMap.needsUpdate=true;this.dirty=true;
 }
 updateRoof(){const controllable=this.phase==="stand"||this.phase==="view";this.roof.visible=this.roofEnabled&&controllable;if(this.roofButton){this.roofButton.disabled=!controllable;this.roofButton.style.opacity=this.roof.visible?"1":".65";this.roofButton.setAttribute("aria-pressed",String(this.roof.visible));this.roofButton.title=controllable?"Toggle arena roof":"Roof opens automatically for seat selection";}this.renderer.shadowMap.needsUpdate=true;this.dirty=true;}
 setSelection(phase,stand,block,seat,tier="lower"){if(phase==="stand"&&(this.phase!=="stand"||this.tier!==tier))this.roofEnabled=tier==="lower";else if(phase==="view"&&this.phase!=="view")this.roofEnabled=true;this.phase=phase;this.stand=stand;this.block=block;this.selected=seat;this.tier=tier;this.updateRoof();this.highlight();this.buildLabels();this.go(this.cameraFor());}
 blockCenter(stand,block,tier){
  const rows=tier==="upper"?upperRows:lowerRows,row=Math.ceil(rows/2),n=seatCount(stand,block,row,tier);
  const seat=this.bookMap.get(seatId(stand,block,row,Math.max(1,Math.ceil(n/2)),tier));
  return seat;
 }
 cameraFor(){
  const s=S[this.stand],c=C[this.stand],upper=this.tier==="upper";
  if(this.phase==="stand"||(!s&&!c)){const scale=1.10*Math.max(1,1.10/(this.camera.aspect||1));return {eye:V(146*scale,178*scale,162*scale),target:V(0,6,0)};}
  const offset=rowOffset(upper?8:9,this.tier),height=rowY(upper?8:9,this.tier);
  if(this.phase==="block"){const out=c?c.out:s.out,target=c?cornerPoint(this.stand,offset,height,.5):at(s,0,s.edge+offset,height),span=c?Math.PI/2*(R+offset):s.span,dist=Math.max(c?40:58,span/(.82*Math.max(.65,this.camera.aspect))*1.04);
   return {eye:target.clone().addScaledVector(out,-dist).add(V(0,c?42:58,0)),target};}
  if(this.phase==="seat"){
   const mid=this.blockCenter(this.stand,this.block,this.tier),target=mid.point.clone().add(V(0,.6,0)),n=seatCount(this.stand,this.block,upper?upperRows:lowerRows,this.tier),width=n*geometry.seatSpacing,dist=Math.max(18,width/(.72*Math.max(.60,this.camera.aspect))),eye=target.clone().addScaledVector(mid.out,-dist).add(V(0,Math.max(20,dist*.85),0));return {eye,target};}
  const item=this.bookMap.get(this.selected)||this.blockCenter(this.stand,this.block,this.tier);
  return {eye:item.point.clone().add(V(0,1.23,0)).addScaledVector(item.out,-.06),target:V(0,3.3,0)};
 }
 reset(){this.go(this.cameraFor())}
 go(dest){this.anim={fromEye:this.camera.position.clone(),fromTarget:this.target.clone(),toEye:dest.eye,toTarget:dest.target,start:performance.now(),duration:950,fromFov:this.camera.fov,toFov:this.phase==="view"?62:45};this.dirty=true;}
 resize(){const r=this.canvas.getBoundingClientRect();if(!r.width||!r.height)return;const prev=this.w?this.camera.aspect:null;this.w=r.width;this.h=r.height;this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();this.renderer.setSize(r.width,r.height,false);if(prev&&this.phase!=="view"&&Math.abs(prev-this.camera.aspect)>.19&&this.groups)this.go(this.cameraFor());this.dirty=true;}
 buildLabels(){
  if(!this.labelLayer)return;this.labelLayer.replaceChildren();this.labels=[];if(this.phase!=="stand"&&this.phase!=="block")return;
  const label=(point,title,subtitle,tag,accent)=>{const b=document.createElement("button");b.className="stadium-marker"+(C[tag.stand]?" corner-marker":"");b.dataset.markerStand=tag.stand;b.dataset.markerTier=this.tier;if(tag.block)b.dataset.markerBlock=String(tag.block);b.style.setProperty("--marker",accent);const t=document.createElement("strong"),d=document.createElement("small");t.textContent=title;d.textContent=subtitle;b.append(t,d);b.addEventListener("click",e=>{e.stopPropagation();this.onPick(tag)});this.labelLayer.appendChild(b);this.labels.push({element:b,point})};
  const upper=this.tier==="upper",offset=upper?upperOffset+5.6:6,y=upper?upperY+6:7;
  if(this.phase==="stand"){for(const st of stands){const s=S[st.id],c=C[st.id],point=c?cornerPoint(st.id,offset+1.5,y,.5):at(s,0,s.edge+offset,y);label(point,st.shortName||st.name,"$"+blockPrice(st.id,1,this.tier)+"+",{stand:st.id,tier:this.tier},st.color);}}
  else{const st=stands.find(x=>x.id===this.stand);for(let b=1;b<=st.blocks;b++){const item=this.blockCenter(st.id,b,this.tier),point=item.point.clone().add(V(0,3.3,0));label(point,blockLabel(st.id,b,this.tier),"$"+blockPrice(st.id,b,this.tier),{stand:st.id,block:b,tier:this.tier},st.color);}}
 }
 updateLabels(){for(const {element,point} of this.labels){const p=point.clone().project(this.camera),show=p.z>-1&&p.z<1&&Math.abs(p.x)<1.05&&Math.abs(p.y)<1.05;element.style.display=show?"":"none";if(show){element.style.left=(p.x*.5+.5)*100+"%";element.style.top=(-p.y*.5+.5)*100+"%";}}}
 down(e){if(e.button!==undefined&&e.button!==0)return;this.canvas.setPointerCapture(e.pointerId);this.anim=null;this.drag={x:e.clientX,y:e.clientY,eye:this.camera.position.clone(),target:this.target.clone(),moved:false};}
 move(e){if(!this.drag)return;const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;if(Math.abs(dx)+Math.abs(dy)>5)this.drag.moved=true;if(!this.drag.moved)return;
  if(this.phase==="view"){const dir=this.drag.target.clone().sub(this.drag.eye),yaw=Math.atan2(dir.x,dir.z)-dx*.0045,pitch=THREE.MathUtils.clamp(Math.atan2(dir.y,Math.hypot(dir.x,dir.z))+dy*.0035,-.64,.68);this.target.copy(this.drag.eye).add(V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(65));this.camera.position.copy(this.drag.eye);}
  else{const dir=this.drag.eye.clone().sub(this.drag.target),dist=dir.length(),yaw=Math.atan2(dir.x,dir.z)-dx*.0055,pitch=THREE.MathUtils.clamp(Math.asin(dir.y/dist)+dy*.004,.12,1.42);this.target.copy(this.drag.target);this.camera.position.copy(this.target).add(V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist));}
  this.camera.lookAt(this.target);this.dirty=true;
 }
 up(e){if(this.drag&&!this.drag.moved)this.pick(e);this.drag=null;}
 pick(e){
  const rect=this.canvas.getBoundingClientRect();this.ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),this.camera);
  if(this.phase==="view")return;
  if(this.phase==="seat"){const group=this.groups.get(groupKey(this.tier,this.stand,this.block));if(!group)return;const hits=this.ray.intersectObjects(group.meshes,false);for(const h of hits){const s=group.seats[h.instanceId];if(s){this.onPick({stand:s.stand,block:s.block,tier:s.tier,seat:s.id});return;}}return;}
  const plane=new THREE.Plane(V(0,1,0),-(this.tier==="upper"?upperY+4:3.5)),p=V();if(!this.ray.ray.intersectPlane(plane,p))return;
  let st=Math.abs(p.x)>30&&Math.abs(p.z)>49?(p.z>0?"S":"N")+(p.x>0?"E":"W"):Math.abs(p.x)/39>Math.abs(p.z)/58?(p.x>0?"E":"W"):(p.z>0?"S":"N");if(this.phase==="stand"){this.onPick({stand:st,tier:this.tier});return;}
  const c=C[this.stand];if(c){let a=(Math.atan2(p.z-c.z,p.x-c.x)+2*Math.PI)%(2*Math.PI);let delta=(a-c.start+2*Math.PI)%(2*Math.PI);if(delta>Math.PI)delta=0;const b=delta<Math.PI/4?1:2;this.onPick({stand:this.stand,block:b,tier:this.tier});return;}
  const s=S[this.stand];if(!s)return;const a=p.dot(s.along),b=THREE.MathUtils.clamp(Math.floor((a+s.span/2)/(s.span/3))+1,1,3);this.onPick({stand:this.stand,block:b,tier:this.tier});
 }
 loop(t){
  requestAnimationFrame(tt=>this.loop(tt));if(this.anim){const a=this.anim,raw=Math.min(1,(t-a.start)/a.duration),ease=raw<.5?4*raw**3:1-(-2*raw+2)**3/2;this.camera.position.lerpVectors(a.fromEye,a.toEye,ease);this.target.lerpVectors(a.fromTarget,a.toTarget,ease);this.camera.fov=THREE.MathUtils.lerp(a.fromFov,a.toFov,ease);this.camera.updateProjectionMatrix();this.camera.lookAt(this.target);this.dirty=true;if(raw===1)this.anim=null;}
  if(this.dirty&&this.w&&this.h){this.renderer.render(this.scene,this.camera);this.updateLabels();this.dirty=false;this.canvas.dataset.drawCalls=String(this.renderer.info.render.calls);}
 }
}
