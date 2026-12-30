# metriapp

Customer Relation Manager do Tiradentes Boutique: relacionamento com clientes, com reservas, tarefas, eventos e campanhas.

## Funções

- Início: tarefas de hoje e atrasadas, reservas do dia, aniversários dos próximos 15 dias, casamentos e outras datas dos próximos 30 dias, clientes sem visita há mais de 45 dias
- Clientes: busca, etiquetas e filtros por categoria, última visita e datas
- Ficha: contato, preferências, restrições, datas, responsável, aceite de mensagens e linha do tempo
- Interações: mensagem, ligação, elogio, reclamação e outros
- Mapa do salão no Início, em 2D e 3D: tocar na mesa faz a reserva dela, editor, planta por foto e projetos
- Tarefas com cliente, responsável e prazo
- Funil de eventos e grupos, com valor, data e motivo da perda
- Campanhas por filtro, com modelos `{nome}` e `{preferencia}`. O app abre o WhatsApp; quem envia é a pessoa
- Calendário de reservas: dias com reserva em verde, com a quantidade, `d` azul para aniversário e `x` vermelho para outra data especial, toque no dia para ver e reservar
- Calendário de datas comemorativas: aniversários, casamentos, outras datas dos clientes, feriados nacionais e datas do ano
- Várias reservas no mesmo dia, com "Salvar e fazer outra"
- Convite para evento: mensagem para todos os clientes com aceite, por lista de transmissão (contatos em .vcf e texto copiado), um por um ou por e-mail
- Reservas sem mesa e sem limite de lotação: Confirmada, Na casa, Concluída
- Relatórios de clientes, faltas, funil e campanhas
- Importar e exportar CSV, backup completo e restauração
- Privacidade: aceite de mensagens, cópia e exclusão dos dados de cada cliente
- Funciona offline e instala na tela inicial (PWA)

## Perfis

| Perfil | Acesso |
|---|---|
| Dono | tudo |
| Gerente | tudo, menos usuários |
| Recepção | Início com o mapa (sem editar), Clientes, Reservas, Tarefas, Datas e Histórico |
| Atendimento | consulta clientes e registra interações |

Com o login provisório, os perfis organizam as telas, mas não protegem os dados de quem tem conhecimento técnico.

## Como usar

É um site estático, sem build. Publique os arquivos na raiz de uma hospedagem com HTTPS e abra no celular.
Para testar: `python3 -m http.server 8000` e abra http://localhost:8000.

## Dados

Ficam no navegador de cada aparelho (localStorage, chave `tbsalao`). Outro aparelho não vê os mesmos registros.
Na primeira abertura, os dados das versões anteriores são convertidos e a cópia original fica em `tbsalao_antes_crm`.
Cada registro tem `rid` (restaurante), para o uso futuro em várias casas.
O backend PHP/MySQL (`backend/`) cuida só de login e usuários. Os dados do CRM ainda não vão para o servidor.

## Arquivos

- `index.html`: estrutura e estilos
- `crm.js`: dados, conversão e telas
- `mapa-modelo.js`, `mapa-editor.js`, `mapa-3d.js`, `mapa-planta.js`, `mapa.css`: mapa do salão
- `mapa-mesas.js`: liga as mesas aos clientes e às reservas
- `acesso.js`: login, senha e usuários
- `juntar.py`: gera um único .html (`python3 juntar.py saida.html`), usado no Notion
- `sw.js`, `manifest.webmanifest` e ícones: instalação e uso offline. Aumente a versão em `sw.js` a cada mudança
- `backend/`: API de login e usuários (veja `backend/README.md`)
