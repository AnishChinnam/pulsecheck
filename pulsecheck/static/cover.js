// The artwork is isolated from the app so the first action works without a framework.
(() => {
 const base=new URL(".",document.currentScript.src);
 const type=new FontFace("CoverDisplay","url("+new URL("display.ttf",base)+")");
 document.fonts.add(type);
 type.load().catch(()=>{ /* system fallback keeps the title visible offline */ });
 customElements.define("project-cover",class extends HTMLElement {
  connectedCallback(){
   if(this.shadowRoot)return;
   const root=this.attachShadow({mode:'open'});
   root.innerHTML=`<style>
    :host{display:block;isolation:isolate;position:relative;z-index:40;background:#021627;color:#e1fff5;overflow:hidden;font:500 16px/1.4 system-ui,sans-serif}
    *{box-sizing:border-box}
    section{height:100vh;height:100svh;min-height:480px;position:relative;overflow:hidden}
    .frame,.art,.beam,.front,.photo{position:absolute;inset:0;pointer-events:none}
    .frame{overflow:hidden}
    .title{position:absolute;inset:10% 0 auto;text-align:center;letter-spacing:-.052em;font-family:CoverDisplay,Georgia,serif;font-weight:400;line-height:.98;white-space:nowrap;margin:0}

    .actions{display:flex;align-items:center;gap:clamp(14px,2vw,36px)}
    .shortcut{font:500 15px/1.25 system-ui,sans-serif;color:inherit;white-space:nowrap;text-decoration:none;position:relative;padding:12px 0}
    .shortcut:after{content:'';position:absolute;bottom:6px;left:0;right:0;height:1px;background:currentColor;transform-origin:left;transform:scaleX(.28)}
    .shortcut:focus-visible:after{transform:scaleX(1)}
    .foot button{box-shadow:0 4px 20px #040e1814}
    @media(prefers-reduced-motion:no-preference){.shortcut:after{transition:transform .32s ease}}
    @media(max-width:820px){.foot{flex-direction:column;gap:14px}.foot p{text-align:center}}
    @media(max-width:450px){.shortcut{font-size:13px}.foot button{gap:9px;padding:13px 15px;font-size:14px}.actions{gap:16px}}
    @media(max-width:359px){.actions{gap:10px}.foot button{font-size:13px;padding:10px 11px}.shortcut{font-size:12px}}
    .beam{background:linear-gradient(108deg,transparent 26%,#fff3da0a 40%,#fff9df52 50%,#fff8e00a 58%,transparent 72%);transform:translateX(-120%);z-index:3}
    .foot{position:absolute;inset:auto 5% max(5%,env(safe-area-inset-bottom)) 5%;display:flex;align-items:center;justify-content:space-between;gap:18px;z-index:4}
    .foot p{margin:0;text-align:left;font:450 clamp(16px,1.45vw,23px)/1.35 system-ui,sans-serif;max-width:32ch;text-wrap:balance}
    button{background:#e1fff5;color:#021627;border:none;border-radius:60px;cursor:pointer;display:inline-flex;align-items:center;gap:24px;padding:16px 23px;font:600 15px/1.2 system-ui,sans-serif;white-space:nowrap}
    button span{font-size:20px;font-weight:400}
    button:focus-visible{outline:3px solid #e1fff5;outline-offset:5px}
    .frame:after{content:"";position:absolute;inset:60% 0 0;background:linear-gradient(transparent,#021627 99%);pointer-events:none}
    @media(max-width:650px){.foot{flex-direction:column;gap:20px;bottom:6%}.foot p{text-align:center}.title{top:18%}button{padding:14px 20px}}
    @media(prefers-reduced-motion:no-preference){
      .beam{animation:cross 1.85s .3s cubic-bezier(.32,.1,.32,1) both}
      .title{animation:rise 1.1s cubic-bezier(.19,.82,.26,1) backwards}
      .foot{animation:rise .85s .22s cubic-bezier(.19,.82,.26,1) backwards}
      button span{transition:transform .3s}

      @keyframes cross{from{transform:translateX(-115%)}to{transform:translateX(115%)}}
      @keyframes rise{from{opacity:0;transform:translateY(30px)}}
      @supports(animation-timeline:view()){
        .frame{animation:drift linear both;animation-timeline:view();animation-range:exit 0% exit 100%}
        @keyframes drift{to{transform:translateY(7%)}}
      }
    }

    .photo,.front{background:url("${new URL('skyline.jpg',base)}") center/100% 100% no-repeat;inset:auto;width:max(128vw,231svh);aspect-ratio:3;top:24%;left:67%;transform:translateX(-69.45%)}
    .photo{mask-image:linear-gradient(transparent,#000 32%)}
    .front{clip-path:polygon(0 55%,43% 50%,47% 43%,54% 42%,59% 35%,61% 31%,64% 31%,64% 38%,68% 36%,68.5% 24%,69.4% 1%,70.1% 24%,70.7% 40%,75% 35%,80% 42%,85% 28%,96% 27%,100% 20%,100% 100%,0 100%)}
    .title{font-size:min(21.6vw,39svh);top:5%;text-transform:uppercase;letter-spacing:-.03em}
    .front{mask-image:linear-gradient(90deg,transparent 58%,black 68%,black 71%,transparent 80%)}
    .signal{position:absolute;left:67%;top:25.4%;width:10px;height:10px;translate:-50% -50%;border-radius:50%;background:#bdfff3;box-shadow:0 0 15px 6px #00ffdf,0 0 62px 25px #00ffd955}
    @media(prefers-reduced-motion:no-preference){.signal{animation:beacon 1.6s ease-in-out infinite}@keyframes beacon{50%{opacity:.4;transform:scale(.7)}}}
    @media(max-width:750px){.title{white-space:normal;font-size:min(35vw,18svh);top:8%;line-height:.83}.title span{display:block}.photo,.front{top:calc(8% + min(46vw,24svh));left:70%}.signal{left:70%;top:calc(9.5% + min(46vw,24svh))}}


    .mast,.facts{position:absolute;left:5%;right:5%;display:flex;align-items:center;justify-content:space-between;z-index:5;font:500 clamp(13px,1.05vw,17px)/1.2 system-ui,sans-serif;letter-spacing:-.018em}
    .mast{top:max(1.6%,env(safe-area-inset-top))}
    .mast span,.mast a{display:inline-flex;align-items:center;gap:10px}
    .mast a{color:inherit;text-decoration:none;min-height:42px}
    .mast svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round}
    .mast a svg{width:17px;height:17px}
    .facts{bottom:max(3%,env(safe-area-inset-bottom));padding-top:clamp(12px,2svh,24px);border-top:1px solid color-mix(in srgb,currentColor 32%,transparent)}
    .facts span{display:inline-flex;gap:10px;align-items:center}
    .facts svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}
    .foot{bottom:12%;gap:20px}
    .foot p{font:500 clamp(22px,2.5vw,50px)/1.09 system-ui,sans-serif;letter-spacing:-.045em;max-width:26ch;text-wrap:balance}
    .foot button{border-radius:9px;position:relative;overflow:hidden;padding:17px 23px}
    .foot button:before{content:'';position:absolute;inset:0;background:linear-gradient(110deg,transparent 20%,#fff7,transparent 75%);transform:translateX(-110%)}
    .foot .shortcut{font-size:15px}
    .mast a,.actions :is(button,a){min-height:44px;box-sizing:border-box}
    .actions a{display:inline-flex;align-items:center}
    .mast:focus-within,.foot:focus-within{animation:none}
    :is(a,button):focus-visible{outline:3px solid currentColor;outline-offset:3px;box-shadow:0 0 0 4px #fff,0 0 0 6px #111;transition:none}
    .shortcut:focus-visible:after{transition:none}
    section:after{content:"";position:absolute;inset:49% 0 0;background:linear-gradient(transparent,#021727 84%);pointer-events:none}
    @media(prefers-reduced-motion:no-preference){
      .mast{animation:rise .65s ease-out backwards}
      .facts span{animation:rise .7s .38s cubic-bezier(.2,.75,.2,1) backwards}
      .facts span:nth-child(2){animation-delay:.48s}
      .facts span:nth-child(3){animation-delay:.58s}
      @media(hover:hover) and (pointer:fine){
        .shortcut:hover:after{transform:scaleX(1)}
        button:hover span{transform:translateY(3px)}
        .foot button:hover:before{transform:translateX(110%);transition:transform .38s}
      .mast a svg{transition:transform .2s}
      .mast a:hover svg{transform:translate(2px,-2px)}
      }
    }
    @media(max-width:820px){
      .mast{top:max(6px,env(safe-area-inset-top));font-size:13px}
      .mast svg{width:21px}
      .foot{bottom:13%;gap:15px}
      .foot p{font-size:clamp(20px,5.6vw,27px);max-width:27ch}
      .facts{font-size:clamp(11px,3.1vw,14px);gap:10px;text-align:center;align-items:start}
      .facts span{flex:1;flex-direction:column;gap:5px;text-wrap:balance}
      .facts svg{width:16px;height:16px}
      .foot button{padding:14px 15px;font-size:14px}
      .foot .shortcut{font-size:13px}
    }
    @media(max-height:700px) and (max-width:820px){.facts svg{display:none}.facts{padding-top:9px}.foot p{font-size:18px}.foot{gap:10px}}
    @media(max-height:570px){.facts{display:none}.foot{bottom:5%}.mast{top:0}.foot p{font-size:18px}}
    @media(max-width:360px){.foot button{padding:13px 10px;font-size:13px}.actions{gap:10px}}
@media(min-width:751px){.title{top:7%;font-size:min(20vw,36svh)}}@media(prefers-reduced-motion:no-preference){
    .actions button{transition:translate 140ms ease-out,scale 150ms ease-out,background-color 160ms}
    .actions button:active{scale:.97;transition-duration:150ms}
   }
    .sweep{position:absolute;inset:56% 0 auto;width:100%;height:16%;pointer-events:none;color:#92ffef;opacity:.88}
    .sweep path{fill:none;stroke:currentColor;stroke-width:1.6;vector-effect:non-scaling-stroke}
    .facts:before{content:"";position:absolute;inset:-1px 0 auto;height:2px;background:linear-gradient(90deg,#79ffe1,transparent);transform-origin:left}
    @media(prefers-reduced-motion:no-preference){
      .beam{display:none}
      .sweep path{stroke-dasharray:1;animation:scan 1.65s .18s ease-in-out backwards}
      .facts:before{animation:readout 1.65s .18s ease-in-out backwards}
      @keyframes scan{from{stroke-dashoffset:1}}
      @keyframes readout{from{scale:0 1}}
    }
    @media(max-width:820px){.sweep{top:51%;height:12%}}
    @media(max-height:600px){.sweep{display:none}}
</style><section aria-label="PulseCheck"><div class="frame"><div class="photo"></div><div class="title" role="heading" aria-level="1">PulseCheck</div><div class="front"></div><div class="signal"></div></div>
   <div class="mast"><span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M1 13h5l4-10 4 18 4-12 2 4h3"/></svg>Service monitoring</span><a href="https://github.com/AnishChinnam/pulsecheck" target="_blank" rel="noopener">Source code<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></svg></a></div><div class="beam"></div><div class="foot"><p>Simulate an outage. Watch checkout recover.</p><div class="actions"><button type="button">Open dashboard <span aria-hidden="true">↓</span></button><a class="shortcut" href="#history">Check history ↗</a></div></div><div class="facts"><span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 3h18v7H3zm0 11h18v7H3zM6 6.5h1M6 17.5h1"/></svg>3 demo services</span><span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M1 13h5l4-10 4 18 4-12 2 4h3"/></svg>5-minute intervals</span><span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6m2-3v5l3 2"/></svg>24-hour replay</span></div><svg aria-hidden="true" class="sweep" viewBox="0 0 1200 120" preserveAspectRatio="none"><path pathLength="1" d="M0 68H175l9 -5 10 5h66l8 -10 8 10h384l19 -3 9 -10 12 13h33l12 -27 17 66 22 -99 17 73 13 -26 12 13h36l12 -6 14 6H1200"/></svg></section>`;
   const button=root.querySelector('button');
   const go=(e)=>{
    const target=document.querySelector(this.getAttribute('target')||'.shell');
    if(!target)return;
    target.tabIndex=-1;
    target.focus({preventScroll:true});
    target.scrollIntoView({behavior:e.detail===0||matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'});
   };
   button.onclick=go;
   root.querySelector('.shortcut').onclick=e=>{
     e.preventDefault();
     const el=document.querySelector('#history');
     el.tabIndex=-1;el.focus({preventScroll:true});
     el.scrollIntoView({behavior:e.detail===0||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   };
   import(new URL("entrance.js",base).href).then(({mount})=>{
     if(this.isConnected)this.release=mount(this);
   }).catch(()=>{ /* The static cover and native jump remain usable offline. */ });

   root.querySelector('.title').innerHTML="Pulse<span>Check</span>";
  }
  disconnectedCallback(){this.release?.()}
 });
})();
