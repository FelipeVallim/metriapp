# Backend: login e usuários (PHP + MySQL)

Etapa 2 do plano. Esta pasta tem o banco, a API de login e o cadastro de usuários com perfis.
Reservas e clientes entram nas próximas etapas.

## Estrutura

```
backend/
  public/api/    rotas da API (única pasta aberta ao público, junto com o app)
  src/           código compartilhado (bootstrap.php)
  config/        config.php com a senha do banco (NUNCA na pasta pública)
  bin/           scripts de linha de comando (criar_dono.php)
  banco/         schema.sql
```

O servidor web deve apontar para `backend/public`. O app vai nessa mesma
pasta. A partir da raiz do repositório:

```
cp index.html crm.js acesso.js manifest.webmanifest sw.js *.png backend/public/
```

Assim `src/`, `config/` e `bin/` ficam fora do alcance do navegador.

## Instalação na VPS

Requisitos: PHP 8.1 ou superior com `pdo_mysql` e `mbstring`, MySQL 8, Nginx ou Apache, domínio com HTTPS.

1. **Banco.** Como administrador do MySQL:

   ```
   mysql -u root -p < banco/schema.sql
   ```

   Depois crie um usuário só para o app, sem poderes sobre outros bancos:

   ```sql
   CREATE USER 'salao_app'@'localhost' IDENTIFIED BY 'UMA-SENHA-LONGA-E-UNICA';
   GRANT SELECT, INSERT, UPDATE, DELETE ON salao.* TO 'salao_app'@'localhost';
   FLUSH PRIVILEGES;
   ```

2. **Configuração.**

   ```
   cp config/config.example.php config/config.php
   chmod 640 config/config.php
   ```

   Edite `config/config.php` com a senha do passo anterior. Deixe `cookie_seguro` como `true`.
   O arquivo precisa ser legível pelo usuário do PHP-FPM (em geral `www-data`).

3. **Primeiro usuário.** A senha é gerada e mostrada uma vez, e o sistema obriga a troca no primeiro login:

   ```
   php bin/criar_dono.php --restaurante=1 --nome="Nome do dono" --email=dono@dominio.com
   php bin/criar_dono.php --superadmin --nome="Seu nome" --email=voce@dominio.com
   ```

   O superadmin é o administrador da plataforma: não pertence a nenhum restaurante e pode criar usuários em qualquer um.

4. **Servidor web (Nginx).** Exemplo, com PHP-FPM e certificado do Let's Encrypt (`certbot --nginx`):

   ```nginx
   server {
       server_name salao.seudominio.com.br;
       root /var/www/salao/backend/public;
       index index.html;

       location /api/ {
           try_files $uri =404;
           include fastcgi_params;
           fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
           fastcgi_pass unix:/run/php/php-fpm.sock;   # ajuste a versão do socket
       }
       location ~ \.php$ { return 404; }              # só a pasta api executa PHP
       location ~ /\. { deny all; }
   }
   ```

   Em Apache basta apontar o `DocumentRoot` para `backend/public` e ativar HTTPS.

5. **Firewall e backup.** Libere só as portas do site (80, 443) e do acesso administrativo. Agende o backup diário:

   ```
   0 3 * * * mysqldump --single-transaction -u salao_backup -p'SENHA' salao | gzip > /var/backups/salao-$(date +\%F).sql.gz
   ```

   Apague os mais antigos que 14 dias e copie para fora da VPS.

Se o banco já foi criado com o perfil `garcom`, converta antes de atualizar a API:

```sql
ALTER TABLE usuarios MODIFY perfil ENUM('dono','gerente','recepcao','garcom','atendimento') NOT NULL DEFAULT 'recepcao';
UPDATE usuarios SET perfil='atendimento' WHERE perfil='garcom';
ALTER TABLE usuarios MODIFY perfil ENUM('dono','gerente','recepcao','atendimento') NOT NULL DEFAULT 'recepcao';
```

## Rotas

Todas respondem JSON. Rotas que alteram dados exigem o cabeçalho `X-CSRF-Token` (o valor vem em `login` e `me`)
e `Content-Type: application/json`.

| Rota | Método | O que faz | Quem |
|---|---|---|---|
| `/api/login.php` | POST | `{email, senha}`. Abre a sessão e devolve usuário e `csrf` | todos |
| `/api/me.php` | GET | Quem está logado e um `csrf` válido | logado |
| `/api/logout.php` | POST | Encerra a sessão | logado |
| `/api/senha.php` | POST | `{senha_atual, senha_nova}` | logado (único acesso de quem tem senha temporária) |
| `/api/restaurantes.php` | GET | Lista os restaurantes | superadmin |
| `/api/usuarios.php` | GET | Lista os usuários do restaurante | dono |
| `/api/usuarios.php` | POST | `{nome, email, perfil}`. Devolve `senha_temporaria` uma única vez | dono |
| `/api/usuarios.php?id=N` | PUT | `{nome?, perfil?, ativo?, redefinir_senha?}` | dono |

O superadmin informa `restaurante_id` para escolher em qual restaurante atua.

## Regras que a API aplica

- Senha guardada só com `password_hash` (bcrypt). Mínimo de 10 caracteres, com letras e números.
- Senha temporária obrigatória no primeiro acesso e após redefinição; até trocar, só `senha.php`, `me.php` e `logout.php` funcionam.
- 5 erros por e-mail ou 20 por IP em 15 minutos bloqueiam novas tentativas.
- Cookie de sessão `HttpOnly`, `SameSite=Lax` e `Secure`; sessão expira após 12 h sem uso; ID trocado a cada login.
- O usuário é lido do banco a cada pedido: desativar alguém ou mudar o perfil vale na hora.
- Cada consulta é filtrada pelo restaurante do usuário. Um dono não enxerga nem edita usuários de outro restaurante.
- O restaurante sempre mantém ao menos um dono ativo, e ninguém desativa ou muda o próprio perfil.
- Não há exclusão de usuários, só desativação, para preservar histórico. Tudo fica registrado em `log_acoes`.

## Testes feitos

A API foi testada com o servidor embutido do PHP e um banco SQLite de teste (login, bloqueio por tentativas,
troca de senha, perfis, isolamento entre restaurantes, desativação e logout). O `schema.sql` para MySQL ainda
não foi executado num MySQL real. Rode-o primeiro num banco de teste.
