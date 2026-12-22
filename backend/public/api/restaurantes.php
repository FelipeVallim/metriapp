<?php
declare(strict_types=1);
require __DIR__ . '/../../src/bootstrap.php';

// Lista os restaurantes para o superadmin escolher em qual atua.
metodo(['GET']);
$u = exigir_login();
if (!$u['superadmin']) {
    falhar(403, 'Seu perfil não tem permissão para isso.');
}
$lista = db()->query('SELECT id, nome, ativo FROM restaurantes ORDER BY nome')->fetchAll();
responder(200, ['restaurantes' => array_map(fn($r) => [
    'id' => (int) $r['id'], 'nome' => $r['nome'], 'ativo' => (bool) $r['ativo'],
], $lista)]);
