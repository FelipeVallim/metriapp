<?php
declare(strict_types=1);
require __DIR__ . '/../../src/bootstrap.php';

metodo(['POST']);
$in    = corpo();
$email = strtolower(texto($in['email'] ?? '', 160));
$senha = is_string($in['senha'] ?? null) ? $in['senha'] : '';

if ($email === '' || $senha === '' || strlen($senha) > 200) {
    falhar(400, 'Informe e-mail e senha.');
}

$pdo    = db();
$ip     = ip_cliente();
$janela = date('Y-m-d H:i:s', time() - (int) config('login_janela_min', 15) * 60);

// Limite de tentativas erradas, por e-mail e por IP.
$st = $pdo->prepare('SELECT COUNT(*) FROM tentativas_login WHERE email = ? AND sucesso = 0 AND criado_em > ?');
$st->execute([$email, $janela]);
$porEmail = (int) $st->fetchColumn();
$st = $pdo->prepare('SELECT COUNT(*) FROM tentativas_login WHERE ip = ? AND sucesso = 0 AND criado_em > ?');
$st->execute([$ip, $janela]);
$porIp = (int) $st->fetchColumn();
if ($porEmail >= (int) config('login_max_email', 5) || $porIp >= (int) config('login_max_ip', 20)) {
    header('Retry-After: ' . ((int) config('login_janela_min', 15) * 60));
    falhar(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');
}

$st = $pdo->prepare(
    'SELECT u.*, r.ativo AS restaurante_ativo, r.nome AS restaurante_nome
       FROM usuarios u LEFT JOIN restaurantes r ON r.id = u.restaurante_id
      WHERE u.email = ?'
);
$st->execute([$email]);
$u = $st->fetch();

// Verifica sempre um hash, mesmo sem usuário, para o tempo de resposta não revelar se o e-mail existe.
$hashFalso = '$2y$12$u0LQ3y5tq3GXk3o7wH8l8uQyH1b1w0M8f3wZ9dXc2m5l8o0y1v6eW';
$ok = password_verify($senha, $u['senha_hash'] ?? $hashFalso);
$liberado = $u && $ok && $u['ativo'] && ($u['restaurante_id'] === null || $u['restaurante_ativo']);

$pdo->prepare('INSERT INTO tentativas_login (email, ip, sucesso, criado_em) VALUES (?,?,?,?)')
    ->execute([$email, $ip, $liberado ? 1 : 0, agora()]);

if (random_int(1, 100) === 1) { // limpeza ocasional de registros antigos
    $pdo->prepare('DELETE FROM tentativas_login WHERE criado_em < ?')->execute([date('Y-m-d H:i:s', time() - 86400)]);
}

if (!$liberado) {
    registrar_acao($u ?: null, 'login.falha', 'usuario', $u ? (int) $u['id'] : null, ['email' => $email]);
    falhar(401, 'E-mail ou senha incorretos.');
}

if (password_needs_rehash($u['senha_hash'], PASSWORD_DEFAULT, ['cost' => 12])) {
    $pdo->prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?')->execute([hash_senha($senha), $u['id']]);
}
$pdo->prepare('DELETE FROM tentativas_login WHERE email = ? AND sucesso = 0')->execute([$email]);
$pdo->prepare('UPDATE usuarios SET ultimo_login = ? WHERE id = ?')->execute([agora(), $u['id']]);

iniciar_sessao();
session_regenerate_id(true);
$_SESSION = ['uid' => (int) $u['id'], 'ultimo_acesso' => time()];
$csrf = token_csrf();

registrar_acao($u, 'login.ok', 'usuario', (int) $u['id']);
responder(200, ['usuario' => dados_usuario($u), 'csrf' => $csrf]);
