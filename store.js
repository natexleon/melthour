'use strict';
(() => {
  const $=q=>document.querySelector(q);
  const all=q=>[...document.querySelectorAll(q)];
  const copy=(q,value)=>all(q).forEach(el=>el.textContent=value);
  const listen=(q,event,fn)=>all(q).forEach(el=>el.addEventListener(event,fn));
  const shop=MeltShop;
  const ATTRIB_KEYS=['fbclid','utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
  function landingNotes(){
    const params=new URLSearchParams(location.search);
    const notes=[];
    for(const key of ATTRIB_KEYS){
      const value=(params.get(key)||'').trim();
      if(!value||value.length>240||/[\r\n]/.test(value))continue;
      notes.push({key,value});
    }
    return notes;
  }
  function carry(checkoutUrl,notes){
    const url=new URL(checkoutUrl);
    for(const note of notes) if(!url.searchParams.has(note.key)) url.searchParams.set(note.key,note.value);
    return url.toString();
  }
  function contentId(gid){
    const match=String(gid||'').match(/ProductVariant\/(\d+)/);
    return match?match[1]:'';
  }
  function moneyNumber(cents){return Number((cents/100).toFixed(2))}
  function itemPayload(listing,quantity){
    const id=contentId(listing.id);
    const payload={
      content_name:'Deep Kneading Shiatsu Massager',
      content_category:'Neck and shoulder massager',
      content_type:'product',
      value:moneyNumber(listing.display*quantity),
      currency:'USD',
      num_items:quantity
    };
    if(id){
      payload.content_ids=[id];
      payload.contents=[{id,quantity,item_price:moneyNumber(listing.display)}];
    }
    return payload;
  }
  function track(event,params){
    if(typeof fbq!=='function')return;
    const eventID=event.toLowerCase()+'-'+(crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2));
    fbq('track',event,params,{eventID});
  }
  let viewed=false;
  function viewItem(listing){
    if(viewed||!listing)return;
    viewed=true;
    track('ViewContent',itemPayload(listing,1));
  }
  const positions=all('.zones details'), stills=all('.stills figure');
  positions.forEach((entry,i)=>{
    entry.querySelector('summary').addEventListener('click',ev=>{
      ev.preventDefault();
      positions.forEach((item,n)=>item.open=n===i);
      stills.forEach((photo,n)=>photo.hidden=n!==i)
    });
  });
  const figures=all('#quotes figure');
  if(figures.length){
    let quote=0;
    const moveQuote=delta=>{
      quote=(quote+delta+figures.length)%figures.length;
      figures.forEach((item,i)=>item.hidden=i!==quote);
      copy('#quoteNo',String(quote+1).padStart(2,'0')+' / '+figures.length);
    };
    listen('[data-quote]','click',e=>moveQuote(Number(e.currentTarget.dataset.quote)));
    let x,y;
    $('#quotes').ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY};
    $('#quotes').ontouchend=e=>{
      const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
      if(Math.abs(dx)>46&&Math.abs(dx)>Math.abs(dy)*1.5)moveQuote(dx<0?1:-1)
    };
  }
  async function showRating(handle){
    const el=$('#rating');
    try{
      const rating=await shop.ratings(handle);
      if(!rating)return;
      const star=document.createElement('b');star.textContent='★';star.setAttribute('aria-hidden','true');
      el.replaceChildren(star,document.createTextNode(rating.score+' / 5  ·  '+rating.count.toLocaleString('en-US')+(rating.count===1?' rating':' ratings')));
      el.hidden=false
    }catch{el.hidden=true}
  }

  let noticeTimer;
  function notify(text){
    clearTimeout(noticeTimer); $('#notice').hidden=false;copy('#notice',text);
    noticeTimer=setTimeout(()=>$('#notice').hidden=true,3500);
  }

  const media=[
    ['cover','Heated wrap around the shoulders'],
    ['01-Deep-Kneading-Shiatsu-Massager','Black shiatsu massager with two arm loops'],
    ['02-How-Kneading-Works','Eight nodes rotate to press and release both sides'],
    ['03-Adjustable-Pressure','Pull gently on the loops for firmer pressure'],
    ['04-Optional-Heat','Optional heat turns on and off while kneading'],
    ['05-Controls-and-Speeds','Buttons for power, direction, three speeds and heat'],
    ['06-Lower-Back-Massage','Position the wrap across the lower back'],
    ['07-Session-Timeline','Automatic reversal each minute and shutoff after fifteen minutes'],
    ['08-Heating-Pad-Comparison','Heating pad versus shiatsu. Both offer warmth. The wrap also kneads with adjustable pressure at three speeds.']
  ];
  let index=0;
  const light=$('#lightbox');
  const src=i=>'assets/'+media[i][0]+'.jpg';
  media.forEach((item,i)=>{
    const b=document.createElement('button'), img=new Image(190,190);
    b.setAttribute('aria-label','Photo '+(i+1)+' of '+media.length+'. '+item[1]);
    img.src='assets/t'+i+'.jpg';img.alt='';b.append(img);
    b.onclick=()=>show(i);$('#thumbs').append(b);
  });
  function show(i){
    index=(i+media.length)%media.length;
    const img=$('#mainPhoto');
    if(index!==0) img.removeAttribute('srcset');
    else img.srcset='assets/cover-sm.jpg 700w, assets/cover.jpg 1400w';
    img.src=src(index);img.alt=media[index][1];
    if(light.open){$('#bigPhoto').src=src(index);$('#bigPhoto').alt=img.alt}
    const rail=$('#thumbs'),thumb=rail.children[index];
    Array.from(rail.children).forEach((b,n)=>b.setAttribute('aria-current',n===index?'true':'false'));
    if(rail.scrollWidth>rail.clientWidth)rail.scrollTo({left:thumb.offsetLeft-rail.children[0].offsetLeft-(rail.clientWidth-thumb.clientWidth)/2,behavior:'smooth'});
    copy('#page',(index+1)+' / '+media.length);
  }
  show(0);
  function zoom(i){light.showModal();show(i)}
  $('.picture').onclick=()=>zoom(index);
  $('#compare').onclick=()=>$('#compareTable').scrollIntoView({block:'center'});
  $('#backDemo').onclick=()=>zoom(6);
  listen('[data-step]','click',e=>show(index+Number(e.currentTarget.dataset.step)));
  listen('.picture,#bigPhoto','touchstart',e=>{
    const start=e.touches[0];if(e.touches.length!==1)return;
    const target=e.currentTarget;
    target.ontouchend=ev=>{
      const end=ev.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
      if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.3){if(ev.cancelable)ev.preventDefault();show(index+(dx<0?1:-1))}
      target.ontouchend=null;
    }
  });
  document.addEventListener('keydown',e=>{
    if(light.open||$('.gallery').contains(document.activeElement)){
      if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();show(index+(e.key==='ArrowRight'?1:-1))}
    }
  });
  listen('[data-close]','click',()=>light.close());
  listen('dialog','click',e=>{
    if(e.target===e.currentTarget){
      const r=e.target.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
    }
  });
  let promo=shop.active(),unit=promo?shop.sale:shop.regular, busy=false, sold=false;
  let qty=1;
  function paint(){
    copy('[data-qty]',qty);copy('[data-price]',shop.dollars(unit));copy('[data-total]',shop.dollars(qty*unit));
    all('[data-delta]').forEach(b=>b.disabled=busy||(b.dataset.delta==='1'?qty===10:qty===1));
    all('[data-buy]').forEach(b=>{
      b.disabled=busy||sold;
      b.querySelector('span').textContent=busy?'Checking…':sold?'Sold out':'Add to cart';
      b.querySelector('.divider').hidden=b.querySelector('[data-total]').hidden=busy||sold;
    });
    all('[data-sale],#promo,.faq details:last-child').forEach(el=>el.hidden=!promo);
  }
  function message(msg){copy('.status',msg)}
  async function check(){
    try{
      const listing=await shop.lookup();
      unit=listing.display;sold=false;
      showRating(listing.handle);
      viewItem(listing);
    }catch(e){
      sold=e.code==='stock';
      if(sold||e.code==='price')message(e.message);
    }
    paint();
  }
  function tick(){
    const left=Math.max(0,Math.ceil((shop.end-Date.now())/1000));
    if(!left){
      if(promo){promo=false;unit=shop.regular;paint();check()}
      return;
    }
    const digits=[Math.floor(left/86400),Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60];
    $('#time').innerHTML=digits.map((v,i)=>'<i>'+String(v).padStart(2,'0')+['d','h','m','s'][i]+'</i>').join(':');
    setTimeout(tick,1000);
  }
  paint();tick();check();
  listen('[data-delta]','click',e=>{
    qty=Math.max(1,Math.min(10,qty+Number(e.currentTarget.dataset.delta)));
    message('');paint()
  });
  async function buy(){
    if(busy||sold)return;
    const expected=unit;
    busy=true;message('');paint();
    try{
      const listing=await shop.lookup();
      unit=listing.display;
      if(unit!==expected)throw Error('The price has changed. Please review the total and try again.');
      const notes=landingNotes();
      const url=await shop.checkout(listing,qty,notes);
      const payload=itemPayload(listing,qty);
      track('AddToCart',payload);
      track('InitiateCheckout',payload);
      if(typeof fbq==='function') await new Promise(r=>setTimeout(r,300));
      window.location.assign(carry(url,notes));
    }catch(e){
      busy=false;sold=e.code==='stock';paint();
      const text=e.code?e.message:unit!==expected?'The price changed. Please review the total and try again.':shop.problem.connection;
      message(text);
      if($('.checkout').getBoundingClientRect().bottom<0)notify(text);
    }
  }
  listen('[data-buy]','click',buy);
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return;
    busy=false;paint();check();
    if(typeof fbq==='function') fbq('track','PageView');
  });
  function sticky(){ $('.sticky').hidden=$('.checkout').getBoundingClientRect().bottom>0||$('footer').getBoundingClientRect().top<window.innerHeight }
  window.addEventListener('scroll',sticky,{passive:true});window.addEventListener('resize',sticky);sticky();
  shop.policies().then(p=>{
    for(const [k,label] of Object.entries({shippingPolicy:'Shipping policy',refundPolicy:'Return policy',privacyPolicy:'Privacy',termsOfService:'Terms'})){
      const url=p[k]?.url;if(!url||!url.startsWith('https://'))continue;
      all(k==='shippingPolicy'||k==='refundPolicy'?'.policies':'#footerPolicies').forEach(el=>{
        const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener';el.append(a)
      });
    }
  }).catch(()=>{});
})();

