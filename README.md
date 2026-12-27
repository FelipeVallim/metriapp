# metriapp

Tiradentes Boutique Salão: webapp de reservas e CRM de clientes para restaurante.

## Funções

- Reservas com duração própria, solicitações especiais, consulta de disponibilidade, melhor mesa automática e bloqueio de conflitos
- Mesas em uso na aba Reservas, com cronômetro e botão para liberar
- Clientes: cadastro, histórico de visitas, preferências, datas comemorativas e campanhas
- Relatório de tempo médio de ocupação por mesa
- Botão Voltar no topo e nas janelas, que também atende a tecla ou o gesto de voltar do celular
- Funciona offline e instala na tela inicial (PWA)

## Como usar

É um site estático, sem build. Publique estes arquivos na raiz de qualquer hospedagem com HTTPS
(Netlify, Cloudflare Pages, Vercel, GitHub Pages ou hospedagem comum) e abra o endereço no celular.

- iPhone: Safari, Compartilhar, Adicionar à Tela de Início
- Android: Chrome, menu, Instalar app

Para testar localmente: `python3 -m http.server 8000` e abra http://localhost:8000.

## Dados

Ficam salvos no navegador de cada aparelho (localStorage). Outro aparelho não vê os mesmos registros.
Com o backend PHP/MySQL (`backend/`) na mesma hospedagem, o app pede login e o dono cadastra os usuários.
Mesas, reservas e clientes ainda não vão para o servidor. Sem o backend (ex.: GitHub Pages), vale um login provisório: o primeiro acesso cria o dono e os usuários ficam só
naquele aparelho. É uma tranca de tela, não protege os dados. Ao publicar com o backend, o app passa a usar a API sozinho.

## Arquivos

- `index.html`: telas, reservas, clientes, histórico, relatórios e login
- `mesas.js`: lista de mesas e leitura dos dados salvos por versões anteriores
- `juntar.py`: gera um único arquivo .html (`python3 juntar.py saida.html`), usado no bloco do Notion
- `manifest.webmanifest`: nome, ícones e modo de tela cheia
- `sw.js`: serviço que permite abrir offline
- `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`: ícones
- `backend/`: API de login e usuários em PHP e banco MySQL (veja `backend/README.md`)
