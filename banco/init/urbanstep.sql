-- =============================================================
--  UrbanStep - E-commerce especializado em tênis
--  Banco de dados: PostgreSQL
-- =============================================================

DROP TABLE IF EXISTS alertas, itens_salvos, trocas, reservas, drops, itens_pedido, pedidos,
                     estoque, produtos, categorias, marcas, medidas_usuario, usuarios CASCADE;


-- -------------------------------------------------------------
-- USUÁRIOS
-- -------------------------------------------------------------
CREATE TABLE usuarios (
    id          SERIAL PRIMARY KEY,
    nome        VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    senha_hash  VARCHAR(255) NOT NULL,
    telefone    VARCHAR(20),
    criado_em   TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- Funcionalidade: cadastro de medida do usuário
CREATE TABLE medidas_usuario (
    usuario_id         INT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    tamanho            SMALLINT     NOT NULL CHECK (tamanho BETWEEN 30 AND 50),  -- numeração BR
    comprimento_pe_cm  NUMERIC(4,1) CHECK (comprimento_pe_cm > 0),
    largura_pe         VARCHAR(10)  CHECK (largura_pe IN ('estreito', 'normal', 'largo')),
    atualizado_em      TIMESTAMP    NOT NULL DEFAULT NOW()
);


-- -------------------------------------------------------------
-- CATÁLOGO
-- -------------------------------------------------------------
CREATE TABLE marcas (
    id    SERIAL PRIMARY KEY,
    nome  VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE categorias (
    id    SERIAL PRIMARY KEY,
    nome  VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE produtos (
    id                 SERIAL PRIMARY KEY,
    nome               VARCHAR(120)  NOT NULL,
    descricao          TEXT,
    imagem_url         TEXT,
    marca_id           INT           NOT NULL REFERENCES marcas(id),
    categoria_id       INT           NOT NULL REFERENCES categorias(id),
    genero             VARCHAR(10)   NOT NULL CHECK (genero IN ('masculino', 'feminino', 'unissex')),
    cor                VARCHAR(40),
    material           VARCHAR(40),
    preco              NUMERIC(10,2) NOT NULL CHECK (preco > 0),
    preco_promocional  NUMERIC(10,2) CHECK (preco_promocional > 0 AND preco_promocional < preco),
    ativo              BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em          TIMESTAMP     NOT NULL DEFAULT NOW()
);

-- Funcionalidade: gestão de estoque (quantidade por produto e tamanho)
CREATE TABLE estoque (
    id          SERIAL PRIMARY KEY,
    produto_id  INT      NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
    tamanho     SMALLINT NOT NULL CHECK (tamanho BETWEEN 30 AND 50),
    quantidade  INT      NOT NULL DEFAULT 0 CHECK (quantidade >= 0),
    UNIQUE (produto_id, tamanho)
);

-- Índices para os filtros avançados de busca
CREATE INDEX idx_produtos_marca     ON produtos (marca_id);
CREATE INDEX idx_produtos_categoria ON produtos (categoria_id);
CREATE INDEX idx_produtos_preco     ON produtos (preco);
CREATE INDEX idx_estoque_tamanho    ON estoque  (tamanho);


-- -------------------------------------------------------------
-- PEDIDOS
-- -------------------------------------------------------------
CREATE TABLE pedidos (
    id          SERIAL PRIMARY KEY,
    usuario_id  INT           NOT NULL REFERENCES usuarios(id),
    status      VARCHAR(20)   NOT NULL DEFAULT 'pendente'
                CHECK (status IN ('pendente', 'pago', 'enviado', 'entregue', 'cancelado')),
    total       NUMERIC(10,2) NOT NULL DEFAULT 0,
    criado_em   TIMESTAMP     NOT NULL DEFAULT NOW()
);

CREATE TABLE itens_pedido (
    id              SERIAL PRIMARY KEY,
    pedido_id       INT           NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    estoque_id      INT           NOT NULL REFERENCES estoque(id),   -- produto + tamanho
    quantidade      INT           NOT NULL CHECK (quantidade > 0),
    preco_unitario  NUMERIC(10,2) NOT NULL CHECK (preco_unitario > 0)
);

CREATE TABLE itens_salvos (
    id          SERIAL PRIMARY KEY,
    usuario_id  INT       NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    produto_id  INT       NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (usuario_id, produto_id)
);


-- -------------------------------------------------------------
-- Funcionalidade: sistema de reserva (drop / pré-venda)
-- -------------------------------------------------------------
CREATE TABLE drops (
    id                SERIAL PRIMARY KEY,
    produto_id        INT       NOT NULL REFERENCES produtos(id),
    inicio_reservas   TIMESTAMP NOT NULL,
    data_lancamento   TIMESTAMP NOT NULL,
    quantidade_total  INT       NOT NULL CHECK (quantidade_total > 0),
    CHECK (data_lancamento > inicio_reservas)
);

CREATE TABLE reservas (
    id          SERIAL PRIMARY KEY,
    drop_id     INT         NOT NULL REFERENCES drops(id) ON DELETE CASCADE,
    usuario_id  INT         NOT NULL REFERENCES usuarios(id),
    tamanho     SMALLINT    NOT NULL CHECK (tamanho BETWEEN 30 AND 50),
    status      VARCHAR(15) NOT NULL DEFAULT 'ativa'
                CHECK (status IN ('ativa', 'confirmada', 'cancelada')),
    criado_em   TIMESTAMP   NOT NULL DEFAULT NOW(),
    UNIQUE (drop_id, usuario_id)          -- uma reserva por usuário em cada drop
);


-- -------------------------------------------------------------
-- Funcionalidade: primeira troca grátis
-- (gratuita = TRUE quando é a primeira troca do usuário)
-- -------------------------------------------------------------
CREATE TABLE trocas (
    id              SERIAL PRIMARY KEY,
    item_pedido_id  INT           NOT NULL REFERENCES itens_pedido(id),
    motivo          VARCHAR(20)   NOT NULL
                    CHECK (motivo IN ('tamanho', 'defeito', 'arrependimento', 'outro')),
    novo_tamanho    SMALLINT      CHECK (novo_tamanho BETWEEN 30 AND 50),
    gratuita        BOOLEAN       NOT NULL DEFAULT FALSE,
    valor_frete     NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (valor_frete >= 0),
    status          VARCHAR(15)   NOT NULL DEFAULT 'solicitada'
                    CHECK (status IN ('solicitada', 'aprovada', 'recusada', 'concluida')),
    criado_em       TIMESTAMP     NOT NULL DEFAULT NOW()
);


-- -------------------------------------------------------------
-- Funcionalidade: alertas de volta ao estoque e de desconto
-- -------------------------------------------------------------
CREATE TABLE alertas (
    id            SERIAL PRIMARY KEY,
    usuario_id    INT         NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    produto_id    INT         NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
    tamanho       SMALLINT    CHECK (tamanho BETWEEN 30 AND 50),   -- NULL = qualquer tamanho
    tipo          VARCHAR(10) NOT NULL CHECK (tipo IN ('estoque', 'desconto')),
    ativo         BOOLEAN     NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP   NOT NULL DEFAULT NOW()
);


-- =============================================================
--  DADOS DE EXEMPLO
-- =============================================================
INSERT INTO marcas (nome) VALUES
    ('Nike'), ('Adidas'), ('New Balance'), ('Vans'), ('Asics');

INSERT INTO categorias (nome) VALUES
    ('Corrida'), ('Casual'), ('Basquete'), ('Skate');

INSERT INTO produtos (nome, descricao, marca_id, categoria_id, genero, cor, material, preco, preco_promocional) VALUES
    ('Air Max 90',          'Clássico com amortecimento Air visível.',    1, 2, 'unissex',   'Branco',   'Couro',   899.99, NULL),
    ('Ultraboost Light',    'Tênis de corrida com entressola Boost.',      2, 1, 'masculino', 'Preto',    'Malha',   999.99, 849.99),
    ('574 Core',            'Modelo casual retrô.',                        3, 2, 'unissex',   'Cinza',    'Camurça', 649.99, NULL),
    ('Old Skool',           'Modelo clássico de skate.',                   4, 4, 'unissex',   'Preto',    'Lona',    399.99, 349.99),
    ('Gel-Nimbus 26',       'Máximo conforto para longas distâncias.',     5, 1, 'feminino',  'Azul',     'Malha',  1099.99, NULL),
    ('Air Jordan 1 Mid',    'Cano médio inspirado no basquete.',           1, 3, 'masculino', 'Vermelho', 'Couro',  1199.99, NULL);

INSERT INTO estoque (produto_id, tamanho, quantidade) VALUES
    (1, 39, 5), (1, 40, 8), (1, 41, 0), (1, 42, 3),
    (2, 40, 4), (2, 41, 6), (2, 42, 2),
    (3, 38, 7), (3, 39, 0), (3, 40, 5),
    (4, 37, 10), (4, 39, 6), (4, 41, 4),
    (5, 35, 3), (5, 36, 0), (5, 37, 2),
    (6, 41, 0), (6, 42, 0), (6, 43, 1);

INSERT INTO usuarios (nome, email, senha_hash, telefone) VALUES
    ('Ana Souza',    'ana@email.com',   'hash_exemplo_1', '(49) 99999-0001'),
    ('Bruno Lima',   'bruno@email.com', 'hash_exemplo_2', '(49) 99999-0002'),
    ('Carla Mendes', 'carla@email.com', 'hash_exemplo_3', '(49) 99999-0003');

INSERT INTO medidas_usuario (usuario_id, tamanho, comprimento_pe_cm, largura_pe) VALUES
    (1, 36, 23.5, 'normal'),
    (2, 41, 26.5, 'largo'),
    (3, 39, 25.0, 'estreito');

INSERT INTO pedidos (usuario_id, status, total) VALUES
    (2, 'entregue', 849.99),
    (3, 'entregue', 649.99),
    (2, 'pago',     349.99);

INSERT INTO itens_pedido (pedido_id, estoque_id, quantidade, preco_unitario) VALUES
    (1, 6,  1, 849.99),   -- Ultraboost tam. 41
    (2, 10, 1, 649.99),   -- 574 Core tam. 40
    (3, 13, 1, 349.99);   -- Old Skool tam. 41

INSERT INTO drops (produto_id, inicio_reservas, data_lancamento, quantidade_total) VALUES
    (6, '2026-11-01 10:00', '2026-11-15 10:00', 50);

INSERT INTO reservas (drop_id, usuario_id, tamanho) VALUES
    (1, 2, 41),
    (1, 3, 39);

INSERT INTO trocas (item_pedido_id, motivo, novo_tamanho, gratuita, valor_frete, status) VALUES
    (1, 'tamanho', 42, TRUE, 0, 'concluida');   -- primeira troca do Bruno: grátis

INSERT INTO alertas (usuario_id, produto_id, tamanho, tipo) VALUES
    (2, 1, 41, 'estoque'),     -- Air Max 90 tam. 41 está zerado
    (1, 5, 36, 'estoque'),     -- Gel-Nimbus tam. 36 está zerado
    (3, 2, NULL, 'desconto');  -- Ultraboost entrou em promoção


-- =============================================================
--  CONSULTAS DE EXEMPLO
-- =============================================================

-- 1) Filtros avançados: tênis de corrida, até R$ 1.000, com tamanho 41 disponível
SELECT p.id, p.nome, m.nome AS marca, c.nome AS categoria,
       COALESCE(p.preco_promocional, p.preco) AS preco_final, e.quantidade
  FROM produtos p
  JOIN marcas m     ON m.id = p.marca_id
  JOIN categorias c ON c.id = p.categoria_id
  JOIN estoque e    ON e.produto_id = p.id
 WHERE p.ativo
   AND c.nome = 'Corrida'
   AND COALESCE(p.preco_promocional, p.preco) <= 1000
   AND e.tamanho = 41
   AND e.quantidade > 0;

-- 2) Estoque: baixa ao confirmar uma venda (só baixa se houver quantidade)
-- UPDATE estoque SET quantidade = quantidade - 1
--  WHERE id = 6 AND quantidade >= 1;

-- 3) Primeira troca grátis: o usuário já usou a troca gratuita?
SELECT EXISTS (
    SELECT 1
      FROM trocas t
      JOIN itens_pedido ip ON ip.id = t.item_pedido_id
      JOIN pedidos p       ON p.id  = ip.pedido_id
     WHERE p.usuario_id = 2
       AND t.status <> 'recusada'
) AS ja_usou_troca_gratis;

-- 4) Alertas que já podem ser disparados (voltou ao estoque ou entrou em promoção)
SELECT a.id, u.nome AS usuario, p.nome AS produto, a.tamanho, a.tipo
  FROM alertas a
  JOIN usuarios u ON u.id = a.usuario_id
  JOIN produtos p ON p.id = a.produto_id
 WHERE a.ativo
   AND (
        (a.tipo = 'estoque' AND EXISTS (
            SELECT 1 FROM estoque e
             WHERE e.produto_id = a.produto_id
               AND (a.tamanho IS NULL OR e.tamanho = a.tamanho)
               AND e.quantidade > 0))
     OR (a.tipo = 'desconto' AND p.preco_promocional IS NOT NULL)
   );

-- 5) Produtos disponíveis no tamanho cadastrado do usuário
SELECT p.nome, e.tamanho, e.quantidade
  FROM medidas_usuario mu
  JOIN estoque e  ON e.tamanho = mu.tamanho AND e.quantidade > 0
  JOIN produtos p ON p.id = e.produto_id
 WHERE mu.usuario_id = 3;

-- 6) Reservas de um drop
SELECT d.id AS drop_id, p.nome AS produto, d.data_lancamento,
       COUNT(r.id) FILTER (WHERE r.status <> 'cancelada') AS reservas,
       d.quantidade_total
  FROM drops d
  JOIN produtos p      ON p.id = d.produto_id
  LEFT JOIN reservas r ON r.drop_id = d.id
 GROUP BY d.id, p.nome;
