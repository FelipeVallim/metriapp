<?php
declare(strict_types=1);
require __DIR__ . '/../../src/bootstrap.php';

metodo(['POST']);
$u = exigir_login([], true);
registrar_acao($u, 'logout', 'usuario', (int) $u['id']);
encerrar_sessao();
responder(200, ['ok' => true]);
