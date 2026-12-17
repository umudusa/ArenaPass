import { Stadium } from "/stadium.js";
import { drawQR } from "/qr.js";
import { seatInfo,seatId,tiers,seatCount,blockSeatCount,blockPrice,blockLabel,tierName,formatUSD } from "/catalog.mjs";
const $=id=>document.getElementById(id);
const state={events:[],stands:[],event:null,phase:"stand",stand:null,block:null,seat:null,tier:"lower",row:1,sold:[],soldSet:new Set(),soldByBlock:new Map(),available:0,total:0,wallet:[],listings:[],page:"arena",night:false,busy:false};
let stadium,toastTimer,inventoryVersion=0;
const money=formatUSD;
const compactMoney=n=>"$"+n;
const count=n=>new Intl.NumberFormat("en-US").format(n);
const phaseNames=["stand","block","seat","view"];
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path,options={}){const r=await fetch(path,{...options,headers:{"Content-Type":"application/json",...options.headers}});const data=await r.json();if(!r.ok)throw new Error(data.error||"Request failed");return data;}
const post=(path,data)=>api(path,{method:"POST",body:JSON.stringify(data)});
function toast(message,error=false){$("toast").textContent=message;$("toast").className="toast"+(error?" error":"");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.add("hidden"),3800)}
function renderEvents(){$("events").innerHTML=state.events.map(e=>`<button class="event-card ${state.event?.id===e.id?"selected":""}" data-event="${e.id}"><div class="event-meta"><span>${e.date}</span><span>${e.time}</span></div><div class="event-teams"><span class="team-badge" style="--team:${e.homeColor}">${e.homeCode}</span><span class="vs">VS</span><span class="team-badge" style="--team:${e.awayColor}">${e.awayCode}</span></div><span class="event-name">${escape(e.title)}</span><span class="event-price">From <b>${money(e.from)}</b></span></button>`).join("")}
function setPhase(phase,stand=state.stand,block=state.block,seat=state.seat,tier=state.tier){
 if(state.stand!==stand||state.block!==block||state.tier!==tier)state.row=1;
 state.phase=phase;state.stand=stand;state.block=block;state.seat=seat;state.tier=tier;
 stadium.setSelection(phase,stand,block,seat,tier);renderBooking();
}
async function selectEvent(id){const e=state.events.find(e=>e.id===id);if(!e)return;state.event=e;state.sold=[];state.soldSet=new Set();state.soldByBlock=new Map();state.available=0;state.total=0;stadium.setInventory([]);setPhase("stand",null,null,null,"lower");renderEvents();$("event-panel").classList.remove("open");await refreshInventory()}
async function refreshInventory(){const version=++inventoryVersion,event=state.event.id;const data=await api("/api/inventory?event="+event);if(version!==inventoryVersion||state.event.id!==event)return;state.sold=data.sold;state.soldSet=new Set(data.sold);state.soldByBlock=new Map();for(const id of data.sold){const key=id.split("-")[0];state.soldByBlock.set(key,(state.soldByBlock.get(key)||0)+1)}state.available=data.available;state.total=data.total;stadium.setInventory(data.sold);renderBooking()}
const getStand=()=>state.stands.find(s=>s.id===state.stand);
const availableIn=(s,b,tier=state.tier)=>blockSeatCount(s,b,tier)-(state.soldByBlock.get((tier==="upper"?"U":"L")+s+b)||0);
const availableInRow=(s,b,r,tier)=>{let n=0;for(let i=1;i<=seatCount(s,b,r,tier);i++)if(!state.soldSet.has(seatId(s,b,r,i,tier)))n++;return n;};
const standChoice=s=>`<button class="choice ${s.kind==="corner"?"corner-choice":""}" data-stand="${s.id}" aria-label="${s.name}, ${tierName(state.tier)}, from ${money(blockPrice(s.id,1,state.tier))}"><span class="swatch" style="--color:${s.color}"></span><span><strong>${s.kind==="corner"?s.shortName:s.name}</strong><small>${s.description}</small></span><span class="choice-price">${compactMoney(blockPrice(s.id,1,state.tier))}+</span></button>`;
const tierControl=()=>`<div class="tier-tabs" role="group" aria-label="Choose seating level">${tiers.map(t=>`<button class="tier-tab ${state.tier===t.id?"active":""}" data-tier="${t.id}" aria-pressed="${state.tier===t.id}"><strong>${t.name}</strong><span>${t.id==="lower"?"Close to the field":"Elevated panoramic view"}</span></button>`).join("")}</div>`;
function renderBooking(){
 const idx=phaseNames.indexOf(state.phase),stand=getStand(),info=seatInfo(state.seat),level=tierName(state.tier);
 $("step-count").textContent="0"+(idx+1)+" / 04";
 $("steps").innerHTML=["Stand","Block","Seat","Buy"].map((s,i)=>`<button class="step ${i===idx?"current":i<idx?"done":""}" data-step="${i}" ${i>=idx?"disabled":""}><i></i>${s}</button>`).join("");
 const basic=$("stadium").dataset.renderer==="basic-2d";
 $("stage-tier-switch").classList.toggle("hidden",state.phase!=="stand");
 for(const b of $("stage-tier-switch").querySelectorAll("button")){const active=b.dataset.tier===state.tier;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));}
 $("stage-title").textContent=state.phase==="stand"?"Araz Horizon Arena":state.phase==="block"?stand.name:state.phase==="seat"?"Block "+blockLabel(state.stand,state.block,state.tier):basic?"Selected seat":"Your seat view";
 $("stage-subtitle").textContent=state.phase==="stand"?level+" · Select a stand":state.phase==="block"?level+" · Choose a block":state.phase==="seat"?level+" · Select an available seat":`${info.tierName} · ${info.block} · Row ${info.row} · Seat ${info.seat}`;
 $("scene-hint").textContent=basic?"2D fallback · use the booking panel":state.phase==="view"?"Drag to look around":"Drag to orbit · Scroll to zoom";
 let content="",foot="";
 if(state.phase==="stand"){
 content=`<h3 class="panel-title">Choose your level</h3><p class="panel-description">Select a tier, then choose a stand on the arena.</p>${tierControl()}<div class="choice-group-title">Main stands</div><div class="choices">${state.stands.filter(s=>s.kind==="stand").map(standChoice).join("")}</div><div class="choice-group-title corner-heading">Corner sections</div><div class="choices corner-choices">${state.stands.filter(s=>s.kind==="corner").map(standChoice).join("")}</div>`;
 foot=`<div class="availability"><span>Available seats</span><b>${state.total?count(state.available)+" / "+count(state.total):"Loading…"}</b></div><p class="small">All 26,088 modeled seats are bookable in the demo across both tiers. Prices in USD.</p>`;
 }else if(state.phase==="block"){
 content=`<button class="back" data-step="0">← All stands</button><h3 class="panel-title">Choose a block</h3><p class="panel-description">${level} · ${stand.name}</p><div class="choices">${Array.from({length:stand.blocks},(_,i)=>i+1).map(b=>`<button class="choice" data-block="${b}" ${availableIn(stand.id,b)===0?"disabled":""}><span class="swatch" style="--color:${stand.color}"></span><span><strong>Block ${blockLabel(stand.id,b,state.tier)}</strong><small>${count(availableIn(stand.id,b))} seats available</small></span><span class="choice-price">${money(blockPrice(stand.id,b,state.tier))}</span></button>`).join("")}</div>`;
 foot=`<div class="selected-summary"><span>Selected area</span><br><strong>${level} · ${stand.name}</strong></div>`;
 }else if(state.phase==="seat"){
 const t=tiers.find(t=>t.id===state.tier),n=seatCount(state.stand,state.block,state.row,state.tier);
 content=`<button class="back" data-step="1">← All blocks</button><h3 class="panel-title">Choose a seat</h3><p class="panel-description">${level} · Block ${blockLabel(state.stand,state.block,state.tier)}. Select a row or tap a green seat in the 3D model.</p><label class="row-label" for="row-select">Select row</label><select id="row-select" class="row-select" aria-label="Select seat row">${Array.from({length:t.rows},(_,i)=>{const r=i+1;return `<option value="${r}" ${r===state.row?"selected":""}>Row ${r} · ${availableInRow(state.stand,state.block,r,state.tier)} available</option>`}).join("")}</select><div class="field-label">ROW ${state.row} · SEATS 1–${n}</div><div class="seat-grid responsive-seat-grid">${Array.from({length:n},(_,i)=>{const id=seatId(state.stand,state.block,state.row,i+1,state.tier),sold=state.soldSet.has(id);return `<button class="seat-cell ${sold?"sold":""}" data-seat="${id}" ${sold?"disabled":""} title="Row ${state.row}, seat ${i+1}${sold?" — sold":""}" aria-label="${level}, row ${state.row}, seat ${i+1}${sold?" — sold":""}">${i+1}</button>`}).join("")}</div><div class="legend"><span><i style="background:#bfe17a"></i>Available</span><span><i style="background:#3c5050"></i>Sold</span><span>${t.rows} rows</span></div>`;
 foot=`<div class="availability"><span>Block availability</span><b>${count(availableIn(state.stand,state.block))} / ${count(blockSeatCount(state.stand,state.block,state.tier))}</b></div><p class="small">${basic?"Select a seat to continue.":"Selecting a seat opens its simulated field view."}</p>`;
 }else{
 content=`<button class="back" data-step="2">← Change seat</button><h3 class="panel-title">Make it yours.</h3><p class="panel-description">${basic?"Your selected seat is ready for checkout. 3D seat view requires WebGL.":"A simulated 3D view from your chosen seat. Drag to look around."}</p><div class="selected-summary"><strong>${escape(state.event.title)}</strong><br><span>${state.event.date} · ${state.event.time}</span><br><span>${info.tierName} · ${info.standName} · Gate ${info.gate}</span></div>${details(info)}<p class="small">This is an original fictional arena, not an exact real-world seat photograph.</p>`;
 foot=`<div class="total">Ticket total <strong>${money(info.price)}</strong></div><button class="primary full" id="buy-seat">Continue to checkout</button><p class="small">Demo checkout. No card or real payment required.</p>`;
 }
 $("selection").innerHTML=content;$("booking-footer").innerHTML=foot;
}
function details(info){return `<div class="ticket-details"><div><span>BLOCK</span><strong>${info.block}</strong></div><div><span>ROW</span><strong>${info.row}</strong></div><div><span>SEAT</span><strong>${info.seat}</strong></div></div>`}
function chooseSeat(id){const info=seatInfo(id);if(!info||state.soldSet.has(id)){toast("That seat is unavailable.",true);return}setPhase("view",info.stand,info.blockNumber,id,info.tier);state.row=info.row;}
function pick(tag){if(state.phase==="stand")setPhase("block",tag.stand,null,null,tag.tier||state.tier);else if(state.phase==="block"&&tag.block)setPhase("seat",state.stand,tag.block,null,tag.tier||state.tier);else if(state.phase==="seat"&&tag.seat)chooseSeat(tag.seat)}
function goStep(i){if(i===0)setPhase("stand",null,null,null);if(i===1&&state.stand)setPhase("block",state.stand,null,null);if(i===2&&state.block)setPhase("seat",state.stand,state.block,null)}
function modal(html){$("modal-content").innerHTML=html;if(!$("modal").open)$("modal").showModal()}
function closeModal(){if($("modal").open)$("modal").close()}
function checkout(info,event,price,action){modal(`<div class="modal-head"><h2>Checkout</h2><button data-close aria-label="Close">×</button></div><div class="selected-summary"><strong>${escape(event.title)}</strong><br><span>${event.date} · ${event.time}</span><br><span>${info.tierName} · ${info.standName}</span></div>${details(info)}<div class="total">Total <strong>${money(price)}</strong></div><div class="selected-summary"><strong>Demo payment</strong><br><span>No money will be charged. Your local demo ticket will be generated after confirmation.</span></div><div class="modal-actions"><button class="outline" data-close>Cancel</button><button class="primary" id="confirm-purchase">Confirm demo purchase</button></div>`);
 $("confirm-purchase").onclick=async()=>{if(state.busy)return;state.busy=true;$("confirm-purchase").disabled=true;$("confirm-purchase").textContent="Processing…";try{const {ticket}=await action();await Promise.all([loadWallet(),loadListings(),refreshInventory()]);showTicket(ticket,true);toast("Your ticket is ready");}catch(e){toast(e.message,true);closeModal();refreshInventory().catch(()=>{});if(state.phase==="view")goStep(2);}finally{state.busy=false}};
}
function showTicket(t,success=false){const e=t.eventInfo,info=t.details;modal(`<div class="modal-head"><h2>${success?"✓ You're in!":"Your ticket"}</h2><button data-close aria-label="Close">×</button></div><div class="ticket-paper"><div class="tile-top"><span>ARENA PASS · DEMO TICKET</span><span>${e.time}</span></div><h3>${escape(e.title)}</h3><p class="small">${e.date} · ${escape(e.venue)}, ${escape(e.city)}<br>${info.tierName} · ${info.standName} · Gate ${info.gate}</p>${details(info)}<div class="qr-wrap"><canvas id="ticket-qr" aria-label="Demo QR ticket code"></canvas><span class="qr-code">${escape(t.code)}</span><span class="small">Demo only · Not valid at real events</span></div></div><div class="modal-actions"><button class="outline" id="print-ticket">Print / Save PDF</button><button class="primary" id="view-wallet">My tickets</button></div>`);
 drawQR($("ticket-qr"),t.code);$("print-ticket").onclick=()=>window.print();$("view-wallet").onclick=()=>{closeModal();navigate("wallet")};
}
async function loadWallet(){const {tickets}=await api("/api/wallet");state.wallet=tickets;$("wallet-count").textContent=tickets.length;renderWallet()}
async function loadListings(){const {listings}=await api("/api/listings");state.listings=listings;renderMarket()}
function renderWallet(){const el=$("wallet-list");if(!state.wallet.length){el.innerHTML='<div class="empty"><strong>No tickets yet</strong>Choose a match and reserve your first seat.</div>';return}
 el.innerHTML=state.wallet.map(t=>`<article class="tile"><div class="tile-top"><span>${t.eventInfo.date} · ${t.eventInfo.time}</span><span class="status">${t.listing?"Listed":"Owned"}</span></div><h3>${escape(t.eventInfo.title)}</h3><p>${t.details.tierName} · ${t.details.standName} · Gate ${t.details.gate}</p>${details(t.details)}<div class="total">Purchased for <strong>${money(t.price)}</strong></div><div class="button-row"><button class="outline" data-ticket="${t.id}">View QR</button>${t.listing?`<button class="primary" data-cancel-listing="${t.listing.id}">Cancel listing</button>`:`<button class="primary" data-sell="${t.id}">Resell ticket</button>`}</div>${t.listing?`<p class="small">Listed at ${money(t.listing.price)}. QR becomes invalid when another fan buys the ticket.</p>`:""}</article>`).join("");
}
function renderMarket(){const filter=$("market-filter").value,sort=$("market-sort").value;const list=state.listings.filter(l=>!filter||l.event.id===filter);if(sort==="price")list.sort((a,b)=>a.price-b.price);else list.reverse();
 $("market-list").innerHTML=list.length?list.map(l=>`<article class="tile"><div class="tile-top"><span>${l.event.date}</span><span class="status">${l.seller}</span></div><h3>${escape(l.event.title)}</h3><p>${l.seat.tierName} · ${l.seat.standName} · Gate ${l.seat.gate}</p>${details(l.seat)}<div class="total">Resale price <strong>${money(l.price)}</strong></div><button class="primary full" data-resale="${l.id}" ${l.own?"disabled":""}>${l.own?"Your listing":"Buy resale ticket"}</button></article>`).join(""):'<div class="empty"><strong>No matching listings</strong>Try another match or check back later.</div>';
}
function sellTicket(t){modal(`<div class="modal-head"><h2>List your ticket</h2><button data-close aria-label="Close">×</button></div><div class="selected-summary"><strong>${escape(t.eventInfo.title)}</strong><br><span>Block ${t.details.block} · Row ${t.details.row} · Seat ${t.details.seat}</span></div><form id="sell-form"><label for="sell-price">Resale price (USD)</label><input id="sell-price" type="number" min="1" max="500" step="1" required value="${t.price}" style="width:100%;margin-top:8px"><p class="small">This demo transfers ticket ownership and regenerates the entry code when another fan purchases it. No real payouts.</p><div class="modal-actions"><button type="button" class="outline" data-close>Cancel</button><button class="primary" type="submit">Publish listing</button></div></form>`);
 $("sell-form").onsubmit=async e=>{e.preventDefault();if(state.busy)return;state.busy=true;const btn=e.currentTarget.querySelector("[type=submit]");btn.disabled=true;try{await post("/api/listings",{ticketId:t.id,price:Number($("sell-price").value)});await Promise.all([loadWallet(),loadListings()]);closeModal();toast("Ticket listed in marketplace")}catch(e){toast(e.message,true);btn.disabled=false}finally{state.busy=false}};
}
function navigate(page){state.page=page;for(const p of ["arena","market","wallet"]){$(p+"-page").classList.toggle("hidden",page!==p);document.querySelector(`[data-page="${p}"]`).classList.toggle("active",page===p)}if(page==="market")loadListings().catch(e=>toast(e.message,true));if(page==="wallet")loadWallet().catch(e=>toast(e.message,true));window.scrollTo({top:0,behavior:"instant"});}
document.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b||b.disabled)return;const d=b.dataset;
 try{
  if(d.page)navigate(d.page);
  if(d.event)await selectEvent(d.event);
  if(d.tier)setPhase("stand",null,null,null,d.tier);
  if(d.stand)setPhase("block",d.stand,null,null);
  if(d.block)setPhase("seat",state.stand,Number(d.block),null);
  if(d.seat)chooseSeat(d.seat);
  if(d.step!==undefined)goStep(Number(d.step));
  if(d.close!==undefined)closeModal();
  if(d.ticket){const t=state.wallet.find(x=>x.id===d.ticket);if(t)showTicket(t)}
  if(d.sell){const t=state.wallet.find(x=>x.id===d.sell);if(t)sellTicket(t)}
  if(d.cancelListing){b.disabled=true;await api("/api/listings/"+d.cancelListing,{method:"DELETE"});await Promise.all([loadWallet(),loadListings()]);toast("Listing cancelled")}
  if(d.resale){const l=state.listings.find(x=>x.id===d.resale);if(l&&!l.own)checkout(l.seat,l.event,l.price,()=>post("/api/resale",{listingId:l.id}))}
  if(b.id==="buy-seat"){const seat=state.seat,event=state.event;checkout(seatInfo(seat),event,seatInfo(seat).price,()=>post("/api/purchase",{event:event.id,seat}))}
  if(b.id==="toggle-events")$("event-panel").classList.toggle("open");
  if(b.id==="market-wallet")navigate("wallet");
  if(b.id==="wallet-explore")navigate("arena");
  if(b.id==="light-button"){state.night=!state.night;stadium.setNight(state.night);b.textContent=state.night?"☾":"☀";b.setAttribute("aria-label",state.night?"Switch to daylight":"Switch to night")}
  if(b.id==="reset-camera")stadium.reset();
  if(b.id==="zoom-in"||b.id==="zoom-out"){$("stadium").dispatchEvent(new WheelEvent("wheel",{deltaY:b.id==="zoom-in"?-1:1,cancelable:true}))}
 }catch(err){toast(err.message,true);b.disabled=false}
});
document.addEventListener("change",e=>{if(e.target.id==="row-select"){state.row=Number(e.target.value);renderBooking();$("row-select")?.focus();}});
$("market-filter").addEventListener("change",renderMarket);$("market-sort").addEventListener("change",renderMarket);
async function init(){try{stadium=new Stadium($("stadium"),pick)}catch(err){console.warn("WebGL unavailable; using basic arena",err);const old=$("stadium"),fresh=old.cloneNode(false);old.replaceWith(fresh);document.querySelector(".stadium-labels")?.remove();document.querySelector(".roof-toggle")?.remove();const {Stadium:Basic}=await import("/stadium-fallback.js");stadium=new Basic(fresh,pick);stadium.setNight(false);document.querySelector(".live-indicator").textContent="2D VENUE MAP · WEBGL UNAVAILABLE";toast("WebGL is unavailable on this device. Ticket booking is still available via the 2D map.",true);}const data=await api("/api/catalog");state.events=data.events;state.stands=data.stands;$("market-filter").insertAdjacentHTML("beforeend",data.events.map(e=>`<option value="${e.id}">${escape(e.title)}</option>`).join(""));await selectEvent(data.events[0].id);await Promise.all([loadWallet(),loadListings()])}
init().catch(e=>toast("Unable to initialize: "+e.message,true));
