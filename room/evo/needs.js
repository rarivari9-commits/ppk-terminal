// Stored values and old snapshots use four symptom scales. On both displays
// 100 always means well. The same transform converts back on admin input.
(() => {
  'use strict';
  function scale(key,title,critical,low,fair,good){
    function convert(n){
      if(!Number.isInteger(n)||n<0||n>100)return null;
      return key==='satiety'?n:100-n;
    }
    function describe(n){
      if(n===null)return {text:'Нет данных',alert:''};
      if(n<=15)return {text:critical,alert:'high'};
      if(n<=35)return {text:low,alert:'mid'};
      return {text:n<65?fair:good,alert:''};
    }
    return Object.freeze({key,title,critical,good,convert,describe});
  }
  window.PPKNeeds=Object.freeze([
    scale('satiety','Сытость','Сильный голод','Хочется есть','Лёгкий голод','Голода нет'),
    scale('thirst','Водный баланс','Сильная жажда','Хочется пить','Лёгкая жажда','Пить не хочется'),
    scale('bladder','Туалет','Нужно срочно','Пора в туалет','Можно потерпеть','Не хочется'),
    scale('fatigue','Запас сил','Нет сил','Сил мало','Есть усталость','Сил достаточно'),
    scale('sleepiness','Бодрость','Засыпает','Клонит в сон','Хочется вздремнуть','Спать не хочется')
  ]);
})();
