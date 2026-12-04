'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {malas,tamanhos,cores,dia,hoje} = require('./public/dados');
const raiz = path.join(__dirname,'public');
const pasta = process.env.GOTAKE_DADOS || path.join(__dirname,'dados');
const arquivo = path.join(pasta,'locacoes.json');
const chave = process.env.GOTAKE_CHAVE || crypto.randomBytes(10).toString('hex');
const porta = Number(process.env.GOTAKE_PORTA || 3000);
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp'};
const estados = ['Pendente','Confirmada','Concluída','Cancelada'];
fs.mkdirSync(pasta,{recursive:true,mode:0o700});
const db = fs.existsSync(arquivo)
  ? JSON.parse(fs.readFileSync(arquivo,'utf8'))
  : {clientes:[],malas,orcamentos:[],ordens:[]};

function falha(status,mensagem) { throw Object.assign(new Error(mensagem),{status}); }
function persistir(mutacao) {
  const novo=structuredClone(db);
  const resultado=mutacao(novo);
  fs.writeFileSync(arquivo+'.tmp',JSON.stringify(novo,null,2)+'\n',{mode:0o600});
  fs.renameSync(arquivo+'.tmp',arquivo);
  Object.assign(db,novo);
  return resultado;
}
const campo = (v,max) => typeof v==='string' ? v.trim().slice(0,max) : '';
function cliente(input) {
  const nome=campo(input.nome,100), email=campo(input.email,160).toLowerCase(), telefone=campo(input.telefone,22);
  if(nome.length<3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[+\d() .-]{8,22}$/.test(telefone) || telefone.replace(/\D/g,'').length<8)
    falha(422,'Informe nome, e-mail e telefone válidos.');
  return {nome,email,telefone};
}
function clienteSalvo(estado,input) {
  const dados=cliente(input);
  let atual=estado.clientes.find(c=>c.email===dados.email);
  if(!atual) {
    atual={id:crypto.randomUUID(),...dados};
    estado.clientes.push(atual);
  }
  return atual;
}
function malaSalva(input) {
  const nome=campo(input.nome,100), marca=campo(input.marca,80);
  const tamanho=input.tamanho, cor=input.cor, estoque=Number(input.estoque);
  if(nome.length<2 || marca.length<2 || !Object.hasOwn(tamanhos,tamanho) || !Object.hasOwn(cores,cor) ||
    !Number.isInteger(estoque) || estoque<1 || estoque>1000)falha(422,'Informe modelo, marca, tamanho, cor e estoque entre 1 e 1000.');
  return {id:crypto.randomUUID(),nome,marca,tamanho,cor,estoque,tamanhos:[tamanho],cores:[cor],desenho:0,ativa:true};
}
function locacao(estado,input,clienteId) {
  const m=estado.malas.find(item=>item.id===input.malaId&&item.ativa);
  if(!m || !m.tamanhos.includes(input.tamanho) || !m.cores.includes(input.cor))falha(422,'Selecione uma combinação disponível no catálogo.');
  const inicio=dia(input.retirada), fim=dia(input.devolucao), dias=fim-inicio;
  if(!Number.isInteger(dias) || dias<14 || inicio<dia(hoje()))falha(422,'Escolha uma retirada a partir de hoje e uma devolução pelo menos 14 dias depois.');
  const horario=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if(!horario.test(input.horaRetirada) || !horario.test(input.horaDevolucao))falha(422,'Informe os dois horários.');
  if(!['parceiro','delivery'].includes(input.recebimento))falha(422,'Selecione a forma de recebimento.');
  const endereco=input.recebimento==='delivery'?campo(input.endereco,200):'';
  if(input.recebimento==='delivery' && endereco.length<5)falha(422,'Informe o endereço de entrega.');
  return {
    malaId:m.id,clienteId,modelo:m.marca+' '+m.nome,tamanho:input.tamanho,cor:input.cor,
    retirada:input.retirada,devolucao:input.devolucao,horaRetirada:input.horaRetirada,horaDevolucao:input.horaDevolucao,
    recebimento:input.recebimento,endereco,dias,valor:dias*tamanhos[input.tamanho].diaria
  };
}
function validarEstoque(estado,nova) {
  const stock=estado.malas.find(m=>m.id===nova.malaId).estoque;
  const inicio=dia(nova.retirada), fim=dia(nova.devolucao);
  const eventos=[];
  for(const o of estado.ordens) {
    if(o.malaId!==nova.malaId || !['Pendente','Confirmada'].includes(o.status))continue;
    const a=Math.max(inicio,dia(o.retirada)), b=Math.min(fim,dia(o.devolucao));
    if(a<b)eventos.push([a,1],[b,-1]);
  }
  let simultaneas=0;
  for(const [,sinal] of eventos.sort((a,b)=>a[0]-b[0]||a[1]-b[1])) {
    simultaneas+=sinal;
    if(simultaneas>=stock)falha(409,'Este modelo está sem estoque para parte do período. Escolha outras datas ou outro modelo.');
  }
}
function ordem(estado,dados,extras={}) {
  validarEstoque(estado,dados);
  const item={...dados,...extras,protocolo:'GT-'+crypto.randomBytes(12).toString('hex').toUpperCase(),status:'Pendente',criadaEm:new Date().toISOString()};
  estado.ordens.push(item);
  return item;
}
function recibo(item) {
  const {protocolo,modelo,tamanho,cor,dias,valor,status}=item;
  return {protocolo,modelo,tamanho,cor,dias,valor,status};
}
function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
async function ler(req) {
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))falha(415,'Envie os dados em JSON.');
  if(Number(req.headers['content-length'])>16384)falha(413,'A solicitação é muito grande.');
  let tamanho=0, grande=false;
  const chunks=[];
  for await(const b of req) {
    tamanho+=b.length;
    if(tamanho>16384)grande=true;
    if(!grande)chunks.push(b);
  }
  if(grande)falha(413,'A solicitação é muito grande.');
  let obj;
  try { obj=JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { falha(400,'Dados inválidos.'); }
  if(!obj || typeof obj!=='object' || Array.isArray(obj))falha(400,'Dados inválidos.');
  return obj;
}
function autorizar(req) {
  const informado=Buffer.from(req.headers.authorization||''), esperado=Buffer.from('Bearer '+chave);
  if(informado.length!==esperado.length || !crypto.timingSafeEqual(informado,esperado))falha(401,'Chave de gestão inválida.');
}
async function gerir(req,res,url) {
  autorizar(req);
  const [, , , tipo, id]=url.split('/');
  if(req.method==='GET' && !tipo)return json(res,200,db);
  if(req.method==='POST' && !id && ['clientes','malas','orcamentos','ordens'].includes(tipo)) {
    const dados=await ler(req);
    const salvo=persistir(estado=>{
      if(tipo==='clientes') {
        const c=cliente(dados);
        if(estado.clientes.some(r=>r.email===c.email))falha(409,'Já existe um cliente com este e-mail.');
        return clienteSalvo(estado,c);
      }
      if(tipo==='malas') {
        const item=malaSalva(dados);
        estado.malas.push(item);
        return item;
      }
      if(tipo==='orcamentos') {
        if(!estado.clientes.some(c=>c.id===dados.clienteId))falha(422,'Selecione um cliente cadastrado.');
        const item={...locacao(estado,dados,dados.clienteId),id:crypto.randomUUID(),criadoEm:new Date().toISOString()};
        estado.orcamentos.push(item);
        return item;
      }
      const q=estado.orcamentos.find(r=>r.id===dados.orcamentoId);
      if(!q)falha(404,'Orçamento não encontrado.');
      const existente=estado.ordens.find(o=>o.orcamentoId===q.id);
      if(existente)return existente;
      locacao(estado,q,q.clienteId);
      return ordem(estado,q,{orcamentoId:q.id});
    });
    return json(res,201,salvo);
  }
  if(req.method==='PATCH' && tipo==='ordens' && id) {
    const {status}=await ler(req);
    const item=persistir(estado=>{
      const o=estado.ordens.find(r=>r.protocolo===id);
      if(!o)falha(404,'Ordem de serviço não encontrada.');
      const permitido={Pendente:['Confirmada','Cancelada'],Confirmada:['Concluída','Cancelada'],Cancelada:[],Concluída:[]};
      if(!estados.includes(status) || !permitido[o.status].includes(status))falha(422,'Mudança de status inválida.');
      o.status=status;
      return o;
    });
    return json(res,200,item);
  }
  falha(404,'Operação não encontrada.');
}
async function atender(req,res) {
  const url=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(url.startsWith('/api/gestao')&&(url==='/api/gestao'||url.startsWith('/api/gestao/')))return gerir(req,res,url);
  if(req.method==='GET' && url==='/api/malas')return json(res,200,db.malas.filter(m=>m.ativa));
  if(req.method==='GET' && url.startsWith('/api/ordens/')) {
    const item=db.ordens.find(o=>o.protocolo===url.slice('/api/ordens/'.length));
    if(!item)falha(404,'Protocolo não encontrado. Confira o link da solicitação.');
    return json(res,200,recibo(item));
  }
  if(req.method==='POST' && url==='/api/reservas') {
    const input=await ler(req);
    const transacao=campo(input.transacao,36);
    if(!/^[a-f0-9-]{36}$/.test(transacao))falha(422,'Identificador de solicitação inválido.');
    const existente=db.ordens.find(o=>o.transacao===transacao);
    if(existente)return json(res,200,recibo(existente));
    const item=persistir(estado=>{
      const c=clienteSalvo(estado,input), dados=locacao(estado,{...input,malaId:input.id},c.id);
      return ordem(estado,dados,{transacao});
    });
    return json(res,201,recibo(item));
  }
  if(req.method!=='GET' && req.method!=='HEAD')falha(405,'Método indisponível.');
  const nome=url==='/'?'index.html':url.slice(1);
  if(!/^(?:assets\/)?[a-z0-9.-]+$/i.test(nome))falha(404,'Página não encontrada.');
  const tipo=mime[path.extname(nome)], file=path.join(raiz,nome);
  if(!tipo || !fs.existsSync(file))falha(404,'Página não encontrada.');
  res.writeHead(200,{'Content-Type':tipo,'Cache-Control':'no-cache'});
  if(req.method==='HEAD')return res.end();
  res.end(fs.readFileSync(file));
}

http.createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  atender(req,res).catch(e=>{
    if(!e.status)console.error(e);
    json(res,e.status||500,{erro:e.status?e.message:'O servidor não conseguiu concluir a operação.'});
  });
}).listen(porta,'127.0.0.1',()=>{
  console.log(`Go Take Malas em http://localhost:${porta}`);
  console.log('Chave da área de gestão: '+chave);
});
