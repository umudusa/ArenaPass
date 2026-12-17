import {test,after,before} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {allSeats,seatInfo,seatCount,seatId,blockSeatCount,tiers,stands} from "../catalog.mjs";
let child,folder,base,firstCookie,secondCookie;
before(async()=>{
 folder=await mkdtemp(join(tmpdir(),"arenapass-"));
 const port=19000+Math.floor(Math.random()*10000);
 base="http://127.0.0.1:"+port;
 child=spawn(process.execPath,["server.mjs"],{cwd:new URL("../",import.meta.url),env:{...process.env,PORT:String(port),ARENAPASS_DATA:folder,RENDER_EXTERNAL_URL:"https://arenapass.example"},stdio:["ignore","pipe","pipe"]});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error("server startup timed out")),6000);child.stdout.once("data",()=>{clearTimeout(timer);resolve()});child.once("exit",code=>{clearTimeout(timer);reject(new Error("server exited "+code))});});
 firstCookie=(await fetch(base+"/api/catalog")).headers.get("set-cookie").split(";")[0];
 secondCookie=(await fetch(base+"/api/catalog")).headers.get("set-cookie").split(";")[0];
});
after(async()=>{child?.kill();if(folder)await rm(folder,{recursive:true,force:true})});
async function request(path,cookie=firstCookie,method="GET",body){const res=await fetch(base+path,{method,headers:{cookie,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});return {status:res.status,data:await res.json()}}
test("catalog and unique 26,088-seat inventory per event",async()=>{
 const catalog=await request("/api/catalog");assert.equal(catalog.status,200);assert.equal(catalog.data.events.length,3);assert.equal(catalog.data.currency,"USD");assert.equal(catalog.data.totalSeats,26088);
 assert.equal(allSeats().length,26088);assert.equal(new Set(allSeats().map(s=>s.id)).size,26088);
 const inventory=await request("/api/inventory?event=baku-derby");assert.equal(inventory.data.total,26088);assert.equal(inventory.data.sold.length+inventory.data.available,26088);
 const html=await fetch(base);assert.equal(html.status,200);assert.match(await html.text(),/ArenaPass/);
 for(const asset of ["app.js","stadium.js","qr.js","style.css","catalog.mjs"])assert.equal((await fetch(base+"/"+asset)).status,200);
});
test("server pricing, concurrent double-buy prevention, wallet isolation, listing ownership and resale transfer",async()=>{
 const {data:inv}=await request("/api/inventory?event=baku-derby");
 const seat=allSeats().find(s=>!inv.sold.includes(s.id));
 const req={event:"baku-derby",seat:seat.id,price:1};
 const results=await Promise.all([request("/api/purchase",firstCookie,"POST",req),request("/api/purchase",secondCookie,"POST",req)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
 const winner=results[0].status===201?firstCookie:secondCookie,loser=winner===firstCookie?secondCookie:firstCookie;
 const ticket=results.find(r=>r.status===201).data.ticket;
 assert.equal(ticket.price,seatInfo(seat.id).price);
 assert.equal((await request("/api/wallet",winner)).data.tickets.length,1);
 assert.equal((await request("/api/wallet",loser)).data.tickets.length,0);
 assert.equal((await request("/api/listings",loser,"POST",{ticketId:ticket.id,price:50})).status,403);
 assert.equal((await request("/api/listings",winner,"POST",{ticketId:ticket.id,price:999})).status,400);
 const {data:listed}=await request("/api/listings",winner,"POST",{ticketId:ticket.id,price:65});assert.ok(listed.listing.id);
 assert.equal((await request("/api/listings",winner,"POST",{ticketId:ticket.id,price:65})).status,409);
 assert.equal((await request("/api/resale",winner,"POST",{listingId:listed.listing.id})).status,400);
 const {status,data}=await request("/api/resale",loser,"POST",{listingId:listed.listing.id});
 assert.equal(status,201);assert.notEqual(data.ticket.code,ticket.code);assert.equal(data.ticket.price,65);
 assert.equal((await request("/api/wallet",winner)).data.tickets.length,0);
 assert.equal((await request("/api/wallet",loser)).data.tickets[0].code,data.ticket.code);
 assert.equal((await request("/api/resale",winner,"POST",{listingId:listed.listing.id})).status,409);
 const again=await request("/api/listings",loser,"POST",{ticketId:ticket.id,price:70});
 assert.equal((await request("/api/listings/"+again.data.listing.id,winner,"DELETE")).status,403);
 assert.equal((await request("/api/listings/"+again.data.listing.id,loser,"DELETE")).status,200);
 assert.equal((await request("/api/wallet",loser)).data.tickets[0].listing,null);
});

test("every modeled lower and upper seat is bookable and has a distinct valid identity",async()=>{
 const all=allSeats();
 assert.equal(all.filter(s=>s.tier==="lower").length,12528);
 assert.equal(all.filter(s=>s.tier==="upper").length,13560);
 assert.equal(new Set(all.map(s=>s.id)).size,26088);
 for(const t of tiers)for(const st of stands)for(let b=1;b<=st.blocks;b++){
   assert.equal(all.filter(s=>s.tier===t.id&&s.stand===st.id&&s.blockNumber===b).length,blockSeatCount(st.id,b,t.id));
   for(const r of [1,t.rows]){
    const n=seatCount(st.id,b,r,t.id);assert.ok(n>0);assert.ok(seatInfo(seatId(st.id,b,r,n,t.id)));assert.equal(seatInfo(seatId(st.id,b,r,n+1,t.id)),null);
   }
   assert.equal(seatInfo(seatId(st.id,b,t.rows+1,1,t.id)),null);
 }
 assert.equal(seatInfo("UNE3-1-1"),null);assert.equal(seatInfo("UNE2-16-1"),null);
 assert.ok(seatInfo("LNE2-4-1"));assert.ok(seatInfo("UNE2-4-1"));assert.notEqual(seatInfo("LNE2-4-1").price,seatInfo("UNE2-4-1").price);
});
test("upper-tier sales in all four corners and a straight stand, dollar pricing and duplicate rejection",async()=>{
 const all=allSeats();
 for(const zone of ["NE","SE","SW","NW","E"]){
  const {data:inv}=await request("/api/inventory?event=capital-cup"); const sold=new Set(inv.sold);
  const seat=all.find(s=>s.stand===zone&&s.tier==="upper"&&s.row===15&&!sold.has(s.id));
  assert.ok(seat);
  const bought=await request("/api/purchase",firstCookie,"POST",{event:"capital-cup",seat:seat.id,price:1});
  assert.equal(bought.status,201);assert.equal(bought.data.ticket.details.stand,zone);assert.equal(bought.data.ticket.details.tier,"upper");assert.equal(bought.data.ticket.details.currency,"USD");assert.equal(bought.data.ticket.price,seat.price);assert.ok(bought.data.ticket.code);
  const challenge=await request("/api/purchase",secondCookie,"POST",{event:"capital-cup",seat:seat.id});assert.equal(challenge.status,409);
 }
 const bad=await request("/api/purchase",firstCookie,"POST",{event:"capital-cup",seat:"UNE3-1-1"});assert.equal(bad.status,400);
});

test("hosting readiness, secure cookies and HTTPS same-origin request protection",async()=>{
 const health=await fetch(base+"/healthz");
 assert.equal(health.status,200); assert.equal(health.headers.get("set-cookie"),null);
 assert.deepEqual(await health.json(),{status:"ok"});
 const catalog=await fetch(base+"/api/catalog");
 assert.match(catalog.headers.get("set-cookie"),/; Secure/);
 const invalid=await fetch(base+"/api/purchase",{method:"POST",headers:{"Content-Type":"application/json",origin:"https://untrusted.example"},body:"{}"});
 assert.equal(invalid.status,403);
 const same=await fetch(base+"/api/purchase",{method:"POST",headers:{"Content-Type":"application/json",origin:"https://arenapass.example"},body:"{}"});
 assert.equal(same.status,400);
});
