<?php
declare(strict_types=1);
require __DIR__ . '/../../src/bootstrap.php';

// Troca a própria senha. É a única rota liberada para quem ainda usa senha temporária.
metodo(['POST']);
$u  = exigir_login([], true);
$in = corpo();
$atual = is_string($in['senha_atual'] ?? null) ? $in['senha_atual'] : '';
$nova  = is_string($in['senha_nova'] ?? null) ? $in['senha_nova'] : '';

$st = db()->prepare('SELECT senha_hash FROM usuarios WHERE id = ?');
$st->execute([$u['id']]);
if (!password_verify($atual, (string) $st->fetchColumn())) {
    registrar_acao($u, 'senha.falha', 'usuario', (int) $u['id']);
    falhar(403, 'A senha atual está incorreta.');
}
if (hash_equals($atual, $nova)) {
    falhar(422, 'A nova senha precisa ser diferente da atual.');
}
if ($erro = validar_senha_nova($nova, $u['email'])) {
    falhar(422, $erro);
}

db()->prepare('UPDATE usuarios SET senha_hash = ?, trocar_senha = 0 WHERE id = ?')
    ->execute([hash_senha($nova), $u['id']]);

session_regenerate_id(true);
registrar_acao($u, 'senha.trocada', 'usuario', (int) $u['id']);
responder(200, ['ok' => true, 'csrf' => token_csrf()]);
