-- Tiradentes Boutique Salão: banco de dados (MySQL 8.0+ / MariaDB 10.5+)
-- Multi-restaurante: todo dado pertence a um restaurante (restaurante_id).
-- Uso:  mysql -u ROOT -p < schema.sql   (cria o banco "salao")

CREATE DATABASE IF NOT EXISTS salao CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE salao;

SET NAMES utf8mb4;

-- ---------------------------------------------------------------
-- Restaurantes e usuários
-- ---------------------------------------------------------------
CREATE TABLE restaurantes (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome            VARCHAR(120) NOT NULL,
  slug            VARCHAR(60)  NOT NULL,
  duracao_padrao_min SMALLINT UNSIGNED NOT NULL DEFAULT 90,
  ativo           TINYINT(1) NOT NULL DEFAULT 1,
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_restaurantes_slug (slug)
) ENGINE=InnoDB;

-- superadmin = você (dono da plataforma): enxerga todos os restaurantes, restaurante_id fica nulo.
CREATE TABLE usuarios (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NULL,
  nome            VARCHAR(120) NOT NULL,
  email           VARCHAR(160) NOT NULL,
  senha_hash      VARCHAR(255) NOT NULL,            -- password_hash() do PHP, nunca a senha
  perfil          ENUM('dono','gerente','recepcao','atendimento') NOT NULL DEFAULT 'recepcao',
  superadmin      TINYINT(1) NOT NULL DEFAULT 0,
  ativo           TINYINT(1) NOT NULL DEFAULT 1,
  trocar_senha    TINYINT(1) NOT NULL DEFAULT 1,    -- obriga trocar a senha no primeiro acesso
  ultimo_login    DATETIME NULL,
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email (email),
  KEY ix_usuarios_rest (restaurante_id),
  CONSTRAINT fk_usuarios_rest FOREIGN KEY (restaurante_id) REFERENCES restaurantes (id)
) ENGINE=InnoDB;

-- Limite de tentativas de login (por e-mail e por IP)
CREATE TABLE tentativas_login (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email     VARCHAR(160) NOT NULL,
  ip        VARCHAR(45)  NOT NULL,
  sucesso   TINYINT(1) NOT NULL DEFAULT 0,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_tent_email (email, criado_em),
  KEY ix_tent_ip (ip, criado_em)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Salão: garçons e mesas
-- ---------------------------------------------------------------
CREATE TABLE garcons (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NOT NULL,
  usuario_id      INT UNSIGNED NULL,                -- liga ao login, se o garçom tiver acesso
  nome            VARCHAR(80) NOT NULL,
  turno           ENUM('almoco','jantar') NOT NULL DEFAULT 'almoco',
  ativo           TINYINT(1) NOT NULL DEFAULT 1,    -- 0 = em pausa
  PRIMARY KEY (id),
  KEY ix_garcons_rest (restaurante_id),
  CONSTRAINT fk_garcons_rest FOREIGN KEY (restaurante_id) REFERENCES restaurantes (id),
  CONSTRAINT fk_garcons_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE mesas (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NOT NULL,
  codigo          VARCHAR(10) NOT NULL,             -- M01, M02...
  lugares         TINYINT UNSIGNED NOT NULL,
  area            VARCHAR(40) NOT NULL DEFAULT 'Interno',
  setor           VARCHAR(10) NOT NULL DEFAULT 'A',
  pos_x           DECIMAL(5,2) NOT NULL DEFAULT 0,  -- posição no mapa, em %
  pos_y           DECIMAL(5,2) NOT NULL DEFAULT 0,
  garcom_id       INT UNSIGNED NULL,                -- garçom responsável agora
  limpeza_desde   DATETIME NULL,                    -- preenchido = aguardando limpeza
  ativa           TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_mesas_codigo (restaurante_id, codigo),
  CONSTRAINT fk_mesas_rest FOREIGN KEY (restaurante_id) REFERENCES restaurantes (id),
  CONSTRAINT fk_mesas_garcom FOREIGN KEY (garcom_id) REFERENCES garcons (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Clientes (CRM)
-- ---------------------------------------------------------------
CREATE TABLE clientes (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NOT NULL,
  nome            VARCHAR(120) NOT NULL,
  telefone        VARCHAR(20)  NOT NULL,            -- só dígitos, com DDD
  email           VARCHAR(160) NULL,
  aniversario     DATE NULL,
  observacoes     TEXT NULL,
  aceita_campanhas TINYINT(1) NOT NULL DEFAULT 0,   -- LGPD: consentimento para mensagens
  consentimento_em DATETIME NULL,
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_clientes_tel (restaurante_id, telefone),
  KEY ix_clientes_nome (restaurante_id, nome),
  CONSTRAINT fk_clientes_rest FOREIGN KEY (restaurante_id) REFERENCES restaurantes (id)
) ENGINE=InnoDB;

CREATE TABLE cliente_preferencias (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id  INT UNSIGNED NOT NULL,
  preferencia VARCHAR(80) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pref (cliente_id, preferencia),
  CONSTRAINT fk_pref_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Datas comemorativas além do aniversário (casamento, formatura...). O app usa só dia e mês.
CREATE TABLE cliente_datas (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id  INT UNSIGNED NOT NULL,
  rotulo      VARCHAR(80) NOT NULL,
  data        DATE NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_data (cliente_id, rotulo),
  CONSTRAINT fk_datas_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Reservas, fila e visitas
-- ---------------------------------------------------------------
CREATE TABLE reservas (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NOT NULL,
  cliente_id      INT UNSIGNED NULL,
  mesa_id         INT UNSIGNED NULL,
  nome            VARCHAR(120) NOT NULL,
  telefone        VARCHAR(20)  NOT NULL,
  pessoas         TINYINT UNSIGNED NOT NULL,
  inicio          DATETIME NOT NULL,
  duracao_min     SMALLINT UNSIGNED NOT NULL DEFAULT 90,
  status          ENUM('confirmada','chegou','sentada','concluida','cancelada','nao_compareceu') NOT NULL DEFAULT 'confirmada',
  observacoes     VARCHAR(300) NULL,
  criado_por      INT UNSIGNED NULL,
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_reservas_mesa (mesa_id, inicio),
  KEY ix_reservas_dia (restaurante_id, inicio),
  CONSTRAINT fk_reservas_rest FOREIGN KEY (restaurante_id) REFERENCES restaurantes (id),
  CONSTRAINT fk_reservas_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE SET NULL,
  CONSTRAINT fk_reservas_mesa FOREIGN KEY (mesa_id) REFERENCES mesas (id) ON DELETE SET NULL,
  CONSTRAINT fk_reservas_usuario FOREIGN KEY (criado_por) REFERENCES usuarios (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE fila_espera (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NOT NULL,
  cliente_id      INT UNSIGNED NULL,
  nome            VARCHAR(120) NOT NULL,
  telefone        VARCHAR(20)  NULL,
  pessoas         TINYINT UNSIGNED NOT NULL,
  chegada         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status          ENUM('aguardando','sentado','desistiu') NOT NULL DEFAULT 'aguardando',
  PRIMARY KEY (id),
  KEY ix_fila (restaurante_id, status, chegada),
  CONSTRAINT fk_fila_rest FOREIGN KEY (restaurante_id) REFERENCES restaurantes (id),
  CONSTRAINT fk_fila_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Cada linha é uma visita. Sem "saida" = mesa ocupada agora (alimenta o cronômetro).
-- mesa_ocupada só vale enquanto a visita está aberta: o UNIQUE impede duas visitas abertas na mesma mesa.
CREATE TABLE visitas (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NOT NULL,
  cliente_id      INT UNSIGNED NULL,
  mesa_id         INT UNSIGNED NOT NULL,
  garcom_id       INT UNSIGNED NULL,
  reserva_id      INT UNSIGNED NULL,
  nome            VARCHAR(120) NOT NULL,
  pessoas         TINYINT UNSIGNED NOT NULL,
  entrada         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  saida           DATETIME NULL,
  previsto_min    SMALLINT UNSIGNED NOT NULL DEFAULT 90,
  mesa_ocupada    INT UNSIGNED GENERATED ALWAYS AS (IF(saida IS NULL, mesa_id, NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_mesa_ocupada (mesa_ocupada),
  KEY ix_visitas_cliente (cliente_id, entrada),
  KEY ix_visitas_rest (restaurante_id, entrada),
  CONSTRAINT fk_visitas_rest FOREIGN KEY (restaurante_id) REFERENCES restaurantes (id),
  CONSTRAINT fk_visitas_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE SET NULL,
  CONSTRAINT fk_visitas_mesa FOREIGN KEY (mesa_id) REFERENCES mesas (id),
  CONSTRAINT fk_visitas_garcom FOREIGN KEY (garcom_id) REFERENCES garcons (id) ON DELETE SET NULL,
  CONSTRAINT fk_visitas_reserva FOREIGN KEY (reserva_id) REFERENCES reservas (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Campanhas e auditoria
-- ---------------------------------------------------------------
CREATE TABLE envios_campanha (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NOT NULL,
  cliente_id      INT UNSIGNED NOT NULL,
  tipo            ENUM('aniversario','data_comemorativa','recorrente','reativacao') NOT NULL,
  enviado_por     INT UNSIGNED NULL,
  enviado_em      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_envios (cliente_id, tipo, enviado_em),
  CONSTRAINT fk_envios_rest FOREIGN KEY (restaurante_id) REFERENCES restaurantes (id),
  CONSTRAINT fk_envios_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
  CONSTRAINT fk_envios_usuario FOREIGN KEY (enviado_por) REFERENCES usuarios (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE log_acoes (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurante_id  INT UNSIGNED NULL,
  usuario_id      INT UNSIGNED NULL,
  acao            VARCHAR(40) NOT NULL,             -- ex.: reserva.cancelar, cliente.remover
  entidade        VARCHAR(40) NULL,
  entidade_id     INT UNSIGNED NULL,
  detalhes        JSON NULL,
  ip              VARCHAR(45) NULL,
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_log (restaurante_id, criado_em),
  KEY ix_log_usuario (usuario_id, criado_em)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Resumo do cliente: visitas, última visita e nível de fidelidade
-- ---------------------------------------------------------------
CREATE VIEW v_clientes_resumo AS
SELECT c.id, c.restaurante_id, c.nome, c.telefone,
       COUNT(v.id)       AS total_visitas,
       MAX(v.entrada)    AS ultima_visita,
       CASE WHEN COUNT(v.id) >= 8 THEN 'Diamante'
            WHEN COUNT(v.id) >= 5 THEN 'Ouro'
            WHEN COUNT(v.id) >= 3 THEN 'Prata'
            ELSE 'Convidado' END AS nivel
FROM clientes c
LEFT JOIN visitas v ON v.cliente_id = c.id AND v.saida IS NOT NULL
GROUP BY c.id, c.restaurante_id, c.nome, c.telefone;

-- Primeiro restaurante (o usuário dono é criado depois, por script, com senha embaralhada).
INSERT INTO restaurantes (nome, slug) VALUES ('Tiradentes Boutique Salão', 'tiradentes');
