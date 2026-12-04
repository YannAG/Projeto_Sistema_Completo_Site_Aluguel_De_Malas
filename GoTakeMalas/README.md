# Go Take Malas

Protótipo acadêmico em HTML, CSS e JavaScript. O servidor usa os módulos nativos do Node.js, sem dependências externas.

## Executar no Windows, Linux ou macOS

1. Extraia o ZIP.
2. Abra o terminal na pasta `GoTakeMalas`.
3. Com Node.js 20 ou superior instalado, execute `node server.js`.
4. Abra [localhost:3000](http://localhost:3000/).

A chave para a área **Gestão** aparece no terminal. O servidor escuta na interface local e registra os dados em `dados/locacoes.json`. Use dados fictícios no protótipo. Variáveis opcionais: `GOTAKE_PORTA`, `GOTAKE_CHAVE` e `GOTAKE_DADOS`.

## Fluxos

- **Alugar:** consulte o catálogo, gire a mala, compare o interior, selecione tamanho e cor e envie a solicitação. A locação tem mínimo de 14 dias. A confirmação apresenta protocolo e status.
- **Gerenciar:** cadastre e consulte clientes e malas, crie orçamentos, gere ordens de serviço e atualize o status. A reserva pública também gera uma OS.
- **Consultar o projeto:** abra Projeto de IHC para ver problema, público-alvo, diagramas UML, protótipo, engenharia cognitiva, comunicação, paradigmas e dados.

As páginas de apresentação e o catálogo inicial também podem ser abertos por `public/index.html`. Para registrar reservas, consultar protocolos e operar a gestão, use o servidor.

Os modelos 3D foram construídos em Canvas e funcionam offline. São ilustrativos e as marcas são referências de catálogo. O gráfico ambiental compara cenários hipotéticos. O fluxo de entrega, os valores e o estoque inicial fazem parte da demonstração acadêmica.

Referências visuais: arquivos fornecidos Go Take Malas e Vaivolta Malas, apresentação de produtos da BYD Brasil e navegação por busca e catálogo do Magalu. Ilustrações de personagem e imagens secundárias reaproveitadas do material fornecido. Fotografia de aeroporto gerada para o banner.
