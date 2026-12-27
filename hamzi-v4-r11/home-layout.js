/* Pure segment geometry plus home-only responsive presentation. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.MoneyHomeLayout=api;api.mount();}})(typeof globalThis!=='undefined'?globalThis:this,function(){
  function segments(width,progress,size=8,gap=4){
    if(!(width>0))return {count:0,size:0,gap,fills:[]};
    const count=Math.max(1,Math.floor((width+gap)/(size+gap)));
    const actual=(width-gap*(count-1))/count;
    const fraction=Math.max(0,Math.min(100,Number(progress)||0))/100;
    return {count,size:actual,gap,fills:Array.from({length:count},(_,i)=>Math.max(0,Math.min(1,fraction*count-i)))};
  }
  function mount(){
    const view=document.getElementById('view');if(!view)return;
    let scheduled=false;
    const observed=new Set(), resize=new ResizeObserver(schedule);
    function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;update();});}
    function update(){
      for(const element of observed)if(!element.isConnected){resize.unobserve(element);observed.delete(element);}
      const onHome=view.classList.contains('mystic-home');
      const tracks=onHome?view.querySelectorAll('.goal .trk'):[];
      for(const track of tracks){
        if(!observed.has(track)){resize.observe(track);observed.add(track);}
        const source=track.querySelector(':scope > div:not(.bg)');if(!source)continue;
        const progress=parseFloat(source.style.width)||0;
        const layout=segments(track.getBoundingClientRect().width,progress);
        if(!layout.count)continue;
        const signature=[layout.count,progress,track.getBoundingClientRect().width].join('|');
        if(track.dataset.segmentSignature===signature)continue;
        track.dataset.segmentSignature=signature;
        track.classList.add('fitted-segments');
        let grid=track.querySelector('.segment-grid');if(!grid){grid=document.createElement('span');grid.className='segment-grid';grid.setAttribute('aria-hidden','true');track.append(grid);}
        grid.style.gridTemplateColumns='repeat('+layout.count+',minmax(0,1fr))';
        grid.replaceChildren(...layout.fills.map(fraction=>{const cell=document.createElement('span');cell.className='goal-segment';const fill=document.createElement('span');fill.style.width=fraction*100+'%';cell.append(fill);return cell;}));
        track.style.height=layout.size+'px';
        const goal=track.closest('.goal');const title=goal.querySelector('.g-name b')?.textContent||'Ціль';
        track.setAttribute('role','img');track.setAttribute('aria-label',view.querySelector('.balance-eye')?.getAttribute('aria-pressed')==='true'?'Прогрес приховано':title+': '+progress.toLocaleString('uk-UA',{maximumFractionDigits:1})+'%');
      }
      const amountSelector=onHome
        ? '.mystic-hero .total,.mystic-funds .big-a,.mystic-allocation .pl-a'
        : '.mystic-accounts .accounts-overview .total';
      const amounts=view.querySelectorAll(amountSelector);
      if(!amounts.length)return;
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      for(const amount of amounts){
        if(!observed.has(amount)){resize.observe(amount);observed.add(amount);}
        amount.style.removeProperty('font-size');
        const style=getComputedStyle(amount), base=parseFloat(style.fontSize);
        ctx.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');
        const natural=ctx.measureText(amount.textContent).width,available=amount.clientWidth;
        const min=amount.classList.contains('total')?17:amount.classList.contains('big-a')?12:10;
        if(natural>available&&available>0)amount.style.fontSize=Math.max(min,Math.min(base,base*available/natural))+'px';
      }
    }
    new MutationObserver(schedule).observe(view,{childList:true});
    document.addEventListener('click',event=>{if(event.target.closest('.balance-eye')){view.querySelectorAll('.trk').forEach(track=>delete track.dataset.segmentSignature);schedule();}});
    document.fonts?.ready.then(schedule);window.addEventListener('resize',schedule);
    schedule();
  }
  return {segments,mount};
});
