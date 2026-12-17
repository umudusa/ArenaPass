export const events = [
  {id:"baku-derby", title:"Baku City vs Caspian Athletic", home:"Baku City", away:"Caspian Athletic", homeCode:"BC", awayCode:"CA", homeColor:"#d6f563", awayColor:"#74a9ff", type:"Football", date:"SAT, 20 MAR 2027", time:"19:30", venue:"Araz Horizon Arena", city:"Nakhchivan, Azerbaijan", from:15},
  {id:"capital-cup", title:"Capital United vs Highland FC", home:"Capital United", away:"Highland FC", homeCode:"CU", awayCode:"HF", homeColor:"#ffb96b", awayColor:"#bc9aff", type:"Football", date:"SUN, 28 MAR 2027", time:"18:00", venue:"Araz Horizon Arena", city:"Nakhchivan, Azerbaijan", from:15},
  {id:"spring-final", title:"Spring Cup Final", home:"North Stars", away:"Harbor FC", homeCode:"NS", awayCode:"HF", homeColor:"#80caff", awayColor:"#f8ca7c", type:"Football", date:"SAT, 10 APR 2027", time:"20:00", venue:"Araz Horizon Arena", city:"Nakhchivan, Azerbaijan", from:15}
];
export const stands = [
  {id:"N",name:"North End",price:25,gate:"N",color:"#65c5a7",blocks:3,kind:"stand",description:"Behind the goal • Home atmosphere"},
  {id:"E",name:"East Grandstand",price:55,gate:"E",color:"#80aafb",blocks:3,kind:"stand",description:"Touchline • Excellent full-pitch view"},
  {id:"S",name:"South End",price:30,gate:"S",color:"#e7b56d",blocks:3,kind:"stand",description:"Behind the goal • Great value"},
  {id:"W",name:"West Premium",price:85,gate:"W",color:"#c3a3ff",blocks:3,kind:"stand",description:"Touchline • Central premium view"},
  {id:"NE",name:"North-East Corner",shortName:"NE Corner",price:35,gate:"NE",color:"#76d8d9",blocks:2,kind:"corner",description:"Diagonal view • North & East"},
  {id:"SE",name:"South-East Corner",shortName:"SE Corner",price:35,gate:"SE",color:"#f1ce72",blocks:2,kind:"corner",description:"Diagonal view • South & East"},
  {id:"SW",name:"South-West Corner",shortName:"SW Corner",price:40,gate:"SW",color:"#f2a9a4",blocks:2,kind:"corner",description:"Diagonal view • South & West"},
  {id:"NW",name:"North-West Corner",shortName:"NW Corner",price:40,gate:"NW",color:"#b5b2fb",blocks:2,kind:"corner",description:"Diagonal view • North & West"}
];
// One geometry/inventory contract, shared by the 3D renderer, seat map and server.
// Dimensions are in metres. Every modeled physical seat has exactly one ticket ID.
export const geometry={radius:9,lowerRows:18,upperRows:15,lowerStep:.84,upperStep:.84,lowerRise:.43,upperRise:.61,aisleGap:1.55,seatSpacing:.55,cornerGap:2.6,upperOffset:18*.84+4.3,upperY:18*.43+3.15};
export const tiers=[{id:"lower",name:"Lower tier",prefix:"L",rows:geometry.lowerRows},{id:"upper",name:"Upper tier",prefix:"U",rows:geometry.upperRows}];
const standMap=new Map(stands.map(s=>[s.id,s]));
export const formatUSD=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(n);
export function tierName(tier){return tier==="upper"?"Upper tier":"Lower tier";}
export function blockLabel(stand,block,tier="lower"){return (tier==="upper"?"U":"L")+"-"+stand+block;}
export function blockPrice(stand,block,tier="lower"){
 const s=standMap.get(stand);if(!s)return null;
 return tier==="upper"?Math.max(15,s.price-15)+(block===2?5:0):s.price+(block===2?10:0);
}
export function straightHalf(stand){const span=stand==="N"||stand==="S"?60:98;return Math.floor((span/3-geometry.aisleGap)/geometry.seatSpacing/2);}
export function cornerTotal(row,tier){const upper=tier==="upper",radius=geometry.radius+(upper?geometry.upperOffset:0)+(row-.5)*(upper?geometry.upperStep:geometry.lowerStep);return Math.floor((Math.PI/2*radius-geometry.cornerGap)/geometry.seatSpacing);}
export function seatCount(stand,block,row,tier="lower"){
 const s=standMap.get(stand),level=tiers.find(t=>t.id===tier);if(!s||!level||!Number.isInteger(block)||block<1||block>s.blocks||!Number.isInteger(row)||row<1||row>level.rows)return 0;
 if(s.kind==="stand")return straightHalf(stand)*2;
 const total=cornerTotal(row,tier),half=Math.floor(total/2);return block===1?half:total-half;
}
export function blockSeatCount(stand,block,tier="lower"){const t=tiers.find(x=>x.id===tier);if(!t)return 0;let n=0;for(let r=1;r<=t.rows;r++)n+=seatCount(stand,block,r,tier);return n;}
export function seatId(stand,block,row,seat,tier="lower"){return `${tier==="upper"?"U":"L"}${stand}${block}-${row}-${seat}`;}
export function seatInfo(id){
 const m=/^([LU])(NE|SE|SW|NW|[NESW])([1-3])-([1-9]|1[0-8])-([1-9][0-9]?)$/.exec(id||"");
 if(!m)return null;
 const tier=m[1]==="U"?"upper":"lower",stand=standMap.get(m[2]),block=Number(m[3]),row=Number(m[4]),seat=Number(m[5]);
 if(!stand||seat>seatCount(stand.id,block,row,tier))return null;
 return {id,tier,tierName:tierName(tier),stand:stand.id,standName:stand.name,block:blockLabel(stand.id,block,tier),blockNumber:block,row,seat,gate:stand.gate,price:blockPrice(stand.id,block,tier),currency:"USD"};
}
let cached;
export function allSeats(){
 if(cached)return cached;
 const seats=[];
 for(const t of tiers)for(const s of stands)for(let b=1;b<=s.blocks;b++)for(let r=1;r<=t.rows;r++)for(let n=1;n<=seatCount(s.id,b,r,t.id);n++)seats.push(seatInfo(seatId(s.id,b,r,n,t.id)));
 return cached=seats;
}
