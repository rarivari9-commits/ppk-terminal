// One set of transaction rules for EVO-5 and the Edge handler.
// Only an administrator may change the offer terms or issue currency.
(() => {
  'use strict';
  const limits=Object.freeze({money:1_000_000_000,currencies:16,offers:80,stock:9999,name:32});
  const validId=id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id) &&
    id!=='prototype' && !Object.hasOwn(Object.prototype,id);
  const number=(n,min,max)=>Number.isInteger(n) && n>=min && n<=max;
  const exact=(value,keys)=>value && typeof value==='object' && !Array.isArray(value) &&
    Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k));
  const balanceKeys=['id','name','amount','color'];
  const itemKeys=['name','grams','ml','w','h','qty','equip','note'];
  const offerKeys=['id',...itemKeys,'price','currency','stock'];
  function empty() {
    return {wallet:[
      {id:'talon',name:'Островные',color:'#ffd48c',amount:0},
      {id:'credits',name:'Кредиты ББМ',color:'#81deff',amount:0}
    ],offers:[]};
  }
  function demo() {
    const {wallet}=empty();
    wallet[0].amount=240;
    wallet[1].amount=65;
    wallet.push({id:'ulm',name:'Ульм',color:'#8ff3bc',amount:80});
    return {wallet,offers:[
      {id:'find-matches',name:'Коробок спичек',grams:12,ml:32,w:1,h:1,qty:1,equip:'',
        note:'Найден под сиденьем тягача. Спички сухие.',price:0,currency:'talon',stock:1},
      {id:'store-ration',name:'Сухой паёк',grams:480,ml:790,w:2,h:1,qty:1,equip:'',
        note:'Вощёная упаковка. На обороте от руки выведено «На обратный путь».',price:35,currency:'talon',stock:3},
      {id:'store-light',name:'Ручной фонарь',grams:320,ml:570,w:1,h:2,qty:1,equip:'hand',
        note:'В комплекте две батарейки.',price:20,currency:'credits',stock:1}
    ]};
  }
  function upgrade(inv,isDemo=false) {
    // Migrate only a complete legacy record. A missing field in v24 is invalid.
    if (!Object.hasOwn(inv,'wallet') && !Object.hasOwn(inv,'offers'))
      return {...inv,...(isDemo?demo():empty())};
    return inv;
  }
  function validate(inv) {
    if (!Array.isArray(inv?.wallet) || inv.wallet.length>limits.currencies)
      return 'В кошельке может быть до '+limits.currencies+' валют.';
    const currencies=new Set(), names=new Set();
    for (const c of inv.wallet) {
      if (!exact(c,balanceKeys) || !validId(c.id) || currencies.has(c.id) ||
        typeof c.color!=='string' || !/^#[a-fA-F0-9]{6}$/.test(c.color) ||
        !number(c.amount,0,limits.money)) return 'Проверьте цвет и сумму каждой валюты.';
      if (typeof c.name!=='string' || !c.name.trim() || c.name.length>limits.name || /[\p{Cc}\p{Cf}]/u.test(c.name))
        return 'Введите название валюты до '+limits.name+' знаков.';
      const name=c.name.trim().toLowerCase().replace(/\s+/g,' ');
      if (names.has(name)) return 'У каждой валюты должно быть своё название.';
      currencies.add(c.id);
      names.add(name);
    }
    if (!currencies.has('talon') || !currencies.has('credits')) return 'Нужны основные талоны и кредиты ББМ.';
    if (!Array.isArray(inv.offers) || inv.offers.length>limits.offers)
      return 'На поле можно разместить до '+limits.offers+' предложений.';
    const seen=new Set();
    for (const offer of inv.offers) {
      if (!exact(offer,offerKeys) || !validId(offer.id) || seen.has(offer.id) ||
        !currencies.has(offer.currency) || !number(offer.stock,1,limits.stock) ||
        !number(offer.price,0,limits.money)) return 'Проверьте валюту, цену и число лотов на поле мастера.';
      const problem=globalThis.PPKInventoryModel.checkItem(offer);
      if (problem) return problem;
      seen.add(offer.id);
    }
    return '';
  }
  function take(inv,offerId,itemId) {
    // All values other than the requested id come from the server's own snapshot.
    const model=globalThis.PPKInventoryModel;
    const invalid=model.validate(inv);
    if (invalid) return {error:invalid};
    const offer=inv.offers.find(o=>o.id===offerId);
    if (!offer) return {error:'Этого лота уже нет на поле.'};
    if (!validId(itemId) || inv.items.some(o=>o.id===itemId)) return {error:'Нужен новый номер предмета.'};
    const balance=inv.wallet.find(c=>c.id===offer.currency);
    if (balance.amount<offer.price) return {error:'Недостаточно средств. Не хватает '+(offer.price-balance.amount)+' · '+balance.name+'.'};
    const item={id:itemId};
    for (const key of itemKeys) item[key]=offer[key];
    const packed=model.placeAuto(inv,item);
    if (!packed.inventory) return {error:packed.error || 'В инвентаре нет места.'};
    const wallet=inv.wallet.map(c=>c===balance ? {...c,amount:c.amount-offer.price} : c);
    const offers=inv.offers.flatMap(o=>o!==offer ? [o] : o.stock===1 ? [] : [{...o,stock:o.stock-1}]);
    const inventory={...packed.inventory,wallet,offers};
    const error=model.validate(inventory);
    return error?{error}:{inventory};
  }
  globalThis.PPKMarketModel=Object.freeze({empty,demo,validate,take,upgrade,limits});
})();
