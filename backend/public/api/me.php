<?php
declare(strict_types=1);
require __DIR__ . '/../../src/bootstrap.php';

// Devolve quem está logado. O app chama isto ao abrir para saber se mostra a tela de login.
metodo(['GET']);
$u = exigir_login([], true);
responder(200, ['usuario' => dados_usuario($u), 'csrf' => token_csrf()]);
