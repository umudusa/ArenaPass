import http from "node:http";
import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, extname, join } from "node:path";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { events, stands, allSeats, seatInfo } from "./catalog.mjs";

const root=fileURLToPath(new URL(".",import.meta.url));
const DATA=process.env.ARENAPASS_DATA || join(root,"data");
const dbFile=join(DATA,"arena-usd.json");
const port=Number(process.env.PORT||3000);
const host=process.env.HOST||(process.env.RENDER==="true"?"0.0.0.0":"127.0.0.1");
const externalOrigin=process.env.RENDER_EXTERNAL_URL ? new URL(process.env.RENDER_EXTERNAL_URL).origin : null;
const secureCookies=externalOrigin?.startsWith("https://")||false;
const seats=allSeats();
const newId=()=>randomBytes(12).toString("hex");
const token=()=>randomBytes(12).toString("hex").toUpperCase();
function seededDB(){
  const db={version:2,users:{},tickets:[],listings:[]};
  for(const e of events){
    for(let i=0;i<seats.length;i++){
      if((i*31+e.id.length*7)%19===0 || (i*17+e.id.length*3)%41===0){
        db.tickets.push({id:newId(),event:e.id,seat:seats[i].id,owner:"venue",price:seats[i].price,code:token(),createdAt:new Date().toISOString()});
      }
    }
    for(const sid of ["LE2-2-5","UW2-4-6","UNE1-3-3","LN1-3-3"]){
      const info=seatInfo(sid);
      let t=db.tickets.find(t=>t.event===e.id&&t.seat===sid);
      if(!t){t={id:newId(),event:e.id,seat:sid,owner:"venue",price:info.price,code:token(),createdAt:new Date().toISOString()}; db.tickets.push(t)}
      db.listings.push({id:newId(),ticketId:t.id,price:info.price+15,createdAt:new Date().toISOString()});
    }
  }
  return db;
}
await mkdir(DATA,{recursive:true});
let db=existsSync(dbFile)?JSON.parse(await readFile(dbFile,"utf8")):seededDB();
async function persist(next){const temp=dbFile+".tmp";await writeFile(temp,JSON.stringify(next,null,2),{mode:0o600});await rename(temp,dbFile);db=next;}
if(!existsSync(dbFile))await persist(db);
let queue=Promise.resolve();
function mutate(fn){const run=queue.then(async()=>{const next=structuredClone(db);const out=fn(next);await persist(next);return out});queue=run.catch(()=>{});return run;}
class ApiError extends Error{constructor(status,msg){super(msg);this.status=status}}
const fail=(status,msg)=>{throw new ApiError(status,msg)};
function eq(a,b){return typeof a==="string"&&typeof b==="string"&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))}
function session(req,res){const id=(req.headers.cookie||"").match(/(?:^|;\s*)arena_session=([a-f0-9]{48})(?:;|$)/)?.[1];if(id)return id;const n=randomBytes(24).toString("hex");res.setHeader("Set-Cookie",`arena_session=${n}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000${secureCookies?"; Secure":""}`);return n;}
function json(res,status,value){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(value))}
async function body(req){let raw="";for await(const part of req){raw+=part;if(raw.length>10000)fail(413,"Request too large");}try{return JSON.parse(raw||"{}")}catch{fail(400,"Invalid JSON")}}
function enrich(t){const {owner,...safe}=t;return {...safe,details:seatInfo(t.seat),eventInfo:events.find(e=>e.id===t.event)}}
function publicListing(l,t){return {id:l.id,price:l.price,own:false,seat:seatInfo(t.seat),event:events.find(e=>e.id===t.event),seller:t.owner==="venue"?"Venue partner":"Fan resale"}}
const mime={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".ico":"image/x-icon"};
const server=http.createServer(async(req,res)=>{
  res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","same-origin");
  res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  try{
    const url=new URL(req.url,"http://localhost"), path=url.pathname, method=req.method;
    if(method==="GET"&&path==="/healthz")return json(res,200,{status:"ok"});
    if(path.startsWith("/api/")){
      const user=session(req,res);
      if(method!=="GET" && req.headers.origin && !(externalOrigin?[externalOrigin]:[`http://localhost:${port}`,`http://127.0.0.1:${port}`,`http://${req.headers.host}`]).includes(req.headers.origin))fail(403,"Invalid origin");
      if(method==="GET"&&path==="/api/catalog")return json(res,200,{events,stands,currency:"USD",mode:"demo",totalSeats:seats.length});
      if(method==="GET"&&path==="/api/inventory"){
        const ev=url.searchParams.get("event");if(!events.some(e=>e.id===ev))fail(404,"Event not found");
        const sold=db.tickets.filter(t=>t.event===ev).map(t=>t.seat);
        return json(res,200,{sold,available:seats.length-sold.length,total:seats.length});
      }
      if(method==="GET"&&path==="/api/wallet"){
        const tickets=db.tickets.filter(t=>eq(t.owner,user)).map(t=>({...enrich(t),listing:db.listings.find(l=>l.ticketId===t.id)||null}));
        return json(res,200,{tickets});
      }
      if(method==="GET"&&path==="/api/listings"){
        const listings=db.listings.map(l=>{const t=db.tickets.find(x=>x.id===l.ticketId);return {...publicListing(l,t),own:eq(t.owner,user)}});
        return json(res,200,{listings});
      }
      if(method==="POST"&&path==="/api/purchase"){
        const {event,seat}=await body(req), info=seatInfo(seat);
        if(!events.some(e=>e.id===event)||!info)fail(400,"Invalid event or seat");
        const ticket=await mutate(next=>{
          if(next.tickets.some(t=>t.event===event&&t.seat===seat))fail(409,"That seat has already been sold. Please choose another.");
          const t={id:newId(),event,seat,owner:user,price:info.price,code:token(),createdAt:new Date().toISOString()};
          next.tickets.push(t);return enrich(t);
        });
        return json(res,201,{ticket});
      }
      if(method==="POST"&&path==="/api/listings"){
        const {ticketId,price}=await body(req);
        if(!Number.isInteger(price)||price<1||price>500)fail(400,"Price must be a whole number between 1 and 500 USD");
        const listing=await mutate(next=>{
          const t=next.tickets.find(t=>t.id===ticketId&&eq(t.owner,user));if(!t)fail(403,"Ticket does not belong to you");
          if(next.listings.some(l=>l.ticketId===ticketId))fail(409,"Ticket is already listed");
          const l={id:newId(),ticketId,price,createdAt:new Date().toISOString()};next.listings.push(l);return l;
        });return json(res,201,{listing});
      }
      if(method==="POST"&&path==="/api/resale"){
        const {listingId}=await body(req);
        const ticket=await mutate(next=>{
          const listing=next.listings.find(l=>l.id===listingId);if(!listing)fail(409,"Listing is no longer available");
          const t=next.tickets.find(t=>t.id===listing.ticketId);if(eq(t.owner,user))fail(400,"You cannot buy your own listing");
          t.owner=user;t.price=listing.price;t.code=token();t.createdAt=new Date().toISOString();
          next.listings=next.listings.filter(l=>l.id!==listingId);return enrich(t);
        });return json(res,201,{ticket});
      }
      if(method==="DELETE"&&path.startsWith("/api/listings/")){
        const id=path.split("/").at(-1);
        await mutate(next=>{const l=next.listings.find(x=>x.id===id),t=l&&next.tickets.find(t=>t.id===l.ticketId);if(!t||!eq(t.owner,user))fail(403,"Listing does not belong to you");next.listings=next.listings.filter(x=>x.id!==id);});
        return json(res,200,{ok:true});
      }
      fail(404,"Endpoint not found");
    }
    if(method!=="GET"&&method!=="HEAD")fail(405,"Method not allowed");
    const file=path==="/"?join(root,"public","index.html"):path==="/catalog.mjs"?join(root,"catalog.mjs"):resolve(root,"public","."+decodeURIComponent(path));
    if(file!==join(root,"catalog.mjs")&&!file.startsWith(join(root,"public")+"/")&&!file.startsWith(join(root,"public")+"\\"))fail(403,"Forbidden");
    try{const bytes=await readFile(file);res.writeHead(200,{"Content-Type":mime[extname(file)]||"application/octet-stream","Cache-Control":"no-cache"});res.end(method==="HEAD"?undefined:bytes)}catch{fail(404,"Not found")}
  }catch(e){if(!e.status)console.error(e);if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:"Unexpected server error"});else res.end();}
});
server.listen(port,host,()=>console.log(`ArenaPass running: http://localhost:${port}\nDEMO: no real payments, fictional matches.`));
