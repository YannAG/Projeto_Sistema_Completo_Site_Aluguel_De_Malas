const tamanhos = {
  P: { medidas:'55 × 35 × 23 cm', litros:35, diaria:15, uso:'Bagagem compacta para levar só o essencial.' },
  M: { medidas:'65 × 42 × 27 cm', litros:62, diaria:25, uso:'Espaço equilibrado para roupas e calçados.' },
  G: { medidas:'75 × 49 × 30 cm', litros:92, diaria:35, uso:'Mais espaço para uma viagem longa.' },
  XG: { medidas:'81 × 54 × 34 cm', litros:120, diaria:45, uso:'Capacidade extra para organizar volumes maiores.' }
};
const cores = { Preto:'#242e3a', Azul:'#2b66a2', Verde:'#287e72', Branco:'#e1e8ed', Vermelho:'#ab3849', Prata:'#94a5b4', Dourado:'#ad8d53', Marrom:'#87523e' };
const marcas = ['Samsonite','American Tourister','Delsey','Travelpro'];
const series = ['Urban','Explorer','Voyage'];
const paleta = ['Verde','Azul','Prata','Preto','Vermelho','Dourado','Marrom','Azul','Branco','Verde','Preto','Prata'];
const malas = paleta.map((cor,i) => ({
  id:String(i+1), nome:series[Math.floor(i/4)]+' '+Object.keys(tamanhos)[i%4],
  marca:marcas[(i+Math.floor(i/4))%4], tamanho:Object.keys(tamanhos)[i%4], cor,
  tamanhos:[Object.keys(tamanhos)[i%4],Object.keys(tamanhos)[(i+1+Math.floor(i/4)%2)%4]], cores:[...new Set([cor,'Preto','Azul','Verde','Prata'])], estoque:3,
  desenho:Math.floor(i/4), ativa:true
}));
const moeda = valor => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(valor);
function dia(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor || '')) return NaN;
  const ms = Date.parse(valor+'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10)===valor ? ms/86400000 : NaN;
}
const hoje = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',dateStyle:'short'}).format();
if (typeof module !== 'undefined') module.exports = {tamanhos,cores,malas,dia,hoje};
