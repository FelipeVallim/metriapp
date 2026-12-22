<?php
// Copie este arquivo para config/config.php e preencha. Nunca coloque config.php na pasta pública.
return [
    // Conexão com o MySQL. Crie um usuário só para este banco (veja o README).
    'db_dsn'  => 'mysql:host=127.0.0.1;dbname=salao;charset=utf8mb4',
    'db_user' => 'salao_app',
    'db_pass' => 'TROQUE-ESTA-SENHA',

    // Login
    'sessao_minutos'      => 720,  // tempo máximo sem usar o sistema (12 h)
    'login_max_email'     => 5,    // tentativas erradas por e-mail
    'login_max_ip'        => 20,   // tentativas erradas por IP
    'login_janela_min'    => 15,   // janela de contagem e de bloqueio, em minutos
    'senha_min'           => 10,

    // true força o cookie de sessão a só trafegar por HTTPS. Mantenha true em produção.
    'cookie_seguro'       => true,

    // Só coloque true se o site estiver atrás de um proxy seu (ex.: Nginx na frente de outro servidor)
    // e você confiar no cabeçalho X-Forwarded-For para descobrir o IP real.
    'confiar_proxy'       => false,
];
