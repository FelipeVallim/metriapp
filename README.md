# metriapp

Tiradentes Boutique Salão: webapp de gestão de salão e CRM de clientes para restaurante.

## Funções

- Editor do salão em metros: 44 objetos, paredes, portas, medidas, grade, encaixe, grupos, alinhamento, bloqueio, desfazer e refazer
- Botão de câmera: a foto de uma planta ou desenho vira um mapa montado com os elementos do app (mesas com cadeiras, paredes, portas, janelas, balcões, escadas e espaços), com conferência antes de criar. Tudo no aparelho
- Botão Voltar no topo e nas janelas, que também atende a tecla ou o gesto de voltar do celular
- Mapa padrão: apaga a imagem da planta e volta ao salão genérico, guardando uma versão antes
- Visualização 3D do mesmo mapa, sem biblioteca externa (WebGL 2), que também funciona offline
- Mesas: formato, medidas, cadeiras uma a uma, sofá, VIP, acessível, juntar e separar
- Sete status por mesa, praças com cor e responsável, aviso de sobrecarga e painel de indicadores
- Verificação de itens sobrepostos, distância entre mesas, corredores, portas obstruídas e áreas pouco usadas
- Projetos com versões, sete modelos prontos, cópia em arquivo e saída em PDF, PNG e impressão
- Reservas com duração própria, solicitações especiais, consulta de disponibilidade, melhor mesa automática e bloqueio de conflitos
- Tempo de ocupação com cronômetro e alerta de reserva próxima
- Lista de espera com previsão e mensagem pronta de WhatsApp
- Distribuição de garçons por praça e carga
- Clientes: cadastro, histórico de visitas, preferências, datas comemorativas e campanhas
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
Mesas, reservas, fila e clientes ainda não vão para o servidor. Sem o backend (ex.: GitHub Pages), vale um login provisório: o primeiro acesso cria o dono e os usuários ficam só
naquele aparelho. É uma tranca de tela, não protege os dados. Ao publicar com o backend, o app passa a usar a API sozinho.

## Arquivos

- `index.html`: telas, reservas, clientes, fila, garçons e login
- `mapa-modelo.js`: dados do salão, catálogo de objetos, verificações, modelos, versões e conversão dos mapas antigos
- `mapa-editor.js`: planta 2D, painéis, janela da mesa e exportação
- `mapa-3d.js`: visualização 3D
- `mapa-planta.js`: leitura de planta ou desenho a partir de imagem
- `mapa.css`: estilo do mapa
- `juntar.py`: gera um único arquivo .html (`python3 juntar.py saida.html`), usado no bloco do Notion
- `manifest.webmanifest`: nome, ícones e modo de tela cheia
- `sw.js`: serviço que permite abrir offline
- `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`: ícones
- `backend/`: API de login e usuários em PHP e banco MySQL (veja `backend/README.md`)
