(function(){
"use strict";
function norm(s){return (s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function toast(msg){var t=document.getElementById("content-toast");if(!t)return;t.textContent=msg;t.classList.add("show");setTimeout(function(){t.classList.remove("show");},3200);}
document.querySelectorAll("[data-catalog]").forEach(function(root){
 var grid=root.querySelector("[data-grid]"); if(!grid)return;
 var cards=Array.prototype.slice.call(grid.querySelectorAll("[data-card]"));
 var search=root.querySelector("[data-search]"), area=root.querySelector("[data-area]"), cert=root.querySelector("[data-cert]"), maxTime=root.querySelector("[data-max-time]"), sort=root.querySelector("[data-sort]"), count=root.querySelector("[data-count]"), empty=root.querySelector("[data-empty]"), clear=root.querySelector("[data-clear]");
 function apply(){
  var q=norm(search?search.value:""), a=area?area.value:"all", onlyCert=cert?cert.checked:false, mt=maxTime?parseInt(maxTime.value,10):0;
  var visible=cards.filter(function(card){
   var hay=norm(card.getAttribute("data-search-text"));
   var okQ=!q||q.split(/\s+/).filter(Boolean).every(function(t){return hay.indexOf(t)>-1;});
   var cats=(card.getAttribute("data-categories")||"").split(" ");
   var okA=a==="all"||cats.indexOf(a)>-1;
   var okC=!onlyCert||card.getAttribute("data-certificate")==="true";
   var okT=!mt||parseInt(card.getAttribute("data-total-time")||"9999",10)<=mt;
   return okQ&&okA&&okC&&okT;
  });
  var mode=sort?sort.value:"recent";
  visible.sort(function(x,y){
   if(mode==="title")return x.getAttribute("data-title").localeCompare(y.getAttribute("data-title"),"pt-BR");
   if(mode==="hours")return parseFloat(x.getAttribute("data-hours")||"9999")-parseFloat(y.getAttribute("data-hours")||"9999");
   if(mode==="quick")return parseInt(x.getAttribute("data-total-time")||"9999",10)-parseInt(y.getAttribute("data-total-time")||"9999",10);
   return parseInt(x.getAttribute("data-order")||"0",10)-parseInt(y.getAttribute("data-order")||"0",10);
  });
  cards.forEach(function(card){card.style.display="none";});
  visible.forEach(function(card){card.style.display="";grid.appendChild(card);});
  if(count)count.textContent=visible.length+(visible.length===1?" resultado":" resultados");
  if(empty)empty.classList.toggle("show",visible.length===0);
 }
 [search,area,cert,maxTime,sort].forEach(function(el){if(el){el.addEventListener("input",apply);el.addEventListener("change",apply);}});
 if(clear)clear.addEventListener("click",function(){if(search)search.value="";if(area)area.value="all";if(cert)cert.checked=false;if(maxTime)maxTime.value="0";if(sort)sort.value="recent";apply();if(search)search.focus();});
 apply();
});
var recipe=document.querySelector("[data-recipe]");
if(recipe){
 var base=parseFloat(recipe.getAttribute("data-servings")), current=base;
 var value=document.getElementById("portion-value"), minus=document.getElementById("portion-minus"), plus=document.getElementById("portion-plus");
 function fmt(n){
  if(Math.abs(n-Math.round(n))<0.02)return String(Math.round(n));
  var whole=Math.floor(n), frac=n-whole, options=[[0.25,"¼"],[0.33,"⅓"],[0.5,"½"],[0.67,"⅔"],[0.75,"¾"]];
  for(var i=0;i<options.length;i++){if(Math.abs(frac-options[i][0])<0.06)return (whole?whole+" ":"")+options[i][1];}
  return n.toFixed(2).replace(".",",").replace(/0+$/,"").replace(/,$/,"");
 }
 function update(){
  if(value)value.textContent=fmt(current)+(current===1?" porção":" porções");
  recipe.querySelectorAll("[data-qty]").forEach(function(el){
   var q=parseFloat(el.getAttribute("data-qty")), unit=el.getAttribute("data-unit")||"";
   var scaled=q*current/base;
   if(unit==="g"||unit==="ml")scaled=Math.round(scaled/5)*5;
   else if(unit==="litros")scaled=Math.round(scaled*10)/10;
   el.textContent=fmt(scaled)+(unit?" "+unit:"");
  });
  var yieldEl=document.getElementById("recipe-yield"); if(yieldEl)yieldEl.textContent=fmt(current)+(current===1?" porção":" porções");
 }
 if(minus)minus.addEventListener("click",function(){current=Math.max(1,current-1);update();});
 if(plus)plus.addEventListener("click",function(){current=Math.min(base*4,current+1);update();});
 function ingredientLines(){
  return Array.prototype.map.call(recipe.querySelectorAll("[data-ingredient]"),function(li){return "- "+li.textContent.replace(/\s+/g," ").trim();});
 }
 function recipeText(){
  var title=recipe.querySelector("h1").textContent.trim();
  var steps=Array.prototype.map.call(recipe.querySelectorAll("[data-step] .check-text"),function(el,i){return (i+1)+". "+el.textContent.replace(/\s+/g," ").trim();});
  return title+"\nRendimento: "+fmt(current)+" porções\n\nIngredientes\n"+ingredientLines().join("\n")+"\n\nModo de preparo\n"+steps.join("\n")+"\n\nReceita do Pronto PDF — prontopdf.com.br\n";
 }
 var copyBtn=document.getElementById("copy-shopping");
 if(copyBtn)copyBtn.addEventListener("click",function(){
  var text="Lista de compras — "+recipe.querySelector("h1").textContent.trim()+"\n"+ingredientLines().join("\n");
  function done(){toast("Lista de compras copiada.");}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done).catch(function(){fallback();});}else fallback();
  function fallback(){var ta=document.createElement("textarea");ta.value=text;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done();}catch(e){toast("Não foi possível copiar automaticamente.");}ta.remove();}
 });
 var downloadBtn=document.getElementById("download-recipe");
 if(downloadBtn)downloadBtn.addEventListener("click",function(){
  var blob=new Blob([recipeText()],{type:"text/plain;charset=utf-8"}), url=URL.createObjectURL(blob), a=document.createElement("a");
  a.href=url;a.download=recipe.getAttribute("data-slug")+".txt";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);toast("Receita baixada em texto.");
 });
 var printBtn=document.getElementById("print-recipe");
 if(printBtn)printBtn.addEventListener("click",function(){window.print();});
 update();
}
})();
