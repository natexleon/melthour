'use strict';
// Shopify public Storefront API only. No customer or private credentials.
const MeltShop = (() => {
  const domain = 'y5mitf-ga.myshopify.com';
  const token = '940d702210783192fcbf3b04b088520e';
  const end = Date.parse('2026-12-21T05:00:00Z');
  const sale = 5999, regular = 11998;
  const active = (now=Date.now()) => now < end;
  const dollars = n => '$' + (n/100).toFixed(2);
  const money = value => value?.currencyCode==='USD' ? Math.round(Number(value.amount)*100) : NaN;
  const normalize = str => String(str||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const problem = {
    connection: 'We couldn’t reach Shopify. Please check your connection and try again.',
    listing: 'We can’t confirm this massager in the U.S. store right now. Please try again later.',
    stock: 'This massager is currently sold out.',
    price: 'We can’t confirm the advertised price at checkout. Please try again later.',
    cart: 'Shopify couldn’t confirm the item and quantity. Try a smaller quantity or try again later.',
    changed: 'The offer has ended. Please reload to see the current price.'
  };
  function fail(code){throw Object.assign(new Error(problem[code]),{code})}
  async function api(query, variables={}){
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),12000);
    try{
      const response=await fetch('https://'+domain+'/api/2026-07/graphql.json',{
        method:'POST',signal:ctrl.signal,headers:{'Content-Type':'application/json','X-Shopify-Storefront-Access-Token':token},
        body:JSON.stringify({query,variables})
      });
      if(!response.ok) fail('connection');
      const result=await response.json();
      if(result.errors?.length || !result.data) fail('connection');
      return result.data;
    }catch(e){fail('connection')}finally{clearTimeout(timer)}
  }
  function choose(products){
    const exact = 'deep kneading shiatsu massager';
    const matches=products.filter(p=>{
      const name=normalize(p.title), handle=normalize(p.handle);
      if([name,handle].includes(exact))return true;
      const clean=name.replace(/^melt hour /,'').replace(/ (in )?black$/,'');
      return [exact,'deep kneading shiatsu neck and shoulder massager','deep kneading shiatsu neck shoulder massager','deep kneading shiatsu neck massager'].includes(clean);
    });
    if(matches.length!==1)fail('listing');
    const p=matches[0];
    if(p.requiresSellingPlan || p.variants.pageInfo.hasNextPage)fail('listing');
    const variants=p.variants.nodes;
    const black=variants.filter(v=>normalize(v.title)==='black'||v.selectedOptions.some(o=>normalize(o.value)==='black' && ['color','colour','finish','style'].includes(normalize(o.name))));
    const v=black.length===1 ? black[0] : variants.length===1 && normalize(variants[0].title)==='default title' ? variants[0] : null;
    if(!v)fail('listing');
    if(!v.availableForSale)fail('stock');
    const price=money(v.price);
    if(!Number.isFinite(price)||price<=0|| (active() && price!==sale && price!==regular))fail('price');
    return {id:v.id, handle:p.handle, price, display:active()?sale:price, promo:active()};
  }
  async function lookup(){
    const catalog = await api('query MeltHour @inContext(country:US) { products(first:20,query:"title:shiatsu* OR title:massag*") {nodes {title handle requiresSellingPlan variants(first:20){pageInfo{hasNextPage} nodes{id title selectedOptions{name value} availableForSale price{amount currencyCode}}}}}}');
    return choose(catalog.products.nodes);
  }
  function parseRating(product){
    try{
      const score=JSON.parse(product?.rating?.value);
      const n=Number(product.count.value), v=Number(score.rating);
      if(!Number.isSafeInteger(n)||n<1||Number(score.scale_max)!==5||!Number.isFinite(v)||v<1||v>5)return null;
      return {score:v.toFixed(1),count:n}
    }catch{return null}
  }
  async function ratings(handle){
    if(!handle)return null;
    const data=await api('query ProductFeedback($handle:String!) @inContext(country:US) {product(handle:$handle){rating:metafield(namespace:"reviews",key:"rating"){value} count:metafield(namespace:"reviews",key:"rating_count"){value}}}',{handle});
    return parseRating(data.product)
  }

  async function policies(){
    const data=await api('query Policies @inContext(country:US) {shop{shippingPolicy{url} refundPolicy{url} privacyPolicy{url} termsOfService{url}}}');
    return data.shop;
  }
  function verify(cart,variant,quantity){
    if(variant.promo!==active())fail('changed');
    const lines=cart?.lines?.nodes, line=lines?.[0];
    if(!cart?.checkoutUrl||lines?.length!==1||line?.merchandise?.id!==variant.id || line.quantity!==quantity || cart.totalQuantity!==quantity)fail('cart');
    // Order-level discounts may be reflected only in the cart subtotal.
    const expected=variant.display*quantity;
    if(money(cart.cost?.subtotalAmount)!==expected || ![expected,variant.price*quantity].includes(money(line.cost?.totalAmount)))fail('price');
    if(!/^https:\/\//i.test(cart.checkoutUrl))fail('cart');
    return cart.checkoutUrl;
  }
  async function checkout(variant,quantity,attributes){
    if(!Number.isInteger(quantity)||quantity<1||quantity>10)fail('cart');
    if(variant.promo!==active())fail('changed');
    const input={buyerIdentity:{countryCode:'US'},lines:[{merchandiseId:variant.id,quantity}]};
    const notes=Array.isArray(attributes)?attributes.filter(a=>a&&/^[a-z0-9_]{1,30}$/i.test(a.key)&&typeof a.value==='string'&&a.value.length>0&&a.value.length<=240):[];
    if(notes.length)input.attributes=notes.map(a=>({key:a.key,value:a.value}));
    const data=await api('mutation StartCheckout($input:CartInput!) @inContext(country:US) { cartCreate(input:$input){cart{checkoutUrl totalQuantity cost{subtotalAmount{amount currencyCode}} lines(first:2){nodes{quantity merchandise{... on ProductVariant{id}} cost{totalAmount{amount currencyCode}}}}} userErrors{message}}}',{input});
    if(data.cartCreate.userErrors.length)fail('cart');
    return verify(data.cartCreate.cart,variant,quantity);
  }
  return {active,end,sale,regular,dollars,choose,lookup,ratings,parseRating,policies,checkout,verify,problem};
})();
if(typeof module!=='undefined')module.exports=MeltShop;

