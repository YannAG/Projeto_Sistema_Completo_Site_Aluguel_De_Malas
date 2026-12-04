const $ = sel => document.querySelector(sel);
const all = sel => [...document.querySelectorAll(sel)];
const params = new URLSearchParams(location.search);
const pagina = document.body.dataset.page;
const html = value => String(value ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const texto = (sel,value) => { $(sel).textContent=value; };
const normalizar = value => String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
const href = (path, fields) => path+'?'+new URLSearchParams(fields);
const arquivo = location.protocol==='file:';

async function api(path, data, chave, metodo=data?'POST':'GET') {
  const headers={};
  if(data)headers['Content-Type']='application/json';
  if(chave)headers.Authorization='Bearer '+chave;
  let resposta;
  try { resposta=await fetch(path,{method:metodo,headers,body:data?JSON.stringify(data):undefined}); }
  catch { throw new Error('Não foi possível conectar ao servidor local.'); }
  const json=await resposta.json().catch(()=>null);
  if(!resposta.ok || json===null) throw Object.assign(new Error(json?.erro || 'Não foi possível concluir a operação.'),{status:resposta.status});
  return json;
}
function valorOpcao(item,campos) {
  return {
    id:item.id,
    tamanho:item.tamanhos.includes(campos.get('tamanho'))?campos.get('tamanho'):item.tamanho,
    cor:item.cores.includes(campos.get('cor'))?campos.get('cor'):item.cor
  };
}
async function obterMalas() {
  if(arquivo)return malas;
  return api('/api/malas');
}
function opcoes(obj) {
  return Object.keys(obj).map(k=>'<option>'+html(k)+'</option>').join('');
}
function desenharLista(elemento, itens) {
  elemento.querySelectorAll('canvas').forEach((c,i)=>mala3D(c,itens[i]));
}

function carrossel() {
  const slides=[
    ['Sua viagem começa com a mala certa.','Escolha o tamanho, reserve online e devolva quando voltar.'],
    ['Mais espaço para as boas lembranças.','Alugue apenas nos dias em que precisar de bagagem.'],
    ['Uma mala pronta para viajar de novo.','Depois de cada devolução, a mala passa por higienização e revisão.']
  ];
  const movimento=matchMedia('(prefers-reduced-motion: reduce)');
  const hero=$('.hero'), pause=$('.pause');
  let indice=0, pausado=movimento.matches, timer;
  function escolher(n, manual=false) {
    indice=(n+slides.length)%slides.length;
    all('.hero-photo').forEach((img,i)=>img.hidden=i!==indice);
    all('[data-slide]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===indice)));
    texto('#hero-title',slides[indice][0]);
    texto('#hero-description',slides[indice][1]);
    if(manual) $('.hero-copy').setAttribute('aria-live','polite');
  }
  function agendar() {
    clearInterval(timer);
    if(!pausado && !document.hidden && !hero.matches(':hover,:focus-within')) {
      $('.hero-copy').removeAttribute('aria-live');
      timer=setInterval(()=>escolher(indice+1),6800);
    }
  }
  function atualizar() {pause.textContent=pausado?'Reproduzir':'Pausar';agendar();}
  all('[data-dir]').forEach(b=>b.onclick=()=>escolher(indice+Number(b.dataset.dir),true));
  all('[data-slide]').forEach(b=>b.onclick=()=>escolher(Number(b.dataset.slide),true));
  pause.onclick=()=>{pausado=!pausado;atualizar();};
  for(const event of ['mouseenter','mouseleave','focusin','focusout'])hero.addEventListener(event,()=>setTimeout(agendar,0));
  document.addEventListener('visibilitychange',agendar);
  movimento.addEventListener('change',()=>{pausado=movimento.matches;atualizar();});
  atualizar();
}
function vitrine(itens) {
  const root=$('#vitrine');
  if(!root)return;
  const destaque=Object.keys(tamanhos).map(t=>itens.find(i=>i.tamanho===t)).filter(Boolean);
  if(!destaque.length) {root.textContent='Nenhum modelo disponível para consulta.';return;}
  root.innerHTML='<div class="vitrine-head"><p>Guia de tamanhos</p><div class="carousel-controls"><button type="button" aria-label="Modelos anteriores">←</button><button type="button" aria-label="Próximos modelos">→</button></div></div><div class="stream" tabindex="0" aria-label="Vitrine de tamanhos">'+destaque.map(item=>{
    const t=tamanhos[item.tamanho];
    return `<article class="feature"><div class="stage"><canvas width="390" height="365" aria-hidden="true"></canvas></div><div><p class="eyebrow">TAMANHO ${item.tamanho} · ${t.litros} L</p><h3>${html(t.uso)}</h3><p>${html(t.medidas)} · ${moeda(t.diaria)}/dia</p><a class="btn" href="${html(href('reserva.html',{id:item.id,tamanho:item.tamanho,cor:item.cor}))}">Reservar tamanho ${item.tamanho}</a></div></article>`;
  }).join('')+'</div>';
  const stream=$('.stream'), botoes=all('.carousel-controls button');
  botoes.forEach((b,i)=>b.onclick=()=>stream.scrollBy({left:stream.firstElementChild.getBoundingClientRect().width*(i?1:-1)+16*(i?1:-1),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
  desenharLista(stream,destaque);
}
async function catalogo() {
  const dados=await obterMalas();
  vitrine(dados);
  const form=$('#filtros');
  form.elements.tamanho.insertAdjacentHTML('beforeend',opcoes(tamanhos));
  form.elements.cor.insertAdjacentHTML('beforeend',opcoes(cores));
  form.elements.q.value=params.get('q')||'';
  function render() {
    const q=normalizar(form.elements.q.value), t=form.elements.tamanho.value, c=form.elements.cor.value;
    const filtradas=dados.filter(m=>(!t||m.tamanhos.includes(t))&&(!c||m.cores.includes(c))&&
      (!q||normalizar([m.nome,m.marca,m.tamanho,m.cor,...m.cores].join(' ')).includes(q)))
      .map(m=>({...m,tamanho:t||m.tamanho,cor:c||m.cor}));
    texto('#contador',filtradas.length ? `${filtradas.length} ${filtradas.length===1?'modelo encontrado':'modelos encontrados'}`:'Nenhum modelo encontrado. Experimente mudar ou limpar os filtros.');
    const root=$('#catalogo');
    root.innerHTML=filtradas.map(m=>{
      const t=tamanhos[m.tamanho];
      return `<article class="product"><div class="stage"><canvas width="340" height="280" aria-hidden="true"></canvas></div><div class="product-copy"><p class="eyebrow">${html(m.marca)}</p><h3>${html(m.nome)}</h3><p class="hint">${m.tamanho} · ${html(m.cor)} · ${t.litros} L</p><p>${html(t.uso)}</p><p class="price">${moeda(t.diaria)} <small>/ dia</small></p><a class="btn outline" aria-label="Ver detalhes de ${html(m.marca+' '+m.nome)}" href="${html(href('detalhes.html',{id:m.id,tamanho:m.tamanho,cor:m.cor}))}">Ver detalhes ↗</a></div></article>`;
    }).join('');
    desenharLista(root,filtradas);
  }
  form.onsubmit=e=>{e.preventDefault();render();};
  form.addEventListener('input',render);
  form.addEventListener('reset',()=>setTimeout(render,0));
  render();
  if(form.elements.q.value)$('#todos').scrollIntoView();
}
async function detalhes() {
  const item=(await obterMalas()).find(m=>m.id===params.get('id'));
  if(!item)throw new Error('Mala indisponível. Volte ao catálogo e escolha outro modelo.');
  const selecao=valorOpcao(item,params), canvas=$('#modelo'), giro=$('#giro'), interior=$('#interior');
  const viewer=mala3D(canvas,{...item,...selecao},{interativo:true});
  let aberta=false;
  texto('#marca',item.marca);texto('#nome',item.nome);
  $('#tamanhos').innerHTML=item.tamanhos.map(t=>`<button type="button" data-tamanho="${t}" aria-label="Tamanho ${t}">${t}</button>`).join('');
  $('#cores').innerHTML=item.cores.map(c=>`<button type="button" data-cor="${c}" aria-label="${c}" title="${c}" style="--cor:${cores[c]}"></button>`).join('');
  function atualizar() {
    const t=tamanhos[selecao.tamanho];
    all('[data-tamanho]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tamanho===selecao.tamanho)));
    all('[data-cor]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cor===selecao.cor)));
    texto('#uso',t.uso);texto('#cor-atual',selecao.cor);texto('#medidas',`${t.medidas} · aproximadamente ${t.litros} L`);
    texto('#diaria',moeda(t.diaria)+' / dia');
    $('#reservar').href=href('reserva.html',selecao);
    canvas.setAttribute('aria-label',`Mala ${item.nome}, tamanho ${selecao.tamanho}, cor ${selecao.cor}, ${aberta?'interior':'exterior'}`);
    viewer.atualizar({cor:cores[selecao.cor],tamanho:selecao.tamanho});
  }
  function alertar() {
    const aviso=$('#parabens');
    aviso.classList.remove('congrat');
    requestAnimationFrame(()=>requestAnimationFrame(()=>aviso.classList.add('congrat')));
  }
  all('[data-tamanho]').forEach(b=>b.onclick=()=>{selecao.tamanho=b.dataset.tamanho;atualizar();alertar();});
  all('[data-cor]').forEach(b=>b.onclick=()=>{selecao.cor=b.dataset.cor;atualizar();alertar();});
  giro.oninput=()=>viewer.atualizar({angulo:Number(giro.value)});
  canvas.addEventListener('giro',e=>giro.value=e.detail);
  interior.onclick=()=>{
    aberta=!aberta;
    interior.setAttribute('aria-pressed',String(aberta));
    interior.textContent=aberta?'Ver exterior':'Ver interior';
    giro.value=aberta?0:-30;
    viewer.atualizar({aberta,angulo:Number(giro.value)});
    atualizar();
  };
  $('#detalhe-estado').hidden=true;$('#detalhe').hidden=false;
  atualizar();
}
async function reserva() {
  const item=(await obterMalas()).find(m=>m.id===params.get('id'));
  if(!item)throw new Error('Selecione uma mala no catálogo para abrir a reserva.');
  const escolha=valorOpcao(item,params), t=tamanhos[escolha.tamanho], form=$('#reserva');
  const campos=form.elements, revisao=$('#revisao'), feedback=$('#reserva-feedback');
  const nome=item.marca+' '+item.nome+' · '+escolha.tamanho+' · '+escolha.cor;
  campos.retirada.min=hoje();
  texto('#resumo-modelo',nome);texto('#resumo-diaria',moeda(t.diaria));$('#editar-modelo').href=href('detalhes.html',escolha);
  let pronto=false, enviando=false;
  const transacao=crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(18))].map(v=>v.toString(16).padStart(2,'0')).join('');
  function avaliar() {
    const inicio=dia(campos.retirada.value), dias=dia(campos.devolucao.value)-inicio;
    campos.devolucao.min=Number.isFinite(inicio)?new Date((inicio+14)*86400000).toISOString().slice(0,10):hoje();
    const ok=Number.isInteger(dias)&&dias>=14&&inicio>=dia(hoje());
    const aviso=!Number.isFinite(dias)?'Mínimo de 14 dias de aluguel.':ok?`${dias} dias de locação.`:'Escolha uma retirada a partir de hoje e uma devolução pelo menos 14 dias depois.';
    campos.devolucao.setCustomValidity(Number.isFinite(dias)&&!ok?aviso:'');
    texto('#datas-mensagem',aviso);
    texto('#resumo-dias',ok?`${dias} dias`:'—');
    texto('#resumo-total',ok?moeda(dias*t.diaria):'—');
    const entrega=campos.recebimento.value==='delivery';
    $('#endereco-label').hidden=!entrega;
    campos.endereco.disabled=!entrega;
    campos.endereco.required=entrega;
    return ok?dias:0;
  }
  form.addEventListener('input',()=>{pronto=false;revisao.hidden=true;feedback.textContent='';avaliar();});
  $('#revisar').onclick=()=>{
    const dias=avaliar();
    if(!form.reportValidity()||!dias)return;
    pronto=true;
    const data=v=>v.split('-').reverse().join('/');
    texto('#revisao-texto',`${nome}. Retirada em ${data(campos.retirada.value)} às ${campos.horaRetirada.value}. Devolução em ${data(campos.devolucao.value)} às ${campos.horaDevolucao.value}. Locação de ${dias} dias por ${moeda(dias*t.diaria)}.`);
    revisao.hidden=false;revisao.querySelector('button').focus();
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(enviando||!pronto||!avaliar()||!form.reportValidity())return;
    const submit=revisao.querySelector('button');
    enviando=true;submit.disabled=true;feedback.textContent='Registrando a solicitação…';
    try {
      if(arquivo)throw new Error('Abra pelo servidor local para registrar uma solicitação. Consulte o README.');
      const resultado=await api('/api/reservas',{...Object.fromEntries(new FormData(form)),...escolha,transacao});
      location.href=href('confirmacao.html',{protocolo:resultado.protocolo});
    } catch(e) {feedback.textContent=e.message;feedback.classList.add('error');}
    finally {enviando=false;submit.disabled=false;}
  };
  $('#reserva-estado').hidden=true;$('#resumo').hidden=false;form.hidden=false;
  avaliar();
}
async function confirmacao() {
  const ref=params.get('protocolo');
  if(!ref) {texto('#confirmacao','O protocolo aparece após o envio da reserva. Abra o link recebido para acompanhar o status.');return;}
  const rec=await api('/api/ordens/'+encodeURIComponent(ref));
  texto('#titulo-confirmacao','Solicitação registrada');
  texto('#confirmacao',rec.status==='Pendente'?'Sua solicitação aguarda confirmação do atendimento.':`Status da ordem de serviço: ${rec.status}.`);
  const dados=[['Protocolo',rec.protocolo],['Mala',rec.modelo+' · '+rec.tamanho+' · '+rec.cor],['Duração',rec.dias+' dias'],['Valor da locação',moeda(rec.valor)],['Status',rec.status]];
  $('#recibo').innerHTML=dados.map(([chave,valor])=>`<dt>${html(chave)}</dt><dd>${html(valor)}</dd>`).join('');
  $('#recibo').hidden=false;
}
function impacto() {
  const f=$('#simular');
  f.onsubmit=e=>e.preventDefault();
  function atualizar() {
    const n=Number($('#viagens').value), usos=Number($('#reusos').value), peso=Math.min(25,Math.max(0,Number($('#peso').value)||0));
    const aluguel=Math.ceil(n/usos), evitadas=n-aluguel;
    texto('#viagens-label',n);texto('#reusos-label',usos);
    texto('#evitadas',evitadas+(evitadas===1?' mala':' malas'));
    texto('#peso-evitado',`Equivalente a ${(evitadas*peso).toLocaleString('pt-BR',{maximumFractionDigits:1})} kg de produtos que poderiam deixar de ser comprados no cenário escolhido.`);
    texto('#total-individual',n);texto('#total-aluguel',aluguel);
    $('#bar-aluguel').style.width=(100*aluguel/n)+'%';
    $('.chart').setAttribute('aria-label',`Simulação: ${n} malas por compra individual e ${aluguel} no aluguel compartilhado.`);
  }
  f.addEventListener('input',atualizar);atualizar();
}
document.documentElement.classList.add('js');
$('.menu-toggle').onclick=()=>{
  const aberto=$('#nav').classList.toggle('is-open');
  $('.menu-toggle').setAttribute('aria-expanded',String(aberto));
};
all('.project-nav a').find(a=>a.href.split('/').pop()===location.pathname.split('/').pop())?.setAttribute('aria-current','page');
const inicios={home:async()=>{carrossel();vitrine(await obterMalas());},catalogo,detalhes,reserva,confirmacao,impacto};
if(inicios[pagina])Promise.resolve().then(inicios[pagina]).catch(e=>{
  const alvo=$('#detalhe-estado')||$('#reserva-estado')||$('#confirmacao')||$('#contador')||$('#vitrine');
  if(alvo){alvo.textContent=e.message;alvo.classList.add('error');}
});
