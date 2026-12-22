<?php
declare(strict_types=1);

// Base comum de todas as rotas: configuração, banco, sessão, respostas JSON, CSRF e perfis.

date_default_timezone_set('America/Sao_Paulo');

function config(string $chave, $padrao = null)
{
    static $cfg = null;
    if ($cfg === null) {
        $arq = getenv('SALAO_CONFIG') ?: __DIR__ . '/../config/config.php';
        if (!is_file($arq)) {
            responder(500, ['erro' => 'Servidor não configurado.']);
        }
        $cfg = require $arq;
    }
    return $cfg[$chave] ?? $padrao;
}

function responder(int $status, array $dados): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function falhar(int $status, string $mensagem): void
{
    responder($status, ['erro' => $mensagem]);
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        try {
            $pdo = new PDO(config('db_dsn'), config('db_user'), config('db_pass'), [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
            if ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
                $pdo->exec("SET NAMES utf8mb4, time_zone = '-03:00'");
            }
        } catch (Throwable $e) {
            error_log('salao: falha ao conectar no banco: ' . $e->getMessage());
            falhar(503, 'Sistema indisponível. Tente novamente em instantes.');
        }
    }
    return $pdo;
}

function agora(): string
{
    return date('Y-m-d H:i:s');
}

function ip_cliente(): string
{
    if (config('confiar_proxy', false) && !empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $ip = trim(explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'])[0]);
        if (filter_var($ip, FILTER_VALIDATE_IP)) {
            return $ip;
        }
    }
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

function metodo(array $permitidos): string
{
    $m = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($m, $permitidos, true)) {
        header('Allow: ' . implode(', ', $permitidos));
        falhar(405, 'Método não permitido.');
    }
    return $m;
}

// Lê o corpo JSON. Exigir application/json impede que um formulário de outro site envie dados.
function corpo(): array
{
    $tipo = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($tipo, 'application/json') !== 0) {
        falhar(415, 'Envie os dados em JSON.');
    }
    $bruto = file_get_contents('php://input', false, null, 0, 65537);
    if ($bruto === false || strlen($bruto) > 65536) {
        falhar(413, 'Pedido grande demais.');
    }
    $dados = json_decode($bruto, true);
    if (!is_array($dados)) {
        falhar(400, 'JSON inválido.');
    }
    return $dados;
}

function texto($valor, int $max): string
{
    return is_string($valor) ? trim(mb_substr($valor, 0, $max)) : '';
}

// ---------------------------------------------------------------- sessão

function iniciar_sessao(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('salao_sid');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $https || (bool) config('cookie_seguro', true),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function encerrar_sessao(): void
{
    iniciar_sessao();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 3600, 'path' => $p['path'], 'secure' => $p['secure'],
            'httponly' => true, 'samesite' => 'Lax',
        ]);
    }
    session_destroy();
}

// Carrega o usuário a cada pedido. Assim, desativar alguém ou mudar o perfil vale na hora.
function usuario_logado(): ?array
{
    iniciar_sessao();
    $id = $_SESSION['uid'] ?? null;
    if (!$id) {
        return null;
    }
    $limite = (int) config('sessao_minutos', 720) * 60;
    if (time() - ($_SESSION['ultimo_acesso'] ?? 0) > $limite) {
        encerrar_sessao();
        return null;
    }
    $st = db()->prepare(
        'SELECT u.id, u.restaurante_id, u.nome, u.email, u.perfil, u.superadmin, u.ativo, u.trocar_senha,
                r.nome AS restaurante_nome, r.ativo AS restaurante_ativo
           FROM usuarios u LEFT JOIN restaurantes r ON r.id = u.restaurante_id
          WHERE u.id = ?'
    );
    $st->execute([$id]);
    $u = $st->fetch();
    if (!$u || !$u['ativo'] || ($u['restaurante_id'] !== null && !$u['restaurante_ativo'])) {
        encerrar_sessao();
        return null;
    }
    $_SESSION['ultimo_acesso'] = time();
    return $u;
}

function token_csrf(): string
{
    iniciar_sessao();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function exigir_csrf(): void
{
    $enviado = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if ($enviado === '' || !hash_equals(token_csrf(), $enviado)) {
        falhar(403, 'Sessão inválida. Recarregue a página e tente de novo.');
    }
}

// Rotas protegidas. $perfis vazio = qualquer perfil logado.
// $permitirTrocaSenha: quem ainda tem senha temporária só acessa a troca de senha.
function exigir_login(array $perfis = [], bool $permitirTrocaSenha = false): array
{
    $u = usuario_logado();
    if (!$u) {
        falhar(401, 'Faça login para continuar.');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        exigir_csrf();
    }
    if ($u['trocar_senha'] && !$permitirTrocaSenha) {
        falhar(403, 'Troque a senha temporária antes de continuar.');
    }
    if ($perfis && !$u['superadmin'] && !in_array($u['perfil'], $perfis, true)) {
        falhar(403, 'Seu perfil não tem permissão para isso.');
    }
    return $u;
}

function dados_usuario(array $u): array
{
    return [
        'id'           => (int) $u['id'],
        'nome'         => $u['nome'],
        'email'        => $u['email'],
        'perfil'       => $u['perfil'],
        'superadmin'   => (bool) $u['superadmin'],
        'ativo'        => (bool) $u['ativo'],
        'trocar_senha' => (bool) $u['trocar_senha'],
        'restaurante'  => $u['restaurante_id'] === null ? null
                          : ['id' => (int) $u['restaurante_id'], 'nome' => $u['restaurante_nome'] ?? null],
    ];
}

function registrar_acao(?array $u, string $acao, ?string $entidade = null, ?int $entidadeId = null, array $detalhes = []): void
{
    try {
        db()->prepare(
            'INSERT INTO log_acoes (restaurante_id, usuario_id, acao, entidade, entidade_id, detalhes, ip, criado_em)
             VALUES (?,?,?,?,?,?,?,?)'
        )->execute([
            $u['restaurante_id'] ?? null, $u['id'] ?? null, $acao, $entidade, $entidadeId,
            $detalhes ? json_encode($detalhes, JSON_UNESCAPED_UNICODE) : null, ip_cliente(), agora(),
        ]);
    } catch (Throwable $e) {
        error_log('salao: falha ao gravar log: ' . $e->getMessage());
    }
}

// ---------------------------------------------------------------- senhas

function validar_senha_nova(string $senha, string $email): ?string
{
    $min = (int) config('senha_min', 10);
    if (strlen($senha) < $min) {
        return "A senha precisa ter pelo menos $min caracteres.";
    }
    if (strlen($senha) > 72) {
        return 'A senha pode ter no máximo 72 caracteres.';
    }
    if (!preg_match('/[A-Za-z]/', $senha) || !preg_match('/\d/', $senha)) {
        return 'Use letras e números na senha.';
    }
    if (strcasecmp($senha, $email) === 0) {
        return 'A senha não pode ser igual ao e-mail.';
    }
    return null;
}

function hash_senha(string $senha): string
{
    return password_hash($senha, PASSWORD_DEFAULT, ['cost' => 12]);
}

// Senha temporária legível, sem caracteres que se confundem (0/O, 1/l/I).
function senha_temporaria(): string
{
    $alfabeto = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    do {
        $s = '';
        for ($i = 0; $i < 14; $i++) {
            $s .= $alfabeto[random_int(0, strlen($alfabeto) - 1)];
        }
    } while (!preg_match('/[A-Za-z]/', $s) || !preg_match('/\d/', $s));
    return $s;
}
