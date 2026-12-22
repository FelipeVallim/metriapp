# metriapp

Tiradentes Boutique Salão: webapp de gestão de salão e CRM de clientes para restaurante.

## Funções

- Mapa visual das mesas (Interno e Varanda), com arrastar para reposicionar e criar, editar ou apagar mesas
- Editor de mesas: tamanho, forma, sofá e juntar ou separar mesas
- Mapas salvos no aparelho com nome, e cópia em arquivo para guardar ou levar a outro celular
- Editor da planta embaixo das mesas: ambientes, paredes, portas, janelas, balcões, textos, recortes e imagem de fundo, em formato retangular, arredondado, oval ou triangular
- Reservas com escolha automática da melhor mesa e bloqueio de conflitos
- Tempo de ocupação com cronômetro e alerta de reserva próxima
- Lista de espera com previsão e mensagem pronta de WhatsApp
- Distribuição de garçons por setor e carga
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

- `index.html`: o aplicativo inteiro (HTML, CSS e JavaScript)
- `manifest.webmanifest`: nome, ícones e modo de tela cheia
- `sw.js`: serviço que permite abrir offline
- `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`: ícones
- `backend/`: API de login e usuários em PHP e banco MySQL (veja `backend/README.md`)
