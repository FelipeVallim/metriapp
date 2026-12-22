<?php
declare(strict_types=1);

// Cria o primeiro usuário de um restaurante (ou o superadmin da plataforma).
// Uso:
//   php bin/criar_dono.php --restaurante=1 --nome="Maria Silva" --email=maria@exemplo.com
//   php bin/criar_dono.php --superadmin --nome="Seu Nome" --email=voce@exemplo.com
// A senha é gerada e mostrada uma única vez. No primeiro login o sistema obriga a trocar.

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/../src/bootstrap.php';

$o = getopt('', ['restaurante:', 'nome:', 'email:', 'superadmin']);
$super = isset($o['superadmin']);
$nome  = trim((string) ($o['nome'] ?? ''));
$email = strtolower(trim((string) ($o['email'] ?? '')));
$rest  = $super ? null : (int) ($o['restaurante'] ?? 0);

if ($nome === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || (!$super && $rest <= 0)) {
    fwrite(STDERR, "Uso: php bin/criar_dono.php --restaurante=ID --nome=\"Nome\" --email=email@dominio.com\n"
                 . "  ou: php bin/criar_dono.php --superadmin --nome=\"Nome\" --email=email@dominio.com\n");
    exit(1);
}

$pdo = db();
if ($rest !== null) {
    $st = $pdo->prepare('SELECT COUNT(*) FROM restaurantes WHERE id = ?');
    $st->execute([$rest]);
    if (!$st->fetchColumn()) {
        fwrite(STDERR, "Restaurante $rest não existe.\n");
        exit(1);
    }
}
$st = $pdo->prepare('SELECT COUNT(*) FROM usuarios WHERE email = ?');
$st->execute([$email]);
if ($st->fetchColumn()) {
    fwrite(STDERR, "Já existe um usuário com o e-mail $email.\n");
    exit(1);
}

$senha = senha_temporaria();
$pdo->prepare(
    "INSERT INTO usuarios (restaurante_id, nome, email, senha_hash, perfil, superadmin, trocar_senha, criado_em)
     VALUES (?,?,?,?, 'dono', ?, 1, ?)"
)->execute([$rest, $nome, $email, hash_senha($senha), $super ? 1 : 0, agora()]);

echo "Usuário criado: $nome <$email>" . ($super ? " (superadmin)\n" : " (dono do restaurante $rest)\n");
echo "Senha temporária: $senha\n";
echo "Anote agora: ela não será mostrada de novo e deve ser trocada no primeiro acesso.\n";
