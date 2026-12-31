"use client";

import { useEffect, useRef, useState } from "react";
import { ranges, services, shelves, symbols } from "./maker-data";
import "./maker.css";

type Pick = {id: string; name: string; badge: string; category: string; inStock: boolean};
export type PublicOffer = { code: string; terms: string; starts: number; ends: number };
const groups = [
  /fragrance|attar|perfume bases/i, /diffuser|car freshener/i, /candle wax|wick|candle jar/i,
  /soap bases/i, /mou?ld/i, /skincare|haircare|scrub/i, /actives|hydrosol|butters|essential oil/i,
  /bottles|packaging|mailers|tins|gift bags/i, /equipment|pouring tools/i
];

function Icon({name}:{name:string}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d={symbols[name]}/>
  </svg>;
}

function Promotion({offer, pick}:{offer?:PublicOffer|null;pick?:Pick}) {
  const [active,setActive] = useState(false);
  const [expanded,setExpanded] = useState(false);
  useEffect(()=>{
    if(!offer) return;
    let timer:ReturnType<typeof setTimeout>;
    function update(){
      if(!offer) return;
      clearTimeout(timer);
      const now=Date.now();
      setActive(now>=offer.starts && now<offer.ends);
      const next=now<offer.starts?offer.starts:offer.ends;
      if(next>now) timer=setTimeout(update,Math.min(next-now,2147483647));
    }
    update();
    document.addEventListener("visibilitychange",update);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",update)};
  },[offer]);
  if(offer && active) return <>
    <button className="mk-flag" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      <Icon name="star"/><span>Flash sale · {offer.code}</span>
    </button>
    {expanded && <div className="mk-offer" role="region" aria-label="Offer details">
      <strong>Use {offer.code} at checkout</strong><p>{offer.terms}</p>
      <p>Ends {new Date(offer.ends).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST. Eligibility checked at checkout.</p>
      <button type="button" onClick={()=>setExpanded(false)}>Close</button>
    </div>}
  </>;
  const label=pick?.name.split(/\s*[(|]| Fragrance Oil/i)[0].trim();
  return <a className="mk-flag" href={pick?"/products/"+encodeURIComponent(pick.id):"#bestsellers"}>
    <Icon name="star"/><span>{pick?"Bestseller · "+label:"Bestsellers"}</span>
  </a>;
}

export default function MakerNavigator({items=[],offer}:{items?:Pick[];offer?:PublicOffer|null}) {
  const [index,setIndex]=useState(0);
  const [previous,setPrevious]=useState<number|null>(null);
  const [playing,setPlaying]=useState(false);
  const [hover,setHover]=useState(false);
  const [visible,setVisible]=useState(true);
  const stage=useRef<HTMLDivElement>(null);
  const start=useRef<[number,number]|null>(null);
  const range=ranges[index];
  const pick=items.find(p=>p.inStock && p.badge==="Best Seller" && groups[index].test(p.category));
  const running=playing && visible && !hover;

  useEffect(()=>{
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const stop=()=>{if(motion.matches)setPlaying(false)};
    motion.addEventListener("change",stop);
    let inView=true;
    const update=()=>setVisible(inView && !document.hidden);
    const observer=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;update()});
    if(stage.current)observer.observe(stage.current);
    document.addEventListener("visibilitychange",update);
    return ()=>{
      observer.disconnect();
      motion.removeEventListener("change",stop);
      document.removeEventListener("visibilitychange",update);
    };
  },[]);
  useEffect(()=>{
    if(!running)return;
    const timer=setTimeout(()=>{
      setPrevious(index);
      setIndex((index+1)%ranges.length);
    },3000);
    return ()=>clearTimeout(timer);
  },[running,index]);
  function choose(i:number,reveal=false){
    setPlaying(false);
    setPrevious(index);
    setIndex((i+ranges.length)%ranges.length);
    const el=stage.current;
    if(reveal && el && innerWidth<=760 && el.getBoundingClientRect().top<90)
      el.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  return <div className="mk">
    <section className="mk-wrap mk-hero" aria-label="Catalogue navigator">
      <div className="mk-left">
        <div className="mk-intro">
          <p className="mk-kicker">Wholesale supplies for makers</p>
          <h1>What are you <em>making today?</em></h1>
        </div>
        <div className="mk-grid">
          {ranges.map((r,i)=><button type="button" key={r.name} aria-pressed={index===i}
            onClick={()=>choose(i,true)}><Icon name={r.name}/>{r.name}<Icon name="next"/></button>)}
          <a href="/shop"><Icon name="grid"/>Full catalogue<Icon name="next"/></a>
        </div>
      </div>
      <div className="mk-stage" ref={stage} role="region" aria-label="Featured supplies" aria-roledescription="carousel"
        data-playing={running} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
        onFocus={e=>{if(!e.target.closest(".mk-toggle"))setPlaying(false)}}
        onTouchStart={e=>{start.current=[e.touches[0].clientX,e.touches[0].clientY]}}
        onTouchEnd={e=>{
          if(!start.current)return;
          const dx=e.changedTouches[0].clientX-start.current[0],dy=e.changedTouches[0].clientY-start.current[1];
          start.current=null;
          if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy))choose(index+(dx<0?1:-1));
        }}>
        {ranges.map((r,i)=><div className="mk-picture" key={r.image} data-on={i===index}>
          {(index===i || previous===i) && <img src={"/maker/"+r.image+".webp"} alt="" fetchPriority={i===0?"high":"auto"}/>}
        </div>)}
        <Promotion offer={offer} pick={pick}/>
        <button className="mk-toggle" type="button" aria-label={playing?"Pause showcase":"Play showcase"}
          onClick={()=>{setHover(false);setPlaying(!playing)}}><Icon name={playing?"pause":"play"}/></button>
        <div className="mk-body">
          <div aria-live={running?"off":"polite"} aria-atomic="true">
            <h2 className="mk-title">{range.title}</h2>
            <div className="mk-subs">{range.links.map(([name,url])=><a key={name} href={url}>{name}</a>)}</div>
          </div>
          <div className="mk-bottom">
            <a className="mk-action" href={range.url}>{range.action}</a>
            <div className="mk-controls">
              <div className="mk-index">{ranges.map((r,i)=><button type="button" key={r.name} aria-label={"Show "+r.name}
                aria-current={index===i?"true":undefined} onClick={()=>choose(i)}/>)}</div>
              <button type="button" aria-label="Previous category" onClick={()=>choose(index-1)}><Icon name="prev"/></button>
              <button type="button" aria-label="Next category" onClick={()=>choose(index+1)}><Icon name="next"/></button>
            </div>
          </div>
        </div>
      </div>
    </section>
    <div className="mk-services"><div className="mk-wrap">
      {services.map(([icon,name,detail,url])=><a key={name} href={url}><Icon name={icon}/><span><b>{name}</b><small>{detail}</small></span></a>)}
    </div></div>
    <section className="mk-shelf"><div className="mk-wrap">
      <div className="mk-heading"><h2>Shop by category</h2><a href="/shop">View catalogue</a></div>
      <div className="mk-items">{shelves.map(([name,i,url])=><a key={name} href={url}>
        <span><img loading="lazy" src={"/maker/supply"+i+".webp"} alt=""/></span>{name}
      </a>)}</div>
    </div></section>
  </div>;
}
