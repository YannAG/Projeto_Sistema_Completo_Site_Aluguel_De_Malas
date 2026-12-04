(()=>{
  const login=$('#login'), painel=$('#painel'), busca=$('#consulta'), status=$('#gestao-status');
  let chave=sessionStorage.getItem('go-take-gestao')||'', tela='clientes', dados;
  const rotulos={clientes:'Clientes',malas:'Malas',orcamentos:'Orçamentos',ordens:'Ordens de serviço'};
  function aviso(msg) {status.hidden=false;status.textContent=msg;}
  function opcoesDe(lista,rotulo,valor=i=>i.id) {
    return lista.map(i=>`<option value="${html(valor(i))}">${html(rotulo(i))}</option>`).join('');
  }
  const labelCliente=c=>c.nome+' · '+c.email;
  const labelMala=m=>m.marca+' '+m.nome;
  const entrada=(label,name,attrs='')=>`<label>${label}<input name="${name}" ${attrs} required></label>`;
  const seletor=(label,name,options)=>`<label>${label}<select name="${name}" required><option value="">Selecione</option>${options}</select></label>`;
  const seletorSimples=(label,name,options)=>`<label>${label}<select name="${name}" required>${options}</select></label>`;

  function formulario() {
    const out=$('#admin-form');
    let controls='', titulo='', botao='';
    if(tela==='clientes') {
      titulo='Cadastrar cliente';botao='Salvar cliente';
      controls=entrada('Nome completo','nome','minlength="3" maxlength="100"')+
        entrada('E-mail','email','type="email" maxlength="160"')+entrada('Telefone','telefone','type="tel" maxlength="22"');
    } else if(tela==='malas') {
      titulo='Cadastrar mala';botao='Salvar mala';
      controls=entrada('Nome do modelo','nome','minlength="2" maxlength="100"')+entrada('Marca','marca','minlength="2" maxlength="80"')+
        seletorSimples('Tamanho','tamanho',opcoes(tamanhos))+seletorSimples('Cor','cor',opcoes(cores))+
        entrada('Unidades disponíveis','estoque','type="number" min="1" max="1000" value="1"');
    } else if(tela==='orcamentos') {
      titulo='Elaborar orçamento';botao='Salvar orçamento';
      if(!dados.clientes.length) {out.innerHTML='<h2>Elaborar orçamento</h2><p>Cadastre pelo menos um cliente para começar.</p>';return;}
      controls=seletor('Cliente','clienteId',opcoesDe(dados.clientes,labelCliente))+
        seletor('Modelo','malaId',opcoesDe(dados.malas.filter(m=>m.ativa),labelMala))+
        seletor('Tamanho','tamanho','')+seletor('Cor','cor','')+
        '<div class="form-grid">'+entrada('Retirada','retirada',`type="date" min="${hoje()}"`)+entrada('Devolução','devolucao',`type="date" min="${hoje()}"`)+
        entrada('Hora de retirada','horaRetirada','type="time"')+entrada('Hora de devolução','horaDevolucao','type="time"')+'</div>'+
        seletorSimples('Recebimento','recebimento','<option value="parceiro">Retirada com parceiro</option><option value="delivery">Entrega por delivery</option>')+
        '<label id="endereco-gestao" hidden>Endereço de entrega<input name="endereco" maxlength="200"></label><p class="notice" id="previa">Informe as datas para calcular o total.</p>';
    } else {
      titulo='Gerar ordem de serviço';botao='Gerar OS';
      const usados=new Set(dados.ordens.map(o=>o.orcamentoId));
      const pendentes=dados.orcamentos.filter(r=>!usados.has(r.id));
      if(!pendentes.length) {out.innerHTML='<h2>Gerar ordem de serviço</h2><p>Crie um orçamento para gerar uma nova OS. Reservas pelo catálogo já geram uma OS automaticamente.</p>';return;}
      controls=seletor('Orçamento','orcamentoId',opcoesDe(pendentes,r=>r.modelo+' · '+r.retirada+' · '+moeda(r.valor)));
    }
    out.innerHTML=`<h2>${titulo}</h2><form>${controls}<button class="btn">${botao}</button></form>`;
    const form=out.querySelector('form'), campos=form.elements;
    if(tela==='orcamentos') {
      campos.malaId.onchange=()=>{
        const m=dados.malas.find(i=>i.id===campos.malaId.value);
        campos.tamanho.innerHTML=m?opcoesDe(m.tamanhos,v=>v,v=>v):'<option value="">Selecione</option>';
        campos.cor.innerHTML=m?opcoesDe(m.cores,v=>v,v=>v):'<option value="">Selecione</option>';
        if(m){campos.tamanho.value=m.tamanho;campos.cor.value=m.cor;}
        form.oninput();
      };
      form.oninput=()=>{
        const inicio=dia(campos.retirada.value), dias=dia(campos.devolucao.value)-inicio;
        const t=tamanhos[campos.tamanho.value];
        const entrega=campos.recebimento.value==='delivery';
        $('#endereco-gestao').hidden=!entrega;
        campos.endereco.disabled=!entrega;
        campos.endereco.required=entrega;
        campos.devolucao.min=Number.isFinite(inicio)?new Date((inicio+14)*86400000).toISOString().slice(0,10):hoje();
        texto('#previa',t&&dias>=14?`${dias} dias · ${moeda(dias*t.diaria)}`:'Selecione o tamanho e informe um período de pelo menos 14 dias.');
      };
      form.oninput();
    }
    form.onsubmit=async e=>{
      e.preventDefault();
      const tipo=tela, b=form.querySelector('button');
      b.disabled=true;
      try {
        const item=await api('/api/gestao/'+tipo,Object.fromEntries(new FormData(form)),chave);
        await atualizar();
        aviso(tipo==='ordens'?`Ordem ${item.protocolo} registrada no servidor.`:'Registro salvo.');
      } catch(e) {tratar(e);}
      finally {b.disabled=false;}
    };
  }
  function listar() {
    const q=normalizar(busca.value);
    const root=$('#registros');
    const itens=dados[tela].filter(r=>normalizar([...Object.values(r), dados.clientes.find(c=>c.id===r.clienteId)?.nome].join(' ')).includes(q));
    root.innerHTML=itens.map(r=>{
      let titulo, resumo, mais='';
      if(tela==='clientes') {titulo=r.nome;resumo=r.email+' · '+r.telefone;}
      if(tela==='malas') {titulo=labelMala(r);resumo=r.tamanho+' · '+r.cor+' · '+r.estoque+' unidades';}
      if(tela==='orcamentos'||tela==='ordens') {
        titulo=tela==='ordens'?r.protocolo:r.modelo;
        const cliente=dados.clientes.find(c=>c.id===r.clienteId)?.nome||'';
        resumo=[...(tela==='ordens'?[r.modelo,r.status]:[]),cliente,r.tamanho,r.cor,r.retirada+' a '+r.devolucao,moeda(r.valor)].join(' · ');
        if(tela==='ordens') {
          const acoes={Pendente:['Confirmada','Cancelada'],Confirmada:['Concluída','Cancelada']};
          const labels={Confirmada:'Confirmar',Concluída:'Concluir',Cancelada:'Cancelar OS'};
          mais=`<div class="choices"><a class="btn outline" href="${html(href('confirmacao.html',{protocolo:r.protocolo}))}">Consultar protocolo</a>`+
            (acoes[r.status]||[]).map(s=>`<button class="btn outline" type="button" data-os="${html(r.protocolo)}" data-status="${s}">${labels[s]}</button>`).join('')+'</div>';
        }
      }
      if(tela==='orcamentos'||tela==='ordens') {
        const entrega=r.recebimento==='delivery'?'Delivery · '+r.endereco:'Retirada com parceiro';
        mais+=`<details><summary>Ver dados da operação</summary><dl><dt>Retirada</dt><dd>${html(r.retirada)} às ${html(r.horaRetirada)}</dd><dt>Devolução</dt><dd>${html(r.devolucao)} às ${html(r.horaDevolucao)}</dd><dt>Recebimento</dt><dd>${html(entrega)}</dd><dt>Duração</dt><dd>${r.dias} dias</dd></dl></details>`;
      }
      return `<article class="admin-item"><h3>${html(titulo)}</h3><p>${html(resumo)}</p>${mais}</article>`;
    }).join('')||'<p>Nenhum registro encontrado.</p>';
    root.querySelectorAll('[data-os]').forEach(b=>b.onclick=async()=>{
      b.disabled=true;
      try {
        await api('/api/gestao/ordens/'+encodeURIComponent(b.dataset.os),{status:b.dataset.status},chave,'PATCH');
        await atualizar();
        aviso('Status atualizado.');
      } catch(e) {tratar(e);}
      finally {b.disabled=false;}
    });
  }
  async function atualizar() {
    dados=await api('/api/gestao',null,chave);
    login.hidden=true;painel.hidden=false;
    busca.placeholder='Buscar em '+rotulos[tela].toLowerCase();
    formulario();listar();
  }
  function sair() {
    chave='';dados=null;
    sessionStorage.removeItem('go-take-gestao');
    login.reset();painel.hidden=true;login.hidden=false;status.hidden=true;
  }
  function tratar(e) {
    if(e.status===401 || painel.hidden) {
      sair();texto('#login-status',e.message);return;
    }
    aviso(e.message);
  }
  login.onsubmit=async e=>{
    e.preventDefault();chave=login.elements.chave.value.trim();
    try {await atualizar();sessionStorage.setItem('go-take-gestao',chave);}
    catch(e) {tratar(e);}
  };
  all('[data-tela]').forEach(b=>b.onclick=()=>{
    tela=b.dataset.tela;busca.value='';status.hidden=true;
    all('[data-tela]').forEach(a=>a.setAttribute('aria-pressed',String(a===b)));
    busca.placeholder='Buscar em '+rotulos[tela].toLowerCase();
    formulario();listar();
  });
  busca.oninput=listar;
  $('#sair').onclick=()=>{sair();texto('#login-status','Sessão encerrada.');};
  if(chave)atualizar().catch(tratar);
})();
