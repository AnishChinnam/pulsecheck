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
    .shortcut:hover:after,.shortcut:focus-visible:after{transform:scaleX(1)}
    .foot button{box-shadow:0 4px 20px #040e1814}
    @media(prefers-reduced-motion:no-preference){.shortcut:after{transition:transform .32s ease}.foot button{transition:transform .3s}.foot button:hover{transform:translateY(-3px)}}
    @media(max-width:820px){.foot{flex-direction:column;gap:14px}.foot p{text-align:center}}
    @media(max-width:450px){.shortcut{font-size:13px}.foot button{gap:9px;padding:13px 15px;font-size:14px}.actions{gap:16px}}
    @media(max-width:359px){.actions{gap:10px}.foot button{font-size:13px;padding:10px 11px}.shortcut{font-size:12px}}
    .beam{background:linear-gradient(108deg,transparent 26%,#fff3da0a 40%,#fff9df52 50%,#fff8e00a 58%,transparent 72%);mix-blend-mode:screen;transform:translateX(-120%);z-index:3}
    .foot{position:absolute;inset:auto 5% max(5%,env(safe-area-inset-bottom)) 5%;display:flex;align-items:center;justify-content:space-between;gap:18px;z-index:4}
    .foot p{margin:0;text-align:left;font:450 clamp(16px,1.45vw,23px)/1.35 system-ui,sans-serif;max-width:32ch;text-wrap:balance}
    button{background:#e1fff5;color:#021627;border:none;border-radius:60px;cursor:pointer;display:inline-flex;align-items:center;gap:24px;padding:16px 23px;font:600 15px/1.2 system-ui,sans-serif;white-space:nowrap}
    button span{font-size:20px;font-weight:400}
    button:focus-visible{outline:3px solid #e1fff5;outline-offset:5px}
    .frame:after{content:"";position:absolute;inset:60% 0 0;background:linear-gradient(transparent,#021627 99%);pointer-events:none}
    @media(max-width:650px){.foot{flex-direction:column;gap:20px;bottom:6%}.foot p{text-align:center}.title{top:18%}button{padding:14px 20px}}
    @media(prefers-reduced-motion:no-preference){
      .beam{animation:cross 2.6s .55s cubic-bezier(.32,.1,.32,1) both}
      .title{animation:rise 1.1s cubic-bezier(.19,.82,.26,1) backwards}
      .foot{animation:rise .85s .22s cubic-bezier(.19,.82,.26,1) backwards}
      button span{transition:transform .3s}
      button:hover span{transform:translateY(4px)}
      @keyframes cross{from{transform:translateX(-115%)}to{transform:translateX(115%)}}
      @keyframes rise{from{opacity:0;transform:translateY(30px)}}
      @supports(animation-timeline:view()){
        .frame{animation:drift linear both;animation-timeline:view();animation-range:exit 0% exit 100%}
        @keyframes drift{to{transform:translateY(14%) scale(1.085)}}
      }
    }
    
    .photo,.front{background:url("${new URL('skyline.jpg',base)}") center/100% 100% no-repeat;inset:auto;width:max(128vw,231svh);aspect-ratio:3;top:24%;left:67%;transform:translateX(-69.45%)}
    .photo{mask-image:linear-gradient(transparent,#000 32%)}
    .front{clip-path:polygon(0 55%,43% 50%,47% 43%,54% 42%,59% 35%,61% 31%,64% 31%,64% 38%,68% 36%,68.5% 24%,69.4% 1%,70.1% 24%,70.7% 40%,75% 35%,80% 42%,85% 28%,96% 27%,100% 20%,100% 100%,0 100%)}
    .title{font-size:min(21.6vw,39svh);top:5%;text-transform:uppercase;letter-spacing:-.03em}
    .front{mask-image:linear-gradient(90deg,transparent 58%,black 68%,black 71%,transparent 80%)}
    .signal{position:absolute;left:67%;top:25.4%;width:10px;height:10px;translate:-50% -50%;border-radius:50%;background:#bdfff3;box-shadow:0 0 15px 6px #00ffdf,0 0 62px 25px #00ffd955}
    @media(prefers-reduced-motion:no-preference){.signal{animation:beacon 1.6s ease-in-out 3}@keyframes beacon{50%{opacity:.4;transform:scale(.7)}}}
    @media(max-width:750px){.title{white-space:normal;font-size:min(35vw,18svh);top:8%;line-height:.83}.title span{display:block}.photo,.front{top:calc(8% + min(46vw,24svh));left:70%}.signal{left:70%;top:calc(9.5% + min(46vw,24svh))}}
    
   </style><section aria-label="PulseCheck"><div class="frame"><div class="photo"></div><div class="title">PulseCheck</div><div class="front"></div><div class="signal"></div></div>
   <div class="beam"></div><div class="foot"><p>Track service health and inspect the checks behind each incident.</p><div class="actions"><button type="button">Open dashboard <span aria-hidden="true">↓</span></button><a class="shortcut" href="#history">Check history ↗</a></div></div></section>`;
   const button=root.querySelector('button');
   const go=()=>{
    const target=document.querySelector(this.getAttribute('target')||'.shell');
    if(!target)return;
    target.tabIndex=-1;
    target.focus({preventScroll:true});
    target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'});
   };
   button.onclick=go;
   root.querySelector('.shortcut').onclick=e=>{
     e.preventDefault();
     const el=document.querySelector('#history');
     el.tabIndex=-1;el.focus({preventScroll:true});
     el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   };
   import(new URL("entrance.js",base).href).then(({mount})=>{
     if(this.isConnected)this.release=mount(this);
   }).catch(()=>{ /* The static cover and native jump remain usable offline. */ });
   this.addEventListener('pointerenter',()=>{
     const beam=root.querySelector('.beam');
     const anim=beam.getAnimations()[0];
     if(anim?.playState==='finished')anim.play();
   });
   root.querySelector('.title').innerHTML="Pulse<span>Check</span>";
  }
  disconnectedCallback(){this.release?.()}
 });
})();
