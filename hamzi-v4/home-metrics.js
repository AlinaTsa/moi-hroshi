/* Home display helpers only. Financial storage remains hundredths for every currency. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MoneyHomeMetrics=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const cryptoCodes=new Set(['USDT','USDC','BTC','ETH','SOL','BNB','XRP','TON']);
  const cache=new Map();
  function fractionDigits(currency){
    if(cryptoCodes.has(currency))return {minimumFractionDigits:0,maximumFractionDigits:8};
    try{
      const resolved=new Intl.NumberFormat('uk-UA',{style:'currency',currency}).resolvedOptions();
      return {minimumFractionDigits:resolved.minimumFractionDigits,maximumFractionDigits:resolved.maximumFractionDigits};
    }catch(_){return {minimumFractionDigits:2,maximumFractionDigits:2};}
  }
  function formatMinor(minor,currency,mark){
    if(!Number.isFinite(minor))throw new TypeError('Сума має бути скінченним числом.');
    const code=typeof currency==='string'?currency.toUpperCase():'UAH';
    if(!cache.has(code))cache.set(code,new Intl.NumberFormat('uk-UA',fractionDigits(code)));
    // A three-decimal currency may display a trailing zero; this does not add stored precision.
    const value=Object.is(minor,-0)?0:minor/100;
    return cache.get(code).format(value)+' '+(mark===undefined?code:String(mark));
  }
  function formatHomeMinor(minor,currency,mark){
    if(!Number.isFinite(minor))throw new TypeError('Сума має бути скінченним числом.');
    const code=typeof currency==='string'?currency.toUpperCase():'UAH';
    const symbol=mark===undefined?code:String(mark),value=minor/100,absolute=Math.abs(value);
    if(absolute>0&&absolute<1){
      const digits=fractionDigits(code);
      const needed=Math.max(digits.maximumFractionDigits,Math.ceil(-Math.log10(absolute))+1,Math.ceil(-Math.log10(1-absolute))+1);
      if(needed>20)return (value<0?'−':'')+'<0,'+'0'.repeat(19)+'1 '+symbol;
      return new Intl.NumberFormat('uk-UA',{minimumFractionDigits:digits.minimumFractionDigits,maximumFractionDigits:needed}).format(value)+' '+symbol;
    }
    const whole=Math.trunc(value);
    return new Intl.NumberFormat('uk-UA',{maximumFractionDigits:0}).format(Object.is(whole,-0)?0:whole)+' '+symbol;
  }
  function percent(savedPlusPaid,target){
    if(!Number.isFinite(savedPlusPaid)||!Number.isFinite(target)||target<=0)return {exact:0,label:0};
    const exact=Math.max(0,Math.min(100,savedPlusPaid/target*100));
    return {exact,label:Math.round(exact)};
  }
  function displayBreakdown(totalBase,poolBase,rate){
    if(![totalBase,poolBase,rate].every(Number.isFinite)||rate<=0)throw new TypeError('Некоректні суми або курс.');
    // Each number is rounded independently, matching the existing hundredths-based UI.
    // The residual is diagnostic only: it must never be applied to any financial amount.
    const totalMinor=Math.round(totalBase/rate);
    const poolMinor=Math.round(poolBase/rate);
    const freeMinor=Math.round((totalBase-poolBase)/rate);
    return {totalMinor,poolMinor,freeMinor,residualMinor:totalMinor-poolMinor-freeMinor};
  }
  return {formatMinor,formatHomeMinor,fractionDigits,percent,displayBreakdown};
});
