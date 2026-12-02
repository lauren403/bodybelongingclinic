/* Body Belonging Clinic — mobile nav toggle (accessible, progressive) */
(function(){
  document.addEventListener('click', function(e){
    var nav = document.getElementById('primary-nav');
    if(!nav) return;
    var btn = e.target.closest && e.target.closest('.nav-toggle');
    if(btn){
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }
    // tapping a link inside the open menu closes it
    if(nav.classList.contains('open') && e.target.closest && e.target.closest('#primary-nav a')){
      nav.classList.remove('open');
      var b = document.querySelector('.nav-toggle');
      if(b) b.setAttribute('aria-expanded','false');
    }
  });
  // close on Escape
  document.addEventListener('keydown', function(e){
    if(e.key!=='Escape') return;
    var nav = document.getElementById('primary-nav');
    if(nav && nav.classList.contains('open')){
      nav.classList.remove('open');
      var b = document.querySelector('.nav-toggle');
      if(b){ b.setAttribute('aria-expanded','false'); b.focus(); }
    }
  });
})();

/* sticky mobile "Book" button, injected site-wide */
(function(){
  function add(){
    if(document.querySelector('.sticky-book'))return;
    var d=document.createElement('div'); d.className='sticky-book';
    d.innerHTML='<a href="https://clientportal.zandahealth.com/clientportal/bodybelongingclinic/appointment-booking" rel="noopener" target="_blank" aria-label="Book a free chat, 15 minutes">Book a free chat →</a>';
    document.body.appendChild(d);
    /* step aside while another booking button is already on screen */
    try{
      var t=document.querySelectorAll('.actions-row,.cta-final,.site-footer');
      if(!t.length||!('IntersectionObserver' in window))return;
      var on=new Set();
      var io=new IntersectionObserver(function(es){
        es.forEach(function(e){ if(e.isIntersecting)on.add(e.target); else on.delete(e.target); });
        var h=on.size>0; d.classList.toggle('is-hidden',h);
        var l=d.querySelector('a'); if(h){d.setAttribute('aria-hidden','true');l.setAttribute('tabindex','-1');}else{d.removeAttribute('aria-hidden');l.removeAttribute('tabindex');}
      },{rootMargin:'0px 0px -40px 0px'});
      t.forEach(function(el){io.observe(el);});
    }catch(err){}
  }
  if(document.readyState!=='loading')add(); else document.addEventListener('DOMContentLoaded',add);
})();

/* theme toggle (dark mode) — respects saved choice + system default */
(function(){
  try{
    var nav=document.getElementById('primary-nav')||document.querySelector('.site-header nav')||document.querySelector('header nav');
    if(!nav||nav.querySelector('.theme-toggle'))return;
    var btn=document.createElement('button');
    btn.className='theme-toggle';btn.type='button';btn.setAttribute('aria-label','Toggle dark mode');
    btn.innerHTML='<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19"/></svg>';
    function sync(){var d=document.documentElement.getAttribute('data-theme')==='dark';btn.setAttribute('aria-pressed',d?'true':'false');}
    var book=nav.querySelector('a.pill');
    if(book)nav.insertBefore(btn,book);else nav.appendChild(btn);
    sync();
    btn.addEventListener('click',function(){
      var next=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';
      document.documentElement.setAttribute('data-theme',next);
      try{localStorage.setItem('bbc-theme',next);}catch(e){}
      sync();
    });
  }catch(e){}
})();

/* ─────────────────────────────────────────────────────────────
   Visit counting — OPT-IN ONLY (added 2 Dec 2026, Lauren's call)
   Nothing loads and no cookie is set until the visitor says yes.
   The OAIC's June 2026 determinations found that a cookie banner
   that tracks by default is not valid consent on health websites,
   so this is a clear yes or no, with equal buttons, asked once,
   and changeable any time from the footer ("Visit counting").
   Google Analytics only: no advertising features, no Google
   signals, no Meta pixel, no session recording. Query strings are
   dropped except campaign (utm_) tags, so nothing typed into a
   form or search can reach Google. Production domain only.
   ───────────────────────────────────────────────────────────── */
(function(){
  var GA_ID = "G-EKE17QFG2S";
  var KEY = "bbc-visit-counting";
  if(!/(^|\.)bodybelongingclinic\.com\.au$/i.test(location.hostname)) return;

  function getChoice(){ try{ return localStorage.getItem(KEY) || ""; }catch(e){ return ""; } }
  function setChoice(v){ try{ localStorage.setItem(KEY, v); }catch(e){} }

  function cleanLocation(){
    var keep = [];
    try{
      new URLSearchParams(location.search).forEach(function(v,k){ if(/^utm_/i.test(k)) keep.push(encodeURIComponent(k)+"="+encodeURIComponent(v)); });
    }catch(e){}
    return location.origin + location.pathname + (keep.length ? "?" + keep.join("&") : "");
  }

  function load(){
    if(window.__bbcGA) return; window.__bbcGA = 1;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ window.dataLayer.push(arguments); };
    window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    window.gtag("js", new Date());
    window.gtag("config", GA_ID, {
      page_location: cleanLocation(),
      page_referrer: document.referrer ? document.referrer.split("?")[0] : "",
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    var s = document.createElement("script"); s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
  }

  /* Button and link events: where people go, never what they type */
  function track(name, params){ if(typeof window.gtag === "function" && window.__bbcGA){ try{ window.gtag("event", name, params || {}); }catch(e){} } }
  document.addEventListener("click", function(e){
    var a = e.target.closest && e.target.closest("a[href]"); if(!a) return;
    var h = a.getAttribute("href") || "";
    if(h.indexOf("zandahealth.com") > -1) track("booking_click");
    else if(h.indexOf("mailto:") === 0) track("email_click");
    else if(h.indexOf("tel:") === 0) track("phone_click");
    else if(h.indexOf("preview.mailerlite.io") > -1) track("sign_up", { method: "mailing_list" });
  }, true);
  document.addEventListener("submit", function(e){
    var f = e.target, n = f && f.getAttribute && f.getAttribute("name");
    if(n) track("form_submit", { form_name: n });
  }, true);

  function clearCookies(){
    document.cookie.split(";").forEach(function(c){
      var name = c.split("=")[0].trim();
      if(/^_ga/.test(name)){
        ["", "; domain=" + location.hostname, "; domain=." + location.hostname.replace(/^www\./, "")].forEach(function(d){
          document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + d;
        });
      }
    });
  }

  var bar;
  function showBar(){
    if(!bar){
      bar = document.createElement("div");
      bar.className = "consent-bar"; bar.setAttribute("role", "dialog"); bar.setAttribute("aria-live", "polite"); bar.setAttribute("aria-label", "Visit counting");
      bar.innerHTML = '<p class="consent-copy"><strong>May I count your visit?</strong> If you say yes, Google Analytics counts which pages are read and which buttons are used, so I can make this site easier to use. No advertising, and nothing you type into a form. You can change your mind at any time. <a href="/privacy#visit-counting">How it works</a></p>' +
        '<div class="consent-actions"><button type="button" class="pill" data-choice="granted">Yes, that is fine</button><button type="button" class="pill" data-choice="denied">No, thank you</button></div>';
      bar.addEventListener("click", function(e){
        var b = e.target.closest && e.target.closest("button[data-choice]"); if(!b) return;
        var v = b.getAttribute("data-choice"), was = getChoice();
        setChoice(v); bar.hidden = true;
        if(v === "granted") load();
        else if(was === "granted"){ clearCookies(); location.reload(); }
      });
      document.body.appendChild(bar);
    }
    bar.hidden = false;
  }

  function addFooterLink(){
    var foot = document.querySelector(".site-footer"); if(!foot || foot.querySelector(".visit-counting-link")) return;
    var p = document.createElement("p"); p.className = "visit-counting-link";
    var b = document.createElement("button"); b.type = "button"; b.textContent = "Visit counting: change my choice";
    b.addEventListener("click", showBar);
    p.appendChild(b); foot.appendChild(p);
  }

  function start(){
    addFooterLink();
    var c = getChoice();
    if(c === "granted") load();
    else if(c !== "denied") showBar();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
