/* ===== Motor compartilhado do gerador de orçamento (Pronto PDF) =====
   Mesmo motor da página principal assets/faca-um-orcamento.html, usado pelas
   páginas por profissão. Cada página define window.ORC_CONFIG antes deste
   arquivo: {chave (rascunho próprio), itens iniciais com valores em branco,
   placeholders de exemplo}. 100% no navegador; pdf-lib sob demanda. */

var $=function(s){return document.querySelector(s)};
function toast(m,e){var t=$("#toast");t.textContent=m;t.className="toast show"+(e?" err":"");setTimeout(function(){t.className="toast"},3600)}
function fmtSize(b){if(b<1024)return b+" B";if(b<1048576)return (b/1024).toFixed(1).replace(".",",")+" KB";return (b/1048576).toFixed(2).replace(".",",")+" MB"}
function setP(p,t){var pr=$("#progress");if(pr){pr.classList.add("show");$("#progress-bar").style.width=p+"%"}var st=$("#status");if(st){st.classList.add("show");st.textContent=t||""}}
function hideP(){var pr=$("#progress");if(pr)pr.classList.remove("show");var st=$("#status");if(st)st.classList.remove("show")}
var resultBlob=null,resultName="";
function showResult(blob,name,extra){
  resultBlob=blob;resultName=name;
  if(window._rurl)URL.revokeObjectURL(window._rurl);
  window._rurl=URL.createObjectURL(blob);
  var rn=$("#res-name"),rs=$("#res-size"),re=$("#res-extra");
  if(rn)rn.textContent=name; if(rs)rs.textContent=fmtSize(blob.size);
  if(re)re.textContent=extra||"";
  var d=$("#btn-download"); if(d){d.href=window._rurl;d.setAttribute("download",name)}
  var o=$("#btn-open"); if(o)o.href=window._rurl;
  var r=$("#result"); if(r){r.classList.add("show");r.scrollIntoView({behavior:"smooth",block:"center"})}
  hideP();
}
function downloadBlob(blob,name){
  if($("#result")){showResult(blob,name,"");return}
  var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},800);
}
document.addEventListener("DOMContentLoaded",function(){
  var sh=$("#btn-share");
  if(sh)sh.addEventListener("click",function(){
    if(!resultBlob)return;
    var f=new File([resultBlob],resultName,{type:resultBlob.type||"application/octet-stream"});
    if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:resultName}).catch(function(){})}
    else toast("Este navegador não compartilha o arquivo direto — baixe o PDF e envie pelo WhatsApp ou e-mail.");
  });
  document.querySelectorAll(".ad-slot").forEach(function(slot){
    var ins=slot.querySelector("ins.adsbygoogle");if(!ins)return;
    var mo=new MutationObserver(function(){if(ins.querySelector("iframe")||ins.getAttribute("data-ad-status")==="filled"){slot.classList.add("is-filled");mo.disconnect()}});
    mo.observe(ins,{childList:true,attributes:true,attributeFilter:["data-ad-status"]});
    setTimeout(function(){mo.disconnect()},15000);
  });
});
function bindDrop(inputId,dzId,onFiles){
  var inp=document.getElementById(inputId),dz=document.getElementById(dzId);
  if(!inp||!dz)return;
  dz.addEventListener("click",function(e){if(e.target!==inp)inp.click()});
  inp.addEventListener("change",function(){if(inp.files.length)onFiles(inp.files)});
  ["dragover","dragenter"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("drag")})});
  ["dragleave","drop"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("drag")})});
  dz.addEventListener("drop",function(e){var f=e.dataTransfer.files;if(f.length)onFiles(f)});
}
function num(v){ if(v===null||v===undefined)return null; var s=(""+v).trim().replace(/\s+/g,""); if(!s)return null; var temVirgula=s.indexOf(",")>-1,temPonto=s.indexOf(".")>-1; if(temVirgula&&temPonto)s=s.replace(/\./g,"").replace(",","."); else if(temVirgula)s=s.replace(",","."); else if(temPonto&&/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,""); var n=parseFloat(s); return isNaN(n)?null:n; }
function fmtBR(n,d){ return n.toLocaleString("pt-BR",{minimumFractionDigits:d,maximumFractionDigits:d}); }
function money(n){ return "R$ "+fmtBR(n,2); }
function pad(n,l){ n=String(n); while(n.length<(l||2))n="0"+n; return n; }
function esc(s){ return (""+s).replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function wavEncode(buffer){
  var ch=Math.min(2,buffer.numberOfChannels),sr=buffer.sampleRate,len=buffer.length*ch*2+44;
  var ab=new ArrayBuffer(len),v=new DataView(ab);
  function ws(o,s){for(var i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))}
  ws(0,"RIFF");v.setUint32(4,len-8,true);ws(8,"WAVE");ws(12,"fmt ");v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,sr,true);v.setUint32(28,sr*ch*2,true);
  v.setUint16(32,ch*2,true);v.setUint16(34,16,true);ws(36,"data");v.setUint32(40,buffer.length*ch*2,true);
  var chans=[],i,c,s,off=44;
  for(c=0;c<ch;c++)chans.push(buffer.getChannelData(c));
  for(i=0;i<buffer.length;i++)for(c=0;c<ch;c++){s=Math.max(-1,Math.min(1,chans[c][i]));v.setInt16(off,s<0?s*0x8000:s*0x7FFF,true);off+=2}
  return new Blob([ab],{type:"audio/wav"});
}

/* ===== Gerador de orçamento — 100% no navegador =====
   Formulário + prévia ao vivo + PDF com pdf-lib (sob demanda).
   Rascunho automático só neste navegador (localStorage). */
(function(){
"use strict";
var CFG=window.ORC_CONFIG||{};
var LS_KEY=CFG.chave||"prontopdf_orcamento_rascunho_v1";
var CAMPOS=["o-emissor","o-tel","o-email","o-endereco","o-doc","o-cliente","o-cliente-empresa","o-cliente-tel","o-cliente-doc","o-cliente-end","o-numero","o-data","o-validade","o-pagamento","o-prazo","o-obs","o-desconto"];
var descontoTipo="rs"; /* "rs" ou "pct" */
var logoDataUrl="";    /* data URL da logo (png/jpg) ou "" */
var logoGrande=false;  /* logo não coube no rascunho */
var exemplos=(CFG.placeholders&&CFG.placeholders.length)?CFG.placeholders:["Ex.: Troca do quadro de distribuição","Ex.: Disjuntor bipolar 40A","Ex.: Mão de obra — instalação de chuveiro","Ex.: Material elétrico (cabos e conectores)","Ex.: Visita técnica e diagnóstico"];

function el(id){return document.getElementById(id)}
function val(id){var e=el(id);return e?e.value.trim():""}
/* Prévia: e-mail/CNPJ longos quebram nos pontos naturais (@ . / -) em vez de no meio da palavra; só a prévia, o PDF usa os valores originais. */
function linhaPrevia(s){return esc(s).replace(/([@._\/-])/g,"$1<wbr>")}
function hojeISO(){var d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
/* Aceita "1.234,56", "1234,56", "1234.56" e "1.234". Inválido ou negativo vira 0. */
function parseNum(s){
  if(s===null||s===undefined)return 0;
  s=(""+s).replace(/[\u0300-\u036f]/g,"");
  if(!s)return 0;
  var temVirgula=s.indexOf(",")>-1,temPonto=s.indexOf(".")>-1;
  if(temVirgula&&temPonto)s=s.replace(/\./g,"").replace(",",".");
  else if(temVirgula)s=s.replace(",",".");
  else if(temPonto&&/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");
  var n=parseFloat(s);
  if(isNaN(n)||n<0)return 0;
  return n;
}
function fmtQtd(n){
  if(Math.round(n)===n)return ""+Math.round(n);
  return fmtBR(n,2).replace(/0+$/,"").replace(/,$/,"");
}
function dataBR(iso){
  if(!iso)return "";
  var p=iso.split("-");if(p.length!==3)return "";
  return p[2]+"/"+p[1]+"/"+p[0];
}
function vencimento(){
  var iso=val("o-data"),dias=parseInt(val("o-validade"),10);
  if(!iso||isNaN(dias)||dias<0)return null;
  var d=new Date(iso+"T12:00:00");if(isNaN(d.getTime()))return null;
  d.setDate(d.getDate()+dias);
  return {dias:dias,data:d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
}

/* ---------- itens ---------- */
function novaLinha(dados){
  dados=dados||{};
  var idx=el("o-itens").children.length;
  var div=document.createElement("div");div.className="orc-item";
  div.innerHTML=
    '<div class="oi-desc"><span class="oi-lab">Descrição</span><input type="text" class="oi-in-desc" placeholder="'+exemplos[idx%exemplos.length]+'" aria-label="Descrição do item" /></div>'+
    '<div class="oi-qtd"><span class="oi-lab">Qtd.</span><input type="text" class="oi-in-qtd" inputmode="decimal" placeholder="1" aria-label="Quantidade" /></div>'+
    '<div class="oi-unit"><span class="oi-lab">Valor unit. (R$)</span><input type="text" class="oi-in-unit" inputmode="decimal" placeholder="R$ 0,00" aria-label="Valor unitário em reais" /></div>'+
    '<div class="oi-total" aria-label="Total da linha">R$ 0,00</div>'+
    '<div class="oi-acts">'+
      '<button type="button" class="oi-up" title="Mover para cima" aria-label="Mover item para cima">↑</button>'+
      '<button type="button" class="oi-down" title="Mover para baixo" aria-label="Mover item para baixo">↓</button>'+
      '<button type="button" class="oi-remove" title="Remover item" aria-label="Remover item">✕ Remover</button>'+
    '</div>';
  div.querySelector(".oi-in-desc").value=dados.desc||"";
  div.querySelector(".oi-in-qtd").value=dados.qtd||"";
  div.querySelector(".oi-in-unit").value=dados.unit||"";
  div.querySelector(".oi-remove").addEventListener("click",function(){
    div.remove();
    if(!el("o-itens").children.length)novaLinha();
    atualizar();
  });
  div.querySelector(".oi-up").addEventListener("click",function(){
    var prev=div.previousElementSibling;
    if(prev){div.parentNode.insertBefore(div,prev);atualizar();}
  });
  div.querySelector(".oi-down").addEventListener("click",function(){
    var next=div.nextElementSibling;
    if(next){div.parentNode.insertBefore(next,div);atualizar();}
  });
  el("o-itens").appendChild(div);
  return div;
}
function criarItensIniciais(){
  if(CFG.itens&&CFG.itens.length){
    CFG.itens.forEach(function(it){novaLinha({desc:it.desc,qtd:it.qtd,unit:""})});
  }else{novaLinha();novaLinha();novaLinha();}
}
function lerItens(){
  var itens=[];
  Array.prototype.forEach.call(el("o-itens").children,function(div){
    var desc=div.querySelector(".oi-in-desc").value.trim();
    var qtdTxt=div.querySelector(".oi-in-qtd").value.trim();
    var unitTxt=div.querySelector(".oi-in-unit").value.trim();
    var qtd=qtdTxt===""?1:parseNum(qtdTxt);
    var unit=parseNum(unitTxt);
    itens.push({desc:desc,qtd:qtd,qtdTxt:qtdTxt,unit:unit,unitTxt:unitTxt,total:qtd*unit,div:div});
  });
  return itens;
}
function calcular(itens){
  var subtotal=0;
  itens.forEach(function(it){subtotal+=it.total});
  var descInput=parseNum(val("o-desconto"));
  var desconto=descontoTipo==="pct"?subtotal*Math.min(descInput,100)/100:Math.min(descInput,subtotal);
  if(desconto<0)desconto=0;
  return {subtotal:subtotal,desconto:desconto,descInput:descInput,total:subtotal-desconto};
}

/* ---------- prévia + totais ---------- */
function atualizar(){
  var itens=lerItens();
  itens.forEach(function(it){
    it.div.querySelector(".oi-total").textContent=money(it.total);
  });
  var calc=calcular(itens);
  el("o-subtotal").textContent=money(calc.subtotal);
  el("o-desc-valor").textContent="− "+money(calc.desconto);
  el("o-total").textContent=money(calc.total);

  var venc=vencimento();
  el("o-vencimento").textContent=venc&&venc.dias>0
    ?"Válido por "+venc.dias+(venc.dias===1?" dia":" dias")+" — até "+dataBR(venc.data)+"."
    :(venc?"Sem prazo de validade definido (0 dias).":"");

  /* prévia */
  var emissor=val("o-emissor");
  el("p-emissor").textContent=emissor;
  el("p-emissor").hidden=!emissor;
  var linhas=[];
  if(val("o-tel"))linhas.push(val("o-tel"));
  if(val("o-email"))linhas.push(val("o-email"));
  if(val("o-endereco"))linhas.push(val("o-endereco"));
  if(val("o-doc"))linhas.push("CPF/CNPJ: "+val("o-doc"));
  el("p-emissor-linhas").innerHTML=linhas.map(linhaPrevia).join("<br />");
  var pLogo=el("p-logo");
  if(logoDataUrl){pLogo.src=logoDataUrl;pLogo.hidden=false}else{pLogo.removeAttribute("src");pLogo.hidden=true}
  el("p-numero").textContent=val("o-numero")?"Nº "+val("o-numero"):"";
  el("p-data").textContent=val("o-data")?"Data: "+dataBR(val("o-data")):"";

  var cliente=val("o-cliente"),clienteEmpresa=val("o-cliente-empresa");
  var clLinhas=[];
  if(cliente&&clienteEmpresa)clLinhas.push(clienteEmpresa);
  if(val("o-cliente-doc"))clLinhas.push("CPF/CNPJ: "+val("o-cliente-doc"));
  if(val("o-cliente-tel"))clLinhas.push(val("o-cliente-tel"));
  if(val("o-cliente-end"))clLinhas.push(val("o-cliente-end"));
  el("p-cliente-bloco").hidden=!(cliente||clienteEmpresa||clLinhas.length);
  el("p-cliente").textContent=cliente||clienteEmpresa;
  el("p-cliente-linhas").innerHTML=clLinhas.map(linhaPrevia).join("<br />");

  var visiveis=itens.filter(function(it){return it.desc||it.unit>0});
  var tbody=el("p-itens");
  if(!visiveis.length){
    tbody.innerHTML='<tr><td class="sh-vazio" colspan="4">Os itens que você adicionar aparecem aqui.</td></tr>';
  }else{
    tbody.innerHTML=visiveis.map(function(it){
      return "<tr><td>"+esc(it.desc||"Item")+"</td><td>"+fmtQtd(it.qtd)+"</td><td>"+money(it.unit)+"</td><td><strong>"+money(it.total)+"</strong></td></tr>";
    }).join("");
  }
  el("p-subtotal").textContent=money(calc.subtotal);
  el("p-desconto-row").hidden=!(calc.desconto>0);
  el("p-desconto-lab").textContent=descontoTipo==="pct"&&calc.descInput>0
    ?"Desconto ("+fmtQtd(calc.descInput)+"%)":"Desconto";
  el("p-desconto").textContent="− "+money(calc.desconto);
  el("p-total").textContent=money(calc.total);

  var cond=[];
  if(venc&&venc.dias>0)cond.push("<p><strong>Validade:</strong> "+venc.dias+(venc.dias===1?" dia":" dias")+" (até "+dataBR(venc.data)+")</p>");
  if(val("o-pagamento"))cond.push("<p><strong>Pagamento:</strong> "+esc(val("o-pagamento"))+"</p>");
  if(val("o-prazo"))cond.push("<p><strong>Prazo de execução:</strong> "+esc(val("o-prazo"))+"</p>");
  if(val("o-obs"))cond.push("<p><strong>Observações:</strong> "+esc(val("o-obs")).replace(/\n/g,"<br />")+"</p>");
  el("p-condicoes").innerHTML=cond.join("");

  var rodape=[];
  if(emissor)rodape.push(emissor);
  if(val("o-tel"))rodape.push(val("o-tel"));
  el("p-rodape").textContent=rodape.join(" · ");

  salvarRascunho(itens);
}

/* ---------- rascunho local ---------- */
var salvarTimer=null;
function salvarRascunho(itens){
  if(suprimirSalvar)return;
  clearTimeout(salvarTimer);
  salvarTimer=setTimeout(function(){
    var dados={campos:{},itens:[],descontoTipo:descontoTipo};
    CAMPOS.forEach(function(id){dados.campos[id]=el(id).value});
    (itens||lerItens()).forEach(function(it){
      dados.itens.push({desc:it.desc,qtd:it.qtdTxt,unit:it.unitTxt});
    });
    try{
      var comLogo=JSON.parse(JSON.stringify(dados));
      comLogo.logo=logoDataUrl;
      localStorage.setItem(LS_KEY,JSON.stringify(comLogo));
      if(logoGrande){logoGrande=false;notaLogo();}
    }catch(e){
      /* logo grande demais para o armazenamento: guarda só os textos */
      try{localStorage.setItem(LS_KEY,JSON.stringify(dados));}catch(e2){}
      if(logoDataUrl&&!logoGrande){logoGrande=true;notaLogo();}
    }
  },350);
}
function notaLogo(){
  el("o-logo-nota").textContent=logoGrande
    ?"A logo é grande demais para ficar salva no rascunho deste navegador — ela entra no PDF agora, mas precisará ser enviada de novo se a página recarregar."
    :"Opcional: sem logo, o documento sai limpo só com o seu nome. Com logo, ela aparece no cabeçalho junto do nome da empresa. PNG, JPG ou WebP, sem distorcer.";
}
function restaurarRascunho(){
  var bruto=null;
  try{bruto=localStorage.getItem(LS_KEY)}catch(e){}
  if(!bruto)return false;
  var dados;
  try{dados=JSON.parse(bruto)}catch(e){return false}
  if(!dados||!dados.campos)return false;
  CAMPOS.forEach(function(id){
    if(typeof dados.campos[id]==="string")el(id).value=dados.campos[id];
  });
  if(dados.descontoTipo==="pct"||dados.descontoTipo==="rs")definirTipoDesconto(dados.descontoTipo);
  el("o-itens").innerHTML="";
  if(dados.itens&&dados.itens.length)dados.itens.forEach(function(it){novaLinha(it)});
  else{criarItensIniciais();}
  if(dados.logo)definirLogo(dados.logo);
  var temAlgo=CAMPOS.some(function(id){return el(id).value.trim()&&id!=="o-data"&&id!=="o-validade"})||logoDataUrl;
  if(temAlgo)el("o-rascunho-nota").textContent="Rascunho restaurado deste aparelho. Use “Limpar tudo” para começar do zero.";
  return true;
}

/* ---------- logo ---------- */
function definirLogo(dataUrl){
  logoDataUrl=dataUrl||"";
  var img=el("o-logo-img");
  if(logoDataUrl){
    img.src=logoDataUrl;img.hidden=false;
    el("o-logo-vazio").hidden=true;
    el("o-logo-remover").hidden=false;
    el("o-logo-btn").textContent="Trocar logo";
  }else{
    img.removeAttribute("src");img.hidden=true;
    el("o-logo-vazio").hidden=false;
    el("o-logo-remover").hidden=true;
    el("o-logo-btn").textContent="Enviar logo";
    logoGrande=false;notaLogo();
  }
}
function processarLogo(file){
  if(!file)return;
  var nome=file.name||"logo";
  var LIMITE_LOGO=10*1024*1024;
  if(file.size>LIMITE_LOGO){
    toast("A logo \u201c"+nome+"\u201d tem "+fmtSize(file.size)+" e passa do limite de 10 MB. Reduza a imagem e envie de novo.",true);return;
  }
  var ext=(nome.split(".").pop()||"").toLowerCase();
  var mimeOk=/^image\/(png|jpeg|jpg|webp)$/.test(file.type||"");
  var extOk=["png","jpg","jpeg","webp"].indexOf(ext)>-1;
  var mimeVazioOuGenerico=!file.type||file.type==="application/octet-stream";
  if(!mimeOk&&!(extOk&&mimeVazioOuGenerico)){
    toast("A logo \u201c"+nome+"\u201d não é PNG, JPG ou WebP. Envie a logo em um desses formatos.",true);return;
  }
  function detectarTipo(bytes){
    if(bytes.length>=8&&bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4E&&bytes[3]===0x47)return"image/png";
    if(bytes.length>=3&&bytes[0]===0xFF&&bytes[1]===0xD8&&bytes[2]===0xFF)return"image/jpeg";
    if(bytes.length>=12&&bytes[0]===0x52&&bytes[1]===0x49&&bytes[2]===0x46&&bytes[3]===0x46&&bytes[8]===0x57&&bytes[9]===0x45&&bytes[10]===0x42&&bytes[11]===0x50)return"image/webp";
    return"";
  }
  file.slice(0,16).arrayBuffer().then(function(buf){
    var tipo=detectarTipo(new Uint8Array(buf));
    if(!tipo){
      toast("O arquivo \u201c"+nome+"\u201d não parece ser uma imagem PNG, JPG ou WebP válida. Confira o arquivo e envie de novo.",true);return;
    }
    var reader=new FileReader();
    reader.onload=function(){
      var dataUrl=reader.result;
      /* MIME vazio/genérico: monta o data URL com o tipo detectado no conteúdo. */
      if(typeof dataUrl==="string"&&dataUrl.indexOf("data:"+tipo+";")!==0){
        var virgula=dataUrl.indexOf(",");
        if(virgula>-1)dataUrl="data:"+tipo+";base64"+dataUrl.slice(virgula);
      }
      var img=new Image();
      img.onload=function(){
        var precisaConverter=tipo==="image/webp"||img.naturalWidth>900||img.naturalHeight>900||dataUrl.length>1800000;
        if(!precisaConverter){definirLogo(dataUrl);atualizar();return;}
        /* Reduz e converte para PNG: cabe no PDF e no rascunho. */
        try{
          var escala=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight));
          var canvas=document.createElement("canvas");
          canvas.width=Math.max(1,Math.round(img.naturalWidth*escala));
          canvas.height=Math.max(1,Math.round(img.naturalHeight*escala));
          canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
          definirLogo(canvas.toDataURL("image/png"));
          atualizar();
        }catch(e){
          toast("Não consegui preparar a logo \u201c"+nome+"\u201d. Tente uma imagem menor, em PNG ou JPG.",true);
        }
      };
      img.onerror=function(){toast("Não consegui ler a logo \u201c"+nome+"\u201d. O arquivo pode estar corrompido — tente outro arquivo.",true)};
      img.src=dataUrl;
    };
    reader.onerror=function(){toast("Não consegui ler a logo \u201c"+nome+"\u201d. Tente selecionar o arquivo de novo.",true)};
    reader.readAsDataURL(file);
  }).catch(function(){
    toast("Não consegui ler a logo \u201c"+nome+"\u201d. Tente selecionar o arquivo de novo.",true);
  });
}

/* ---------- desconto ---------- */
function definirTipoDesconto(tipo){
  descontoTipo=tipo;
  el("o-desc-rs").setAttribute("aria-pressed",tipo==="rs"?"true":"false");
  el("o-desc-pct").setAttribute("aria-pressed",tipo==="pct"?"true":"false");
}

/* ---------- PDF ---------- */
/* Helvetica (WinAnsi) não tem emoji nem setas: troca o que não imprime. */
function pdfTexto(s){
  return (""+(s||""))
    .replace(/[“”]/g,'"').replace(/[‘’]/g,"'")
    .replace(/–/g,"-").replace(/…/g,"...")
    .replace(/[^\x20-\x7E\xA0-\xFF—·•]/g,"")
    .replace(/\s+/g," ").trim();
}
function slugCliente(nome){
  var s=(nome||"").normalize("NFD").replace(/[̀-ͯ]/g,"")
    .toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40).replace(/-+$/,"");
  return s?"orcamento-"+s+".pdf":"orcamento.pdf";
}
function gerarPDF(){
  var itens=lerItens().filter(function(it){return it.desc||it.unit>0});
  var comDescricao=itens.filter(function(it){return it.desc});
  var calc=calcular(lerItens());
  if(!comDescricao.length){
    toast("Adicione pelo menos um item com descrição e valor antes de gerar.",true);
    var primeiro=el("o-itens").querySelector(".oi-in-desc");
    if(primeiro)primeiro.focus();
    return;
  }
  if(calc.subtotal<=0){
    toast("Informe o valor de pelo menos um item antes de gerar.",true);
    return;
  }
  if(typeof PDFLib==="undefined"){
    toast("A biblioteca de PDF ainda está carregando. Tente de novo em instantes.",true);
    return;
  }
  setP(40,"Gerando o orçamento em PDF…");
  var emissor=val("o-emissor"),cliente=val("o-cliente"),clienteEmpresa=val("o-cliente-empresa"),numero=val("o-numero");
  var venc=vencimento();

  PDFLib.PDFDocument.create().then(function(pdf){
    return Promise.all([
      pdf.embedFont(PDFLib.StandardFonts.Helvetica),
      pdf.embedFont(PDFLib.StandardFonts.HelveticaBold)
    ]).then(function(fontes){
      var font=fontes[0],bold=fontes[1];
      var logoPromise=Promise.resolve(null),logoFalhou=false;
      if(logoDataUrl){
        try{
          var base64=logoDataUrl.split(",")[1]||"";
          var bin=atob(base64),bytes=new Uint8Array(bin.length);
          for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
          logoPromise=(logoDataUrl.indexOf("image/jpeg")>-1||logoDataUrl.indexOf("image/jpg")>-1)
            ?pdf.embedJpg(bytes):pdf.embedPng(bytes);
          logoPromise=logoPromise.catch(function(){logoFalhou=true;return null});
        }catch(e){logoFalhou=true;logoPromise=Promise.resolve(null)}
      }
      return logoPromise.then(function(logo){
        window.__orcLogoFalhou=logoFalhou;
        var W=595.28,H=841.89,M=48,LARG=W-2*M;
        var ink=PDFLib.rgb(0.09,0.10,0.10),grey=PDFLib.rgb(0.38,0.40,0.40),
            brand=PDFLib.rgb(0.91,0.29,0.06),linha=PDFLib.rgb(0.88,0.88,0.87),
            zebra=PDFLib.rgb(0.968,0.968,0.96),soft=PDFLib.rgb(0.992,0.925,0.89),
            branco=PDFLib.rgb(1,1,1);
        var page=null,y=0;
        function wrap(texto,f,size,maxW){
          var palavras=pdfTexto(texto).split(" "),linhas=[],atual="";
          palavras.forEach(function(p){
            var teste=atual?atual+" "+p:p;
            if(f.widthOfTextAtSize(teste,size)>maxW&&atual){linhas.push(atual);atual=p}
            else atual=teste;
          });
          if(atual)linhas.push(atual);
          return linhas.length?linhas:[""];
        }
        function textoDir(t,xDir,yy,size,f,cor){
          t=pdfTexto(t);
          page.drawText(t,{x:xDir-f.widthOfTextAtSize(t,size),y:yy,size:size,font:f,color:cor||ink});
        }
        function cabecalhoTabela(){
          page.drawRectangle({x:M,y:y-22,width:LARG,height:22,color:ink});
          page.drawText("Descrição",{x:M+8,y:y-15,size:10,font:bold,color:branco});
          textoDir("Qtd.",M+332,y-15,10,bold,branco);
          textoDir("Valor unit.",M+412,y-15,10,bold,branco);
          textoDir("Total",M+LARG-8,y-15,10,bold,branco);
          y-=22;
        }
        function novaPagina(continuacao){
          page=pdf.addPage([W,H]);
          y=H-M;
          if(continuacao){
            var rotulo="Orçamento"+(numero?" Nº "+numero:"")+" (continuação)";
            page.drawText(pdfTexto(rotulo),{x:M,y:y-12,size:10,font:bold,color:grey});
            y-=30;
            cabecalhoTabela();
          }
        }

        novaPagina(false);
        /* cabeçalho: logo + emissor à esquerda, título à direita */
        var xTexto=M,topo=y;
        if(logo){
          var escala=Math.min(132/logo.width,58/logo.height,1);
          var lw=logo.width*escala,lh=logo.height*escala;
          page.drawImage(logo,{x:M,y:topo-lh,width:lw,height:lh});
          xTexto=M+lw+14;
        }
        var maxTexto=Math.max(140,W-M-168-xTexto);
        var yE=topo-15;
        if(emissor){
          wrap(emissor,bold,16,maxTexto).forEach(function(l){
            page.drawText(l,{x:xTexto,y:yE,size:16,font:bold,color:ink});yE-=20;
          });
        }
        var linhasEmissor=[];
        if(val("o-tel"))linhasEmissor.push(val("o-tel"));
        if(val("o-email"))linhasEmissor.push(val("o-email"));
        if(val("o-endereco"))linhasEmissor.push(val("o-endereco"));
        if(val("o-doc"))linhasEmissor.push("CPF/CNPJ: "+val("o-doc"));
        linhasEmissor.forEach(function(l){
          wrap(l,font,10.5,maxTexto).forEach(function(parte){
            page.drawText(parte,{x:xTexto,y:yE,size:10.5,font:font,color:grey});yE-=14.5;
          });
        });
        textoDir("ORÇAMENTO",W-M,topo-23,22,bold,ink);
        var yT=topo-42;
        if(numero){textoDir("Nº "+numero,W-M,yT,11,font,grey);yT-=16;}
        if(val("o-data")){textoDir("Data: "+dataBR(val("o-data")),W-M,yT,11,font,grey);yT-=16;}
        y=Math.min(yE,yT)-10;
        page.drawRectangle({x:M,y:y,width:LARG,height:2.4,color:brand});
        y-=26;

        /* cliente */
        var clLinhas=[];
        if(cliente&&clienteEmpresa)clLinhas.push(clienteEmpresa);
        if(val("o-cliente-doc"))clLinhas.push("CPF/CNPJ: "+val("o-cliente-doc"));
        if(val("o-cliente-tel"))clLinhas.push(val("o-cliente-tel"));
        if(val("o-cliente-end"))clLinhas.push(val("o-cliente-end"));
        if(cliente||clienteEmpresa||clLinhas.length){
          page.drawText("CLIENTE",{x:M,y:y,size:9,font:bold,color:grey});y-=17;
          wrap(cliente||clienteEmpresa,bold,12.5,LARG).forEach(function(l){
            page.drawText(l,{x:M,y:y,size:12.5,font:bold,color:ink});y-=17;
          });
          clLinhas.forEach(function(l){
            wrap(l,font,10.5,LARG).forEach(function(parte){
              page.drawText(parte,{x:M,y:y,size:10.5,font:font,color:grey});y-=14.5;
            });
          });
          y-=10;
        }

        /* tabela de itens */
        cabecalhoTabela();
        itens.forEach(function(it,idx){
          var descLinhas=wrap(it.desc||"Item",font,11.5,268);
          var altura=Math.max(25,descLinhas.length*15+10);
          if(y-altura<96){novaPagina(true);}
          if(idx%2===1)page.drawRectangle({x:M,y:y-altura,width:LARG,height:altura,color:zebra});
          var yLinha=y-17;
          descLinhas.forEach(function(l){
            page.drawText(l,{x:M+8,y:yLinha,size:11.5,font:font,color:ink});yLinha-=15;
          });
          textoDir(fmtQtd(it.qtd),M+332,y-17,11.5,font);
          textoDir(money(it.unit),M+412,y-17,11.5,font);
          textoDir(money(it.total),M+LARG-8,y-17,11.5,bold);
          y-=altura;
          page.drawLine({start:{x:M,y:y},end:{x:M+LARG,y:y},thickness:0.7,color:linha});
        });

        /* totais + condições: bloco final, quebra junto se não couber */
        var condLinhas=[];
        if(venc&&venc.dias>0)condLinhas.push(["Validade: ",venc.dias+(venc.dias===1?" dia":" dias")+" (até "+dataBR(venc.data)+")"]);
        if(val("o-pagamento"))condLinhas.push(["Pagamento: ",val("o-pagamento")]);
        if(val("o-prazo"))condLinhas.push(["Prazo de execução: ",val("o-prazo")]);
        if(val("o-obs"))condLinhas.push(["Observações: ",val("o-obs")]);
        var condAltura=0;
        condLinhas.forEach(function(c){condAltura+=wrap(c[0]+c[1],font,11,LARG).length*15+4});
        var blocoAltura=86+condAltura+70;
        if(y-blocoAltura<70)novaPagina(false);

        y-=14;
        var xTot=W-M-232;
        page.drawText("Subtotal",{x:xTot,y:y,size:11,font:font,color:grey});
        textoDir(money(calc.subtotal),W-M,y,11,font);y-=19;
        if(calc.desconto>0){
          var rotuloDesc=descontoTipo==="pct"&&calc.descInput>0
            ?"Desconto ("+fmtQtd(calc.descInput)+"%)":"Desconto";
          page.drawText(pdfTexto(rotuloDesc),{x:xTot,y:y,size:11,font:font,color:grey});
          textoDir("- "+money(calc.desconto),W-M,y,11,font);y-=19;
        }
        page.drawRectangle({x:xTot-10,y:y-26,width:242,height:38,color:soft});
        page.drawText("TOTAL",{x:xTot,y:y-14,size:13.5,font:bold,color:ink});
        textoDir(money(calc.total),W-M-2,y-14,16,bold,ink);
        y-=56;

        condLinhas.forEach(function(c){
          wrap(c[0]+c[1],font,11,LARG).forEach(function(l){
            if(y<86)novaPagina(false);
            page.drawText(l,{x:M,y:y,size:11,font:font,color:ink});y-=15;
          });
          y-=4;
        });

        /* aceite do cliente */
        if(y<120)novaPagina(false);
        y-=26;
        page.drawLine({start:{x:M,y:y},end:{x:M+240,y:y},thickness:0.9,color:ink});
        page.drawText("Aceite do cliente — assinatura e data",{x:M,y:y-16,size:9.5,font:font,color:grey});

        /* rodapé em todas as páginas */
        var paginas=pdf.getPages();
        var rodape=[emissor,val("o-tel")].filter(Boolean).join(" · ");
        paginas.forEach(function(p,i){
          if(rodape){
            var t=pdfTexto(rodape);
            p.drawText(t,{x:(W-font.widthOfTextAtSize(t,8.5))/2,y:36,size:8.5,font:font,color:grey});
          }
          var numPag="Página "+(i+1)+" de "+paginas.length;
          p.drawText(numPag,{x:W-M-font.widthOfTextAtSize(numPag,8.5),y:36,size:8.5,font:font,color:grey});
        });
        return pdf.save();
      });
    });
  }).then(function(bytes){
    showResult(new Blob([bytes],{type:"application/pdf"}),slugCliente(cliente||clienteEmpresa),
      "Total de "+money(calc.total)+(venc&&venc.dias>0?" · válido até "+dataBR(venc.data):"")+". Envie para o cliente pelo WhatsApp ou e-mail.");
    if(window.__orcLogoFalhou){window.__orcLogoFalhou=false;toast("O PDF foi gerado SEM a logo: não foi possível embutir a imagem enviada. Envie a logo em PNG ou JPG e gere de novo para ela aparecer.",true)}
  }).catch(function(e){
    hideP();toast("Não foi possível gerar o orçamento. Causa provável: logo muito grande/corrompida ou texto com caractere especial (emoji/símbolo) — remova a logo ou simplifique os textos e tente de novo."+(e&&e.message?" (detalhe: "+String(e.message).slice(0,120)+")":""),true);
  });
}

/* ---------- ligar tudo ---------- */
el("o-data").value=hojeISO();
criarItensIniciais();
restaurarRascunho();
if(!el("o-data").value)el("o-data").value=hojeISO();
atualizar();

el("o-itens").addEventListener("input",atualizar);
CAMPOS.forEach(function(id){el(id).addEventListener("input",atualizar)});
el("o-add").addEventListener("click",function(){
  var linha=novaLinha();
  atualizar();
  linha.querySelector(".oi-in-desc").focus();
});
el("o-desc-rs").addEventListener("click",function(){definirTipoDesconto("rs");atualizar()});
el("o-desc-pct").addEventListener("click",function(){definirTipoDesconto("pct");atualizar()});
el("o-logo").addEventListener("change",function(){
  processarLogo(this.files&&this.files[0]);
  this.value="";
});
el("o-logo-remover").addEventListener("click",function(){definirLogo("");atualizar()});
el("btn-process").addEventListener("click",gerarPDF);

var suprimirSalvar=false;
var limparArmado=false,limparTimer=null;
el("o-limpar").addEventListener("click",function(){
  var btn=el("o-limpar");
  if(!limparArmado){
    limparArmado=true;
    btn.textContent="Tem certeza? Toque de novo para limpar";
    clearTimeout(limparTimer);
    limparTimer=setTimeout(function(){
      limparArmado=false;btn.textContent="Limpar tudo";
    },4000);
    return;
  }
  clearTimeout(limparTimer);limparArmado=false;btn.textContent="Limpar tudo";
  try{localStorage.removeItem(LS_KEY)}catch(e){}
  CAMPOS.forEach(function(id){el(id).value=""});
  el("o-data").value=hojeISO();
  el("o-validade").value="15";
  definirTipoDesconto("rs");
  definirLogo("");
  el("o-itens").innerHTML="";
  criarItensIniciais();
  el("o-rascunho-nota").textContent="";
  var res=el("result");if(res)res.classList.remove("show");
  suprimirSalvar=true;
  atualizar();
  suprimirSalvar=false;
  toast("Tudo limpo. Formulário pronto para um novo orçamento.");
});
})();
