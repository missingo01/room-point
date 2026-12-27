import {syntheticImage} from "./media-fixtures.mjs";
const ascii=s=>new TextEncoder().encode(s);
export function concat(...parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;}
function crc32(bytes){let c=0xffffffff;for(const x of bytes){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function pngChunk(type,data){const out=new Uint8Array(data.length+12),v=new DataView(out.buffer);v.setUint32(0,data.length);out.set(ascii(type),4);out.set(data,8);v.setUint32(out.length-4,crc32(out.subarray(4,out.length-4)));return out;}
export function animatedPng(){
  const raw=syntheticImage("png"),view=new DataView(raw.buffer),idats=[];let ihdr;
  for(let at=8;at<raw.length;){const n=view.getUint32(at),kind=new TextDecoder().decode(raw.subarray(at+4,at+8)),data=raw.slice(at+8,at+8+n);
    if(kind==="IHDR")ihdr=data;if(kind==="IDAT")idats.push(data);at+=12+n;}
  const control=new Uint8Array(8);new DataView(control.buffer).setUint32(0,2);
  const frame=seq=>{const d=new Uint8Array(26),v=new DataView(d.buffer);v.setUint32(0,seq);v.setUint32(4,640);v.setUint32(8,480);v.setUint16(20,1);v.setUint16(22,10);return d;};
  const second=concat(new Uint8Array(4),...idats);new DataView(second.buffer).setUint32(0,2);
  return concat(raw.slice(0,8),pngChunk("IHDR",ihdr),pngChunk("acTL",control),pngChunk("fcTL",frame(0)),
    ...idats.map(d=>pngChunk("IDAT",d)),pngChunk("fcTL",frame(1)),pngChunk("fdAT",second),pngChunk("IEND",new Uint8Array()));
}
function webpChunk(type,data){const out=new Uint8Array(8+data.length+(data.length&1));out.set(ascii(type));new DataView(out.buffer).setUint32(4,data.length,true);out.set(data,8);return out;}
export function animatedWebp(){
  const raw=syntheticImage("webp"),view=new DataView(raw.buffer),chunks=[];
  for(let at=12;at<raw.length;){const n=view.getUint32(at+4,true),kind=new TextDecoder().decode(raw.subarray(at,at+4));
    if(["VP8 ","VP8L","ALPH"].includes(kind))chunks.push(raw.slice(at,at+8+n+(n&1)));at+=8+n+(n&1);}
  const u24=(d,at,n)=>{d[at]=n&255;d[at+1]=(n>>>8)&255;d[at+2]=(n>>>16)&255;};
  const x=new Uint8Array(10);x[0]=2;u24(x,4,639);u24(x,7,479);
  const f=new Uint8Array(16);u24(f,6,639);u24(f,9,479);u24(f,12,100);
  const frame=webpChunk("ANMF",concat(f,...chunks)),body=concat(ascii("WEBP"),webpChunk("VP8X",x),webpChunk("ANIM",new Uint8Array(6)),frame,frame);
  const head=new Uint8Array(8);head.set(ascii("RIFF"));new DataView(head.buffer).setUint32(4,body.length,true);return concat(head,body);
}
