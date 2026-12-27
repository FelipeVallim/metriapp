<?php
declare(strict_types=1);
require __DIR__ . '/../../src/bootstrap.php';

// Cadastro de usuários. Só o dono do restaurante (ou o superadmin) gerencia.
// GET            lista      POST          cria      PUT ?id=N   edita, ativa/desativa, redefine senha
// Não existe DELETE: desativar mantém o histórico e o registro de ações.
$m    = metodo(['GET', 'POST', 'PUT']);
$eu   = exigir_login(['dono']);
$pdo  = db();
$PERFIS = ['dono', 'gerente', 'recepcao', 'atendimento'];

// Restaurante em que a operação vale: o do próprio dono. O superadmin informa qual.
function restaurante_alvo(array $eu, $pedido): int
{
    if (!$eu['superadmin']) {
        return (int) $eu['restaurante_id'];
    }
    $id = (int) $pedido;
    if ($id <= 0) {
        falhar(422, 'Informe o restaurante_id.');
    }
    $st = db()->prepare('SELECT COUNT(*) FROM restaurantes WHERE id = ?');
    $st->execute([$id]);
    if (!$st->fetchColumn()) {
        falhar(404, 'Restaurante não encontrado.');
    }
    return $id;
}

function usuario_do_restaurante(int $id, int $rest): array
{
    $st = db()->prepare('SELECT * FROM usuarios WHERE id = ? AND restaurante_id = ? AND superadmin = 0');
    $st->execute([$id, $rest]);
    $u = $st->fetch();
    if (!$u) {
        falhar(404, 'Usuário não encontrado.');
    }
    return $u;
}

function outros_donos_ativos(int $rest, int $excluirId): int
{
    $st = db()->prepare("SELECT COUNT(*) FROM usuarios WHERE restaurante_id = ? AND perfil = 'dono' AND ativo = 1 AND id <> ?");
    $st->execute([$rest, $excluirId]);
    return (int) $st->fetchColumn();
}

if ($m === 'GET') {
    $rest = restaurante_alvo($eu, $_GET['restaurante_id'] ?? 0);
    $st = $pdo->prepare(
        'SELECT u.id, u.restaurante_id, u.nome, u.email, u.perfil, u.superadmin, u.ativo, u.trocar_senha, u.ultimo_login
           FROM usuarios u WHERE u.restaurante_id = ? AND u.superadmin = 0 ORDER BY u.ativo DESC, u.nome'
    );
    $st->execute([$rest]);
    $lista = array_map(fn($r) => [
        'id' => (int) $r['id'], 'nome' => $r['nome'], 'email' => $r['email'], 'perfil' => $r['perfil'],
        'ativo' => (bool) $r['ativo'], 'trocar_senha' => (bool) $r['trocar_senha'], 'ultimo_login' => $r['ultimo_login'],
    ], $st->fetchAll());
    responder(200, ['usuarios' => $lista]);
}

$in = corpo();

if ($m === 'POST') {
    $rest   = restaurante_alvo($eu, $in['restaurante_id'] ?? 0);
    $nome   = texto($in['nome'] ?? '', 120);
    $email  = strtolower(texto($in['email'] ?? '', 160));
    $perfil = $in['perfil'] ?? '';

    if ($nome === '') {
        falhar(422, 'Informe o nome.');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        falhar(422, 'E-mail inválido.');
    }
    if (!in_array($perfil, $PERFIS, true)) {
        falhar(422, 'Perfil inválido. Use: ' . implode(', ', $PERFIS) . '.');
    }
    $st = $pdo->prepare('SELECT COUNT(*) FROM usuarios WHERE email = ?');
    $st->execute([$email]);
    if ($st->fetchColumn()) {
        falhar(409, 'Já existe um usuário com este e-mail.');
    }

    $temp = senha_temporaria();
    $pdo->prepare(
        'INSERT INTO usuarios (restaurante_id, nome, email, senha_hash, perfil, trocar_senha, criado_em) VALUES (?,?,?,?,?,1,?)'
    )->execute([$rest, $nome, $email, hash_senha($temp), $perfil, agora()]);
    $id = (int) $pdo->lastInsertId();

    registrar_acao($eu, 'usuario.criar', 'usuario', $id, ['email' => $email, 'perfil' => $perfil, 'restaurante_id' => $rest]);
    // A senha temporária só aparece agora. O app deve mostrá-la uma vez para o dono repassar.
    responder(201, [
        'usuario' => ['id' => $id, 'nome' => $nome, 'email' => $email, 'perfil' => $perfil, 'ativo' => true, 'trocar_senha' => true],
        'senha_temporaria' => $temp,
    ]);
}

// PUT
$id   = (int) ($_GET['id'] ?? 0);
$rest = restaurante_alvo($eu, $_GET['restaurante_id'] ?? ($in['restaurante_id'] ?? 0));
$alvo = usuario_do_restaurante($id, $rest);
$set  = [];
$par  = [];
$resp = [];
$log  = [];

if (array_key_exists('nome', $in)) {
    $nome = texto($in['nome'], 120);
    if ($nome === '') {
        falhar(422, 'Informe o nome.');
    }
    $set[] = 'nome = ?'; $par[] = $nome; $log['nome'] = $nome;
}
if (array_key_exists('perfil', $in)) {
    if (!in_array($in['perfil'], $PERFIS, true)) {
        falhar(422, 'Perfil inválido.');
    }
    if ($in['perfil'] !== $alvo['perfil']) {
        if ($id === (int) $eu['id']) {
            falhar(422, 'Você não pode mudar o seu próprio perfil.');
        }
        if ($alvo['perfil'] === 'dono' && $alvo['ativo'] && outros_donos_ativos($rest, $id) === 0) {
            falhar(422, 'O restaurante precisa ter ao menos um dono ativo.');
        }
        $set[] = 'perfil = ?'; $par[] = $in['perfil']; $log['perfil'] = $in['perfil'];
    }
}
if (array_key_exists('ativo', $in)) {
    $ativo = filter_var($in['ativo'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    if ($ativo === null) {
        falhar(422, 'Valor inválido para "ativo".');
    }
    if (!$ativo) {
        if ($id === (int) $eu['id']) {
            falhar(422, 'Você não pode desativar o seu próprio acesso.');
        }
        if ($alvo['perfil'] === 'dono' && $alvo['ativo'] && outros_donos_ativos($rest, $id) === 0) {
            falhar(422, 'O restaurante precisa ter ao menos um dono ativo.');
        }
    }
    $set[] = 'ativo = ?'; $par[] = $ativo ? 1 : 0; $log['ativo'] = $ativo;
}
if (!empty($in['redefinir_senha'])) {
    $temp = senha_temporaria();
    $set[] = 'senha_hash = ?'; $par[] = hash_senha($temp);
    $set[] = 'trocar_senha = 1';
    $resp['senha_temporaria'] = $temp;
    $log['redefinir_senha'] = true;
}
if (!$set) {
    falhar(422, 'Nada para alterar.');
}

$par[] = $id;
$pdo->prepare('UPDATE usuarios SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($par);
registrar_acao($eu, 'usuario.editar', 'usuario', $id, $log);

$st = $pdo->prepare('SELECT id, nome, email, perfil, ativo, trocar_senha FROM usuarios WHERE id = ?');
$st->execute([$id]);
$r = $st->fetch();
responder(200, ['usuario' => [
    'id' => (int) $r['id'], 'nome' => $r['nome'], 'email' => $r['email'], 'perfil' => $r['perfil'],
    'ativo' => (bool) $r['ativo'], 'trocar_senha' => (bool) $r['trocar_senha'],
]] + $resp);
