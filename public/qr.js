// Fixed QR Model 2, version 2-L, byte mode, mask 0. Accepts at most 32 ASCII bytes.
export function drawQR(canvas,text){
 const data=new TextEncoder().encode(text);if(data.length>32)throw new Error("QR input too long");
 const bits=[],append=(v,n)=>{for(let i=n-1;i>=0;i--)bits.push((v>>>i)&1)};
 append(4,4);append(data.length,8);for(const b of data)append(b,8);
 append(0,Math.min(4,272-bits.length));while(bits.length%8)bits.push(0);
 let bytes=[];for(let i=0;i<bits.length;i+=8)bytes.push(bits.slice(i,i+8).reduce((a,b)=>a*2+b,0));for(let i=0;bytes.length<34;i++)bytes.push(i%2?17:236);
 function mul(x,y){let z=0;while(y){if(y&1)z^=x;y>>=1;x<<=1;if(x&256)x^=285;}return z}
 let g=[1],root=1;for(let i=0;i<10;i++){const n=Array(g.length+1).fill(0);g.forEach((v,j)=>{n[j]^=v;n[j+1]^=mul(v,root)});g=n;root=mul(root,2)}
 let rem=[...bytes,...Array(10).fill(0)];for(let i=0;i<34;i++){const f=rem[i];g.forEach((v,j)=>rem[i+j]^=mul(v,f))}bytes.push(...rem.slice(34));
 const s=25,m=Array.from({length:s},()=>Array(s).fill(null)),set=(x,y,v)=>{if(x>=0&&y>=0&&x<s&&y<s)m[y][x]=v?1:0};
 for(const [cx,cy] of [[3,3],[s-4,3],[3,s-4]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const d=Math.max(Math.abs(x),Math.abs(y));set(cx+x,cy+y,d!==2&&d!==4)}
 for(let i=8;i<s-8;i++){set(i,6,i%2===0);set(6,i,i%2===0)}
 for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)set(18+x,18+y,Math.max(Math.abs(x),Math.abs(y))!==1);
 const format=0x77c4,fb=i=>(format>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,fb(i));set(8,7,fb(6));set(8,8,fb(7));set(7,8,fb(8));for(let i=9;i<15;i++)set(14-i,8,fb(i));
 for(let i=0;i<8;i++)set(s-1-i,8,fb(i));for(let i=8;i<15;i++)set(8,s-15+i,fb(i));set(8,s-8,1);
 let index=0,up=true;for(let x=s-1;x>=1;x-=2){if(x===6)x=5;for(let i=0;i<s;i++){const y=up?s-1-i:i;for(let j=0;j<2;j++){const xx=x-j;if(m[y][xx]!==null)continue;const bit=index<bytes.length*8?((bytes[index>>3]>>>(7-index%8))&1):0;set(xx,y,bit^((xx+y)%2===0?1:0));index++}}up=!up}
 const scale=7;canvas.width=canvas.height=(s+8)*scale;const c=canvas.getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle="#162721";for(let y=0;y<s;y++)for(let x=0;x<s;x++)if(m[y][x])c.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
}
