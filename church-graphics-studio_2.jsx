import React, { useState, useRef, useEffect, useCallback } from "react";

const FORMATS = {
  presentationLandscape: { label: "Landscape",   w: 1920, h: 1080 },
  presentationSquare:    { label: "Square",       w: 1080, h: 1080 },
  youtube:               { label: "YouTube",      w: 1920, h: 1080 },
  carousel:              { label: "Carousel",     w: 1080, h: 1440 },
  singlePost:            { label: "Post",         w: 1080, h: 1080 },
  reel:                  { label: "Reel / Story", w: 1080, h: 1920 },
};
const TABS = [
  { key:"presentation", label:"Presentation", formats:["presentationLandscape","presentationSquare"] },
  { key:"youtube",      label:"YouTube",       formats:["youtube"]                                   },
  { key:"social",       label:"Social Media",  formats:["carousel","singlePost","reel"]              },
];
const SYSTEM_FONTS = [
  { label:"Oswald (Bold Condensed)",  value:"Oswald"             },
  { label:"Bebas Neue (Display)",     value:"'Bebas Neue'"       },
  { label:"Montserrat (Modern Sans)", value:"Montserrat"         },
  { label:"Playfair Display (Serif)", value:"'Playfair Display'" },
  { label:"Inter (Clean Sans)",       value:"Inter"              },
];
const DEFAULT_ELEMENTS = [
  { id:"scripture", label:"Scripture",    text:"Jeremiah 29:11",       x:0.07, y:0.60, color:"#D4AF37", size:0.024, font:"Montserrat",       weight:"600", align:"left", visible:true  },
  { id:"title",     label:"Sermon Title", text:"Walking in Purpose",   x:0.07, y:0.75, color:"#FFFFFF", size:0.072, font:"Oswald",            weight:"700", align:"left", visible:true  },
  { id:"subtitle",  label:"Subtitle",     text:"",                     x:0.07, y:0.82, color:"#CCCCCC", size:0.027, font:"Montserrat",       weight:"400", align:"left", visible:true  },
  { id:"speaker",   label:"Speaker",      text:"Pastor David Johnson", x:0.07, y:0.91, color:"#AAAAAA", size:0.022, font:"Montserrat",       weight:"500", align:"left", visible:true  },
  { id:"date",      label:"Date",         text:"",                     x:0.44, y:0.91, color:"#AAAAAA", size:0.022, font:"Montserrat",       weight:"400", align:"left", visible:false },
];

const TV = {
  light: {
    s0:"#EDEDED", s1:"#FFFFFF",
    tp:"#111111", ts:"#444444", tm:"#888888", tsc:"#15803D", ta:"#1D4ED8",
    b:"#DEDEDE",  bs:"#BBBBBB", ba:"#2563EB",
    bga:"#EFF6FF", fa:"#2563EB", oa:"#FFFFFF", r:"6px",
  },
  dark: {
    s0:"#18191C", s1:"#222428",
    tp:"#F0EEE9", ts:"#B8B5AE", tm:"#75726F", tsc:"#4ADE80", ta:"#60A5FA",
    b:"#2E3035",  bs:"#404348", ba:"#60A5FA",
    bga:"#1A2F4A", fa:"#2563EB", oa:"#FFFFFF", r:"6px",
  },
};

const loadImg = (src) => new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=src; });

const mkPlaced = (anchorH, anchorV, size) => ({ mode:"anchored", x:0, y:0, anchorH, anchorV, offsetX:5, offsetY:5, size });

const computePos = (pos, aspect, W, H) => {
  const iw = pos.size * W;
  const ih = iw / Math.max(aspect || 1, 0.05);
  let px, py;
  if (pos.mode === "free") {
    px = pos.x * W; py = pos.y * H;
  } else {
    const ox = (pos.offsetX ?? 5) / 100 * W;
    const oy = (pos.offsetY ?? 5) / 100 * H;
    px = pos.anchorH==="left" ? ox : pos.anchorH==="center" ? (W-iw)/2 : W-iw-ox;
    py = pos.anchorV==="top"  ? oy : H-ih-oy;
  }
  return { px, py, iw, ih };
};

export default function ChurchGraphicsStudio() {
  const [theme,          setTheme]          = useState("dark");
  const [activeTab,      setActiveTab]      = useState("presentation");
  const [activeFormat,   setActiveFormat]   = useState("presentationLandscape");
  const [elements,       setElements]       = useState(DEFAULT_ELEMENTS.map(e=>({...e})));
  const [selectedId,     setSelectedId]     = useState("title");
  const [bgImage,        setBgImage]        = useState(null);
  const [overlayOpacity, setOverlayOpacity] = useState(0.55);
  const [bgColor,        setBgColor]        = useState("#0B1220");
  const [logoImage,      setLogoImage]      = useState(null);
  const [logoAspect,     setLogoAspect]     = useState(3);
  const [logoPlac,       setLogoPlac]       = useState(mkPlaced("right","top",0.13));
  const [extraImage,     setExtraImage]     = useState(null);
  const [extraAspect,    setExtraAspect]    = useState(0.75);
  const [extraPlac,      setExtraPlac]      = useState(mkPlaced("right","top",0.30));
  const [exportFmt,      setExportFmt]      = useState("png");
  const [customFonts,    setCustomFonts]    = useState([]);
  const [fontsReady,     setFontsReady]     = useState(false);

  const canvasRef     = useRef(null);
  const previewRef    = useRef(null);
  const dragRef       = useRef(null);
  const fontInputRef  = useRef(null);
  const bgInputRef    = useRef(null);
  const logoInputRef  = useRef(null);
  const extraInputRef = useRef(null);
  const fmtRef        = useRef(FORMATS["presentationLandscape"]);
  const extraPlacRef  = useRef(extraPlac);
  const extraAspRef   = useRef(extraAspect);
  const logoPlacRef   = useRef(logoPlac);
  const logoAspRef    = useRef(logoAspect);

  const fmt        = FORMATS[activeFormat];
  const currentTab = TABS.find(t=>t.key===activeTab);
  const selectedEl = elements.find(e=>e.id===selectedId);
  const tv         = TV[theme];
  const allFonts   = [...SYSTEM_FONTS, ...customFonts];

  const MAX_W=720, MAX_H=420;
  const pScale  = Math.min(MAX_W/fmt.w, MAX_H/fmt.h);
  const prevW   = fmt.w * pScale;
  const prevH   = fmt.h * pScale;

  // Explicit input styles using live theme values (fixes theme text color)
  const IS = { background:tv.s1, border:`0.5px solid ${tv.b}`, color:tv.tp, borderRadius:tv.r, padding:"6px 10px", fontSize:13, boxSizing:"border-box", outline:"none", width:"100%" };
  const SS = { ...IS, padding:"6px 8px" };

  useEffect(()=>{
    const l=document.createElement("link"); l.rel="stylesheet";
    l.href="https://fonts.googleapis.com/css2?family=Oswald:wght@400;600;700&family=Bebas+Neue&family=Montserrat:wght@400;500;600;700;800&family=Playfair+Display:wght@700;900&family=Inter:wght@400;600;800&display=swap";
    document.head.appendChild(l);
    l.onload=()=>document.fonts.ready.then(()=>setFontsReady(true));
    return ()=>document.head.removeChild(l);
  },[]);

  useEffect(()=>{ fmtRef.current=fmt; },[fmt]);
  useEffect(()=>{ extraPlacRef.current=extraPlac; },[extraPlac]);
  useEffect(()=>{ extraAspRef.current=extraAspect; },[extraAspect]);
  useEffect(()=>{ logoPlacRef.current=logoPlac; },[logoPlac]);
  useEffect(()=>{ logoAspRef.current=logoAspect; },[logoAspect]);

  // ── Canvas draw ────────────────────────────────────────────────────────────
  const draw = useCallback(async ()=>{
    const canvas=canvasRef.current; if(!canvas) return;
    const {w,h}=fmt;
    canvas.width=w; canvas.height=h;
    const ctx=canvas.getContext("2d");

    const rgba=(hex,a)=>{
      const c=hex.replace("#","");
      const n=parseInt(c.length===3?c.split("").map(x=>x+x).join(""):c,16);
      return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
    };
    const wrap=(text,font,maxPx)=>{
      ctx.font=font; const words=text.split(" "); const lines=[]; let line="";
      for(const wd of words){const t=line?`${line} ${wd}`:wd; if(ctx.measureText(t).width>maxPx&&line){lines.push(line);line=wd;}else line=t;}
      if(line)lines.push(line); return lines.slice(0,5);
    };

    ctx.fillStyle=bgColor; ctx.fillRect(0,0,w,h);

    if(bgImage){try{const i=await loadImg(bgImage); const ir=i.width/i.height,cr=w/h; let dw,dh,dx,dy; if(ir>cr){dh=h;dw=h*ir;dx=(w-dw)/2;dy=0;}else{dw=w;dh=w/ir;dx=0;dy=(h-dh)/2;} ctx.drawImage(i,dx,dy,dw,dh);}catch{}}

    const sc=ctx.createLinearGradient(0,0,0,h);
    sc.addColorStop(0,rgba("#000",0)); sc.addColorStop(0.3,rgba("#000",overlayOpacity*0.25)); sc.addColorStop(1,rgba("#000",overlayOpacity));
    ctx.fillStyle=sc; ctx.fillRect(0,0,w,h);

    if(extraImage){try{const ei=await loadImg(extraImage); const asp=ei.width&&ei.height?ei.width/ei.height:extraAspect; const{px,py,iw,ih}=computePos(extraPlac,asp,w,h); ctx.drawImage(ei,px,py,iw,ih);}catch{}}

    elements.forEach(el=>{
      if(!el.visible||!el.text.trim()) return;
      const fs=Math.round(el.size*w), fstr=`${el.weight} ${fs}px ${el.font},sans-serif`;
      const lines=wrap(el.text,fstr,w*(el.align==="center"?.88:.84));
      ctx.font=fstr; ctx.fillStyle=el.color; ctx.textBaseline="alphabetic"; ctx.textAlign=el.align||"left";
      let ax=el.x*w; if(el.align==="center")ax=w/2; if(el.align==="right")ax=w*(1-el.x);
      lines.forEach((l,i)=>ctx.fillText(l,ax,el.y*h+i*fs*1.2));
    });

    if(selectedId){const sel=elements.find(e=>e.id===selectedId);
      if(sel?.visible&&sel.text.trim()){const fs=Math.round(sel.size*w),fstr=`${sel.weight} ${fs}px ${sel.font},sans-serif`;
        const lines=wrap(sel.text,fstr,w*(sel.align==="center"?.88:.84)); ctx.font=fstr;
        const mw=Math.max(...lines.map(l=>ctx.measureText(l).width));
        const bw=mw+w*0.015,bh=lines.length*fs*1.2+fs*0.3;
        let bx=sel.x*w-w*0.007,by=sel.y*h-fs-w*0.007;
        if(sel.align==="center")bx=w/2-bw/2; if(sel.align==="right")bx=w*(1-sel.x)-bw;
        ctx.save(); ctx.strokeStyle="rgba(255,255,255,0.55)"; ctx.lineWidth=Math.max(2,w*0.0018);
        ctx.setLineDash([w*0.009,w*0.005]); ctx.strokeRect(bx,by,bw,bh); ctx.restore();
      }
    }

    if(logoImage){try{const li=await loadImg(logoImage); const asp=li.width&&li.height?li.width/li.height:logoAspect; const{px,py,iw,ih}=computePos(logoPlac,asp,w,h); ctx.drawImage(li,px,py,iw,ih);}catch{}}
  },[fmt,elements,selectedId,bgImage,logoImage,extraImage,extraPlac,logoPlac,overlayOpacity,bgColor,extraAspect,logoAspect,fontsReady]);

  useEffect(()=>{ draw(); },[draw]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const updateEl=(id,key,val)=>setElements(els=>els.map(e=>e.id===id?{...e,[key]:val}:e));

  const handleFontUpload=(e)=>{
    const file=e.target.files?.[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=()=>{ const name="cf_"+file.name.replace(/\.[^.]+$/,"").replace(/\W/g,"_");
      new FontFace(name,reader.result).load().then(f=>{document.fonts.add(f);setCustomFonts(p=>[...p,{label:file.name.replace(/\.[^.]+$/,""),value:name}]);}).catch(console.error);};
    reader.readAsArrayBuffer(file); e.target.value="";
  };

  const handleImgUpload=(e,setter,aspSetter)=>{
    const file=e.target.files?.[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=()=>{ setter(reader.result);
      if(aspSetter){const i=new Image(); i.onload=()=>aspSetter(i.width&&i.height?i.width/i.height:1); i.src=reader.result;}};
    reader.readAsDataURL(file); e.target.value="";
  };

  const resetPositions=()=>setElements(els=>els.map(e=>{const d=DEFAULT_ELEMENTS.find(d=>d.id===e.id);return d?{...e,x:d.x,y:d.y}:e;}));

  // ── Drag ───────────────────────────────────────────────────────────────────
  const startImgDrag=(e,id,placRef,aspRef,setter)=>{
    e.preventDefault();
    const{w,h}=fmtRef.current;
    let sx,sy;
    if(placRef.current.mode==="free"){sx=placRef.current.x;sy=placRef.current.y;}
    else{const{px,py}=computePos(placRef.current,aspRef.current,w,h);sx=px/w;sy=py/h;}
    setter(p=>({...p,mode:"free",x:sx,y:sy}));
    dragRef.current={id,sx:e.clientX,sy:e.clientY,ex:sx,ey:sy};
  };

  const startTextDrag=(e,elId)=>{
    e.preventDefault();
    const el=elements.find(el=>el.id===elId); if(!el) return;
    setSelectedId(elId);
    dragRef.current={id:elId,sx:e.clientX,sy:e.clientY,ex:el.x,ey:el.y};
  };

  useEffect(()=>{
    const onMove=(ev)=>{
      if(!dragRef.current) return;
      const{w,h}=fmtRef.current;
      const rect=previewRef.current?.getBoundingClientRect()??{width:w,height:h};
      const sc=rect.width/w;
      const{id,sx,sy,ex,ey}=dragRef.current;
      const nx=Math.max(0,Math.min(0.96,ex+(ev.clientX-sx)/(w*sc)));
      const ny=Math.max(0,Math.min(0.97,ey+(ev.clientY-sy)/(h*sc)));
      if(id==="extraImg")setExtraPlac(p=>({...p,mode:"free",x:nx,y:ny}));
      else if(id==="logoImg")setLogoPlac(p=>({...p,mode:"free",x:nx,y:ny}));
      else setElements(els=>els.map(el=>el.id===id?{...el,x:nx,y:ny}:el));
    };
    const onUp=()=>{dragRef.current=null;};
    window.addEventListener("mousemove",onMove); window.addEventListener("mouseup",onUp);
    return()=>{window.removeEventListener("mousemove",onMove);window.removeEventListener("mouseup",onUp);};
  },[]);

  const handleDownload=()=>{
    const c=canvasRef.current; if(!c) return;
    const a=document.createElement("a");
    a.download=`sermon-${activeFormat}.${exportFmt}`;
    a.href=c.toDataURL(exportFmt==="jpg"?"image/jpeg":"image/png",0.95); a.click();
  };

  // Overlay handle positions
  const exH = computePos(extraPlac, extraAspect, prevW, prevH);
  const lgH = computePos(logoPlac,  logoAspect,  prevW, prevH);

  return (
    <div style={{ display:"flex",flexDirection:"column",height:"92vh",fontFamily:"Inter,Helvetica,sans-serif",color:tv.tp,background:tv.s0,overflow:"hidden" }}>

      {/* Top bar */}
      <div style={{ display:"flex",alignItems:"center",gap:12,padding:"8px 16px",borderBottom:`0.5px solid ${tv.b}`,flexShrink:0,background:tv.s1 }}>
        <span style={{ fontWeight:600,fontSize:14,color:tv.tp }}>⛪ Church Graphics Studio</span>
        <div style={{ flex:1 }} />
        <span style={{ fontSize:11,color:tv.tm }}>Theme</span>
        <div style={{ display:"flex",background:tv.s0,borderRadius:99,border:`0.5px solid ${tv.b}`,padding:2,gap:2 }}>
          {[["light","☀️ Light"],["dark","🌙 Dark"]].map(([k,l])=>(
            <button key={k} onClick={()=>setTheme(k)} style={{ padding:"4px 12px",borderRadius:99,border:"none",fontSize:12,cursor:"pointer",background:theme===k?tv.fa:"transparent",color:theme===k?tv.oa:tv.ts,fontWeight:theme===k?500:400 }}>{l}</button>
          ))}
        </div>
        <select value={exportFmt} onChange={e=>setExportFmt(e.target.value)} style={{ ...SS,width:"auto" }}>
          <option value="png">PNG</option><option value="jpg">JPG</option>
        </select>
        <button onClick={handleDownload} style={{ display:"flex",alignItems:"center",gap:6,padding:"7px 14px",borderRadius:tv.r,background:tv.fa,color:tv.oa,border:"none",fontSize:13,fontWeight:500,cursor:"pointer" }}>
          ↓ Download {fmt.w}×{fmt.h}
        </button>
      </div>

      <div style={{ display:"flex",flex:1,overflow:"hidden" }}>

        {/* Sidebar */}
        <aside style={{ width:320,borderRight:`0.5px solid ${tv.b}`,overflowY:"auto",padding:16,flexShrink:0,display:"flex",flexDirection:"column",gap:20,background:tv.s1 }}>

          {/* Elements list */}
          <section>
            <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6 }}>
              <SL c={tv.tm}>Text elements</SL>
              <Btn onClick={resetPositions} tv={tv} small>Reset positions</Btn>
            </div>
            <p style={{ fontSize:11,color:tv.tm,marginTop:0,marginBottom:10,lineHeight:1.5 }}>Click to select · drag on canvas to move</p>
            <div style={{ display:"flex",flexDirection:"column",gap:4 }}>
              {elements.map(el=>(
                <div key={el.id} onClick={()=>setSelectedId(el.id)} style={{ display:"flex",alignItems:"center",gap:8,padding:"8px 10px",borderRadius:tv.r,border:selectedId===el.id?`2px solid ${tv.ba}`:`0.5px solid ${tv.b}`,background:selectedId===el.id?tv.bga:tv.s0,cursor:"pointer" }}>
                  <span style={{ width:12,height:12,borderRadius:2,background:el.color,border:`0.5px solid ${tv.bs}`,flexShrink:0 }} />
                  <span style={{ fontSize:13,flex:1,color:tv.tp }}>{el.label}</span>
                  {el.text&&<span style={{ fontSize:11,color:tv.tm,maxWidth:80,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{el.text}</span>}
                  <button onClick={ev=>{ev.stopPropagation();updateEl(el.id,"visible",!el.visible);}} style={{ background:"none",border:"none",padding:0,cursor:"pointer",fontSize:16,lineHeight:1,color:el.visible?tv.ts:tv.tm }}>{el.visible?"👁":"🙈"}</button>
                </div>
              ))}
            </div>
          </section>

          {/* Selected element */}
          {selectedEl&&(
            <section style={{ background:tv.s0,borderRadius:12,padding:14,display:"flex",flexDirection:"column",gap:12 }}>
              <SL c={tv.tm}>{selectedEl.label} properties</SL>
              <div><FL c={tv.tm}>Text content</FL><input value={selectedEl.text} onChange={e=>updateEl(selectedId,"text",e.target.value)} style={IS} placeholder={`Enter ${selectedEl.label.toLowerCase()}…`} /></div>
              <div style={{ display:"grid",gridTemplateColumns:"60px 1fr",gap:10,alignItems:"end" }}>
                <div><FL c={tv.tm}>Color</FL><input type="color" value={selectedEl.color} onChange={e=>updateEl(selectedId,"color",e.target.value)} style={{ width:"100%",height:38,borderRadius:tv.r,border:`0.5px solid ${tv.b}`,padding:2,cursor:"pointer",display:"block" }} /></div>
                <div><FL c={tv.tm}>Size — {Math.round(selectedEl.size*1080)}px at 1080w</FL><input type="range" min={0.012} max={0.14} step={0.002} value={selectedEl.size} onChange={e=>updateEl(selectedId,"size",+e.target.value)} style={{ width:"100%",marginTop:8 }} /></div>
              </div>
              <div><FL c={tv.tm}>Font</FL>
                <select value={selectedEl.font} onChange={e=>updateEl(selectedId,"font",e.target.value)} style={SS}>
                  {customFonts.length>0&&<optgroup label="— Uploaded">{customFonts.map(f=><option key={f.value} value={f.value}>{f.label}</option>)}</optgroup>}
                  <optgroup label="— Google / System">{SYSTEM_FONTS.map(f=><option key={f.value} value={f.value}>{f.label}</option>)}</optgroup>
                </select>
              </div>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
                <div><FL c={tv.tm}>Weight</FL>
                  <select value={selectedEl.weight} onChange={e=>updateEl(selectedId,"weight",e.target.value)} style={SS}>
                    {[["300","Light"],["400","Regular"],["500","Medium"],["600","Semibold"],["700","Bold"],["800","Extrabold"],["900","Black"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div><FL c={tv.tm}>Align</FL>
                  <select value={selectedEl.align||"left"} onChange={e=>updateEl(selectedId,"align",e.target.value)} style={SS}>
                    <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                  </select>
                </div>
              </div>
              <div><FL c={tv.tm}>Position (or drag on canvas)</FL>
                <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
                  <div><FL c={tv.tm}>X — {Math.round(selectedEl.x*100)}%</FL><input type="range" min={0} max={0.96} step={0.01} value={selectedEl.x} onChange={e=>updateEl(selectedId,"x",+e.target.value)} style={{ width:"100%" }} /></div>
                  <div><FL c={tv.tm}>Y — {Math.round(selectedEl.y*100)}%</FL><input type="range" min={0.02} max={0.97} step={0.01} value={selectedEl.y} onChange={e=>updateEl(selectedId,"y",+e.target.value)} style={{ width:"100%" }} /></div>
                </div>
              </div>
            </section>
          )}

          {/* Background */}
          <section>
            <SL c={tv.tm}>Background</SL>
            <div style={{ display:"flex",flexDirection:"column",gap:8,marginTop:10 }}>
              <div><FL c={tv.tm}>Color</FL><input type="color" value={bgColor} onChange={e=>setBgColor(e.target.value)} style={{ width:"100%",height:36,borderRadius:tv.r,border:`0.5px solid ${tv.b}`,padding:2,display:"block" }} /></div>
              <UpRow label="Background photo (JPG/PNG)" hasFile={!!bgImage} tv={tv} onUpload={()=>bgInputRef.current?.click()} onClear={()=>setBgImage(null)} />
              <input ref={bgInputRef} type="file" accept="image/*" style={{ display:"none" }} onChange={e=>handleImgUpload(e,setBgImage,null)} />
              {bgImage&&<div><FL c={tv.tm}>Overlay — {Math.round(overlayOpacity*100)}%</FL><input type="range" min={0} max={0.95} step={0.05} value={overlayOpacity} onChange={e=>setOverlayOpacity(+e.target.value)} style={{ width:"100%" }} /></div>}
            </div>
          </section>

          {/* Placed images */}
          <section>
            <SL c={tv.tm}>Placed images</SL>
            <div style={{ display:"flex",flexDirection:"column",gap:10,marginTop:10 }}>

              {/* Extra photo */}
              <Card tv={tv}>
                <FL c={tv.tm} bold>Speaker / element photo</FL>
                <UpRow label="Upload JPG / PNG" hasFile={!!extraImage} tv={tv} onUpload={()=>extraInputRef.current?.click()} onClear={()=>setExtraImage(null)} />
                <input ref={extraInputRef} type="file" accept="image/jpeg,image/jpg,image/png" style={{ display:"none" }} onChange={e=>handleImgUpload(e,setExtraImage,setExtraAspect)} />
                {extraImage&&<>
                  <div><FL c={tv.tm}>Width — {Math.round(extraPlac.size*100)}% of canvas</FL><input type="range" min={0.05} max={0.75} step={0.01} value={extraPlac.size} onChange={e=>setExtraPlac(p=>({...p,size:+e.target.value}))} style={{ width:"100%" }} /></div>
                  <PlacedControls pos={extraPlac} setPos={setExtraPlac} tv={tv} />
                </>}
              </Card>

              {/* Logo */}
              <Card tv={tv}>
                <FL c={tv.tm} bold>Church logo</FL>
                <UpRow label="Upload PNG / SVG" hasFile={!!logoImage} tv={tv} onUpload={()=>logoInputRef.current?.click()} onClear={()=>setLogoImage(null)} />
                <input ref={logoInputRef} type="file" accept="image/png,image/svg+xml" style={{ display:"none" }} onChange={e=>handleImgUpload(e,setLogoImage,setLogoAspect)} />
                {logoImage&&<>
                  <div><FL c={tv.tm}>Width — {Math.round(logoPlac.size*100)}% of canvas</FL><input type="range" min={0.03} max={0.35} step={0.01} value={logoPlac.size} onChange={e=>setLogoPlac(p=>({...p,size:+e.target.value}))} style={{ width:"100%" }} /></div>
                  <PlacedControls pos={logoPlac} setPos={setLogoPlac} tv={tv} />
                </>}
              </Card>

            </div>
          </section>

          {/* Custom fonts */}
          <section>
            <SL c={tv.tm}>Custom fonts</SL>
            <div style={{ display:"flex",flexDirection:"column",gap:6,marginTop:10 }}>
              <UpRow label="Upload TTF / OTF / WOFF" hasFile={false} tv={tv} onUpload={()=>fontInputRef.current?.click()} onClear={null} />
              <input ref={fontInputRef} type="file" accept=".ttf,.otf,.woff,.woff2" style={{ display:"none" }} onChange={handleFontUpload} />
              {customFonts.length===0
                ?<p style={{ fontSize:11,color:tv.tm,margin:0,lineHeight:1.5 }}>Uploaded fonts appear in the font selector above.</p>
                :customFonts.map(f=><div key={f.value} style={{ display:"flex",alignItems:"center",gap:6,fontSize:12,padding:"6px 10px",background:tv.s0,borderRadius:tv.r,color:tv.ts }}><span>Aa</span><span style={{ flex:1 }}>{f.label}</span><span style={{ fontSize:10,color:tv.tsc }}>loaded</span></div>)
              }
            </div>
          </section>

        </aside>

        {/* Main */}
        <main style={{ flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0 }}>

          {/* Tabs */}
          <div style={{ display:"flex",alignItems:"stretch",borderBottom:`0.5px solid ${tv.b}`,paddingLeft:16,background:tv.s1 }}>
            {TABS.map(tab=>(
              <button key={tab.key} onClick={()=>{setActiveTab(tab.key);setActiveFormat(tab.formats[0]);}} style={{ padding:"11px 16px",fontSize:13,fontWeight:activeTab===tab.key?500:400,color:activeTab===tab.key?tv.tp:tv.tm,background:"none",border:"none",borderBottom:`2px solid ${activeTab===tab.key?tv.fa:"transparent"}`,cursor:"pointer",marginBottom:-1 }}>
                {tab.label}
              </button>
            ))}
          </div>

          {/* Format chips */}
          <div style={{ display:"flex",gap:8,padding:"10px 16px",borderBottom:`0.5px solid ${tv.b}`,background:tv.s1 }}>
            {currentTab.formats.map(fKey=>(
              <button key={fKey} onClick={()=>setActiveFormat(fKey)} style={{ padding:"5px 14px",borderRadius:99,fontSize:12,whiteSpace:"nowrap",border:activeFormat===fKey?`2px solid ${tv.ba}`:`0.5px solid ${tv.b}`,background:activeFormat===fKey?tv.bga:"transparent",color:activeFormat===fKey?tv.ta:tv.ts,cursor:"pointer" }}>
                {FORMATS[fKey].label}<span style={{ marginLeft:5,opacity:0.55,fontSize:11 }}>{FORMATS[fKey].w}×{FORMATS[fKey].h}</span>
              </button>
            ))}
          </div>

          {/* Canvas */}
          <div style={{ flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:24,overflow:"auto",background:tv.s0 }}>
            <div ref={previewRef} style={{ position:"relative",width:prevW,height:prevH,flexShrink:0,borderRadius:3,overflow:"hidden",boxShadow:"0 6px 36px rgba(0,0,0,0.4)" }}>
              <canvas ref={canvasRef} style={{ width:prevW,height:prevH,display:"block" }} />

              {/* Text drag handles */}
              {elements.filter(el=>el.visible&&el.text.trim()).map(el=>{
                const hx=el.align==="center"?prevW/2:el.align==="right"?prevW*(1-el.x):el.x*prevW;
                const hy=el.y*prevH; const isSel=selectedId===el.id;
                return(
                  <div key={el.id} onMouseDown={e=>startTextDrag(e,el.id)} title={`Drag: ${el.label}`}
                    style={{ position:"absolute",left:hx,top:hy,transform:"translate(-3px,-100%) translateY(-4px)",cursor:"grab",pointerEvents:"all",userSelect:"none",display:"flex",alignItems:"center",gap:4,padding:"3px 7px 3px 5px",borderRadius:4,whiteSpace:"nowrap",zIndex:isSel?10:5,background:isSel?"rgba(0,0,0,0.75)":"rgba(0,0,0,0.35)",border:`1px solid ${isSel?"rgba(255,255,255,0.6)":"rgba(255,255,255,0.2)"}` }}>
                    <span style={{ fontSize:11,color:"rgba(255,255,255,0.6)" }}>⠿</span>
                    <span style={{ fontSize:10,color:"rgba(255,255,255,0.9)" }}>{el.label}</span>
                    <span style={{ width:8,height:8,borderRadius:2,background:el.color,flexShrink:0 }} />
                  </div>
                );
              })}

              {/* Extra photo handle */}
              {extraImage&&(
                <div onMouseDown={e=>startImgDrag(e,"extraImg",extraPlacRef,extraAspRef,setExtraPlac)} title="Drag to move photo"
                  style={{ position:"absolute",left:exH.px,top:exH.py,cursor:"grab",pointerEvents:"all",userSelect:"none",display:"flex",alignItems:"center",gap:4,padding:"3px 7px 3px 5px",borderRadius:4,whiteSpace:"nowrap",zIndex:8,background:"rgba(0,0,0,0.65)",border:"1px dashed rgba(255,210,80,0.8)" }}>
                  <span style={{ fontSize:11,color:"rgba(255,210,80,0.9)" }}>⠿</span>
                  <span style={{ fontSize:10,color:"rgba(255,210,80,0.95)" }}>Photo</span>
                </div>
              )}

              {/* Logo handle */}
              {logoImage&&(
                <div onMouseDown={e=>startImgDrag(e,"logoImg",logoPlacRef,logoAspRef,setLogoPlac)} title="Drag to move logo"
                  style={{ position:"absolute",left:lgH.px,top:lgH.py,cursor:"grab",pointerEvents:"all",userSelect:"none",display:"flex",alignItems:"center",gap:4,padding:"3px 7px 3px 5px",borderRadius:4,whiteSpace:"nowrap",zIndex:9,background:"rgba(0,0,0,0.65)",border:"1px dashed rgba(100,200,255,0.8)" }}>
                  <span style={{ fontSize:11,color:"rgba(100,200,255,0.9)" }}>⠿</span>
                  <span style={{ fontSize:10,color:"rgba(100,200,255,0.95)" }}>Logo</span>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

// ── Placed image controls (anchor grid + offsets + free mode) ─────────────────
const ANCHORS = [
  {h:"left",v:"top"},{h:"center",v:"top"},{h:"right",v:"top"},
  {h:"left",v:"bottom"},{h:"center",v:"bottom"},{h:"right",v:"bottom"},
];

function PlacedControls({ pos, setPos, tv }) {
  const isAnchored = pos.mode==="anchored";
  return (
    <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
      {/* Mode toggle */}
      <div style={{ display:"flex",gap:4 }}>
        {[["anchored","⊞ Snap position"],["free","⊹ Free drag"]].map(([m,l])=>(
          <button key={m} onClick={()=>setPos(p=>({...p,mode:m}))} style={{ flex:1,padding:"5px 8px",fontSize:11,borderRadius:tv.r,cursor:"pointer",border:pos.mode===m?`2px solid ${tv.ba}`:`0.5px solid ${tv.b}`,background:pos.mode===m?tv.bga:"transparent",color:pos.mode===m?tv.ta:tv.ts,fontWeight:pos.mode===m?500:400 }}>{l}</button>
        ))}
      </div>

      {isAnchored&&(
        <>
          {/* 3×2 anchor grid */}
          <div>
            <FL c={tv.tm}>Snap to position</FL>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:5 }}>
              {ANCHORS.map(({h,v})=>{
                const isSel=pos.anchorH===h&&pos.anchorV===v;
                const cx=h==="left"?7:h==="center"?15:23, cy=v==="top"?7:23;
                return(
                  <button key={`${h}${v}`} onClick={()=>setPos(p=>({...p,anchorH:h,anchorV:v}))}
                    style={{ padding:"5px",border:`${isSel?2:1}px solid ${isSel?tv.ba:tv.b}`,borderRadius:tv.r,background:isSel?tv.bga:"transparent",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center" }}>
                    <svg viewBox="0 0 30 30" width="26" height="26">
                      <rect x="1.5" y="1.5" width="27" height="27" rx="3" fill="none" stroke={isSel?tv.ba:tv.b} strokeWidth="1.5"/>
                      <circle cx={cx} cy={cy} r="4.5" fill={isSel?tv.fa:tv.tm}/>
                    </svg>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Offset sliders */}
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
            <div>
              <FL c={tv.tm}>{pos.anchorH==="left"?"↔ From left":pos.anchorH==="right"?"↔ From right":"↔ H. offset"} — {pos.offsetX}%</FL>
              <input type="range" min={0} max={45} step={1} value={pos.offsetX} onChange={e=>setPos(p=>({...p,offsetX:+e.target.value}))} style={{ width:"100%" }} />
            </div>
            <div>
              <FL c={tv.tm}>{pos.anchorV==="top"?"↕ From top":"↕ From bottom"} — {pos.offsetY}%</FL>
              <input type="range" min={0} max={45} step={1} value={pos.offsetY} onChange={e=>setPos(p=>({...p,offsetY:+e.target.value}))} style={{ width:"100%" }} />
            </div>
          </div>
        </>
      )}

      {!isAnchored&&(
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
          <div><FL c={tv.tm}>X — {Math.round(pos.x*100)}%</FL><input type="range" min={0} max={0.95} step={0.01} value={pos.x} onChange={e=>setPos(p=>({...p,x:+e.target.value}))} style={{ width:"100%" }} /></div>
          <div><FL c={tv.tm}>Y — {Math.round(pos.y*100)}%</FL><input type="range" min={0} max={0.95} step={0.01} value={pos.y} onChange={e=>setPos(p=>({...p,y:+e.target.value}))} style={{ width:"100%" }} /></div>
        </div>
      )}
    </div>
  );
}

// ── Tiny helpers ──────────────────────────────────────────────────────────────
function SL({children,c}){ return <div style={{ fontSize:10,fontWeight:500,color:c,textTransform:"uppercase",letterSpacing:"0.08em" }}>{children}</div>; }
function FL({children,c}){ return <div style={{ fontSize:11,color:c,marginBottom:4 }}>{children}</div>; }
function Card({children,tv}){ return <div style={{ background:tv.s0,borderRadius:tv.r,padding:"10px 12px",display:"flex",flexDirection:"column",gap:8 }}>{children}</div>; }
function Btn({children,onClick,tv,small}){ return <button onClick={onClick} style={{ fontSize:small?11:13,padding:small?"2px 8px":"7px 14px",borderRadius:tv.r,border:`0.5px solid ${tv.b}`,background:"transparent",color:tv.tm,cursor:"pointer" }}>{children}</button>; }
function UpRow({label,hasFile,onUpload,onClear,tv}){
  return(
    <div style={{ display:"flex",alignItems:"center",gap:8,padding:"8px 10px",border:`0.5px solid ${tv.b}`,borderRadius:tv.r }}>
      <span style={{ fontSize:14,color:tv.tm }}>↑</span>
      <span style={{ fontSize:12,color:tv.ts,flex:1 }}>{label}</span>
      {hasFile&&<span style={{ fontSize:12,color:tv.tsc }}>✓</span>}
      <button onClick={onUpload} style={{ fontSize:11,padding:"3px 8px",borderRadius:tv.r,border:`0.5px solid ${tv.b}`,background:"transparent",color:tv.ts,cursor:"pointer" }}>{hasFile?"Replace":"Upload"}</button>
      {hasFile&&onClear&&<button onClick={onClear} style={{ fontSize:11,padding:"3px 6px",borderRadius:tv.r,border:`0.5px solid ${tv.b}`,background:"transparent",color:tv.tm,cursor:"pointer" }}>✕</button>}
    </div>
  );
}
