CREATE TABLE IF NOT EXISTS itens_salvos (
    id          SERIAL PRIMARY KEY,
    usuario_id  INT       NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    produto_id  INT       NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (usuario_id, produto_id)
);
