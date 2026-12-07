CREATE TABLE IF NOT EXISTS perfis (
    id_perfil SERIAL PRIMARY KEY,
    codigo VARCHAR(60) NOT NULL UNIQUE,
    nome_perfil VARCHAR(100) NOT NULL,
    tipo_perfil VARCHAR(20) NOT NULL CHECK (tipo_perfil IN ('customer', 'staff')),
    descricao TEXT
);

INSERT INTO perfis (codigo, nome_perfil, tipo_perfil, descricao) VALUES
    ('admin', 'Administrador', 'staff', 'Acesso administrativo'),
    ('customer', 'Cliente', 'customer', 'Acesso de cliente')
ON CONFLICT (codigo) DO UPDATE SET
    nome_perfil = EXCLUDED.nome_perfil,
    tipo_perfil = EXCLUDED.tipo_perfil,
    descricao = EXCLUDED.descricao;

SELECT setval(pg_get_serial_sequence('perfis', 'id_perfil'), (SELECT MAX(id_perfil) FROM perfis), TRUE);

ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS perfil_id INTEGER;
UPDATE usuarios
   SET perfil_id = (SELECT id_perfil FROM perfis WHERE codigo = 'customer')
 WHERE perfil_id IS NULL;
ALTER TABLE usuarios ALTER COLUMN perfil_id DROP DEFAULT;
ALTER TABLE usuarios ALTER COLUMN perfil_id SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM pg_constraint
         WHERE conname = 'usuarios_perfil_id_fkey'
           AND conrelid = 'usuarios'::regclass
    ) THEN
        ALTER TABLE usuarios
            ADD CONSTRAINT usuarios_perfil_id_fkey
            FOREIGN KEY (perfil_id) REFERENCES perfis(id_perfil);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS programas (
    id_programa SERIAL PRIMARY KEY,
    codigo VARCHAR(180) NOT NULL UNIQUE,
    nome_programa VARCHAR(150) NOT NULL,
    url_programa VARCHAR(255) NOT NULL,
    metodo VARCHAR(10) NOT NULL,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('frontend', 'backend')),
    modulo VARCHAR(80) NOT NULL,
    descricao TEXT
);

ALTER TABLE programas
    DROP CONSTRAINT IF EXISTS programas_tipo_metodo_url_programa_key;

CREATE TABLE IF NOT EXISTS programa_perfil (
    id_perfil INTEGER NOT NULL REFERENCES perfis(id_perfil) ON DELETE CASCADE,
    id_programa INTEGER NOT NULL REFERENCES programas(id_programa) ON DELETE CASCADE,
    PRIMARY KEY (id_perfil, id_programa)
);

INSERT INTO programas (codigo, nome_programa, url_programa, metodo, tipo, modulo, descricao) VALUES
    ('backend:POST:/auth/login', 'Entrar', '/auth/login', 'POST', 'backend', 'Autenticação', 'Iniciar sessão'),
    ('backend:GET:/auth/me', 'Consultar sessão', '/auth/me', 'GET', 'backend', 'Autenticação', 'Consultar a sessão atual'),
    ('backend:POST:/auth/logout', 'Sair', '/auth/logout', 'POST', 'backend', 'Autenticação', 'Encerrar sessão'),
    ('backend:GET:/auth/permissions', 'Consultar permissões', '/auth/permissions', 'GET', 'backend', 'Autenticação', 'Consultar permissões do perfil atual'),
    ('backend:GET:/health', 'Verificar API', '/health', 'GET', 'backend', 'Infraestrutura', 'Verificar disponibilidade da API'),
    ('backend:GET:/usuarios', 'Listar usuários', '/usuarios', 'GET', 'backend', 'Usuários', 'Listar usuários'),
    ('backend:POST:/usuarios', 'Criar usuário', '/usuarios', 'POST', 'backend', 'Usuários', 'Criar conta de cliente'),
    ('backend:GET:/usuarios/{id}', 'Consultar usuário', '/usuarios/{id}', 'GET', 'backend', 'Usuários', 'Consultar usuário por ID'),
    ('backend:PUT:/usuarios/{id}', 'Atualizar usuário', '/usuarios/{id}', 'PUT', 'backend', 'Usuários', 'Atualizar usuário'),
    ('backend:DELETE:/usuarios/{id}', 'Remover usuário', '/usuarios/{id}', 'DELETE', 'backend', 'Usuários', 'Remover usuário'),
    ('backend:GET:/usuarios/{usuarioId}/medidas', 'Consultar medidas', '/usuarios/{usuarioId}/medidas', 'GET', 'backend', 'Usuários', 'Consultar medidas do usuário'),
    ('backend:PUT:/usuarios/{usuarioId}/medidas', 'Atualizar medidas', '/usuarios/{usuarioId}/medidas', 'PUT', 'backend', 'Usuários', 'Atualizar medidas do usuário'),
    ('backend:DELETE:/usuarios/{usuarioId}/medidas', 'Remover medidas', '/usuarios/{usuarioId}/medidas', 'DELETE', 'backend', 'Usuários', 'Remover medidas do usuário'),
    ('backend:GET:/usuarios/{usuarioId}/produtos-no-tamanho', 'Consultar produtos por tamanho', '/usuarios/{usuarioId}/produtos-no-tamanho', 'GET', 'backend', 'Usuários', 'Consultar produtos no tamanho do usuário'),
    ('backend:GET:/usuarios/{usuarioId}/troca-gratis', 'Consultar troca grátis', '/usuarios/{usuarioId}/troca-gratis', 'GET', 'backend', 'Usuários', 'Consultar disponibilidade de troca grátis'),
    ('backend:GET:/itens-salvos', 'Listar itens salvos', '/itens-salvos', 'GET', 'backend', 'Itens salvos', 'Listar itens salvos pelo cliente'),
    ('backend:POST:/itens-salvos', 'Salvar produto', '/itens-salvos', 'POST', 'backend', 'Itens salvos', 'Salvar produto para o cliente'),
    ('backend:DELETE:/itens-salvos/{produtoId}', 'Remover item salvo', '/itens-salvos/{produtoId}', 'DELETE', 'backend', 'Itens salvos', 'Remover produto salvo'),
    ('backend:GET:/marcas', 'Listar marcas', '/marcas', 'GET', 'backend', 'Marcas', 'Listar marcas'),
    ('backend:POST:/marcas', 'Criar marca', '/marcas', 'POST', 'backend', 'Marcas', 'Criar marca'),
    ('backend:GET:/marcas/{id}', 'Consultar marca', '/marcas/{id}', 'GET', 'backend', 'Marcas', 'Consultar marca por ID'),
    ('backend:PUT:/marcas/{id}', 'Atualizar marca', '/marcas/{id}', 'PUT', 'backend', 'Marcas', 'Atualizar marca'),
    ('backend:DELETE:/marcas/{id}', 'Remover marca', '/marcas/{id}', 'DELETE', 'backend', 'Marcas', 'Remover marca'),
    ('backend:GET:/categorias', 'Listar categorias', '/categorias', 'GET', 'backend', 'Categorias', 'Listar categorias'),
    ('backend:POST:/categorias', 'Criar categoria', '/categorias', 'POST', 'backend', 'Categorias', 'Criar categoria'),
    ('backend:GET:/categorias/{id}', 'Consultar categoria', '/categorias/{id}', 'GET', 'backend', 'Categorias', 'Consultar categoria por ID'),
    ('backend:PUT:/categorias/{id}', 'Atualizar categoria', '/categorias/{id}', 'PUT', 'backend', 'Categorias', 'Atualizar categoria'),
    ('backend:DELETE:/categorias/{id}', 'Remover categoria', '/categorias/{id}', 'DELETE', 'backend', 'Categorias', 'Remover categoria'),
    ('backend:GET:/produtos', 'Listar produtos', '/produtos', 'GET', 'backend', 'Produtos', 'Listar catálogo'),
    ('backend:POST:/produtos', 'Criar produto', '/produtos', 'POST', 'backend', 'Produtos', 'Cadastrar produto'),
    ('backend:GET:/produtos/{id}', 'Consultar produto', '/produtos/{id}', 'GET', 'backend', 'Produtos', 'Consultar produto por ID'),
    ('backend:PUT:/produtos/{id}', 'Atualizar produto', '/produtos/{id}', 'PUT', 'backend', 'Produtos', 'Atualizar produto'),
    ('backend:DELETE:/produtos/{id}', 'Remover produto', '/produtos/{id}', 'DELETE', 'backend', 'Produtos', 'Remover produto'),
    ('backend:POST:/admin/product-images', 'Enviar imagem de produto', '/admin/product-images', 'POST', 'backend', 'Produtos', 'Enviar imagem para o catálogo'),
    ('backend:DELETE:/admin/product-images/{imageId}', 'Remover imagem de produto', '/admin/product-images/{imageId}', 'DELETE', 'backend', 'Produtos', 'Remover imagem temporária'),
    ('backend:GET:/estoque', 'Listar estoque', '/estoque', 'GET', 'backend', 'Estoque', 'Listar estoque'),
    ('backend:POST:/estoque', 'Criar estoque', '/estoque', 'POST', 'backend', 'Estoque', 'Cadastrar item de estoque'),
    ('backend:GET:/estoque/{id}', 'Consultar estoque', '/estoque/{id}', 'GET', 'backend', 'Estoque', 'Consultar item de estoque'),
    ('backend:PUT:/estoque/{id}', 'Atualizar estoque', '/estoque/{id}', 'PUT', 'backend', 'Estoque', 'Atualizar item de estoque'),
    ('backend:DELETE:/estoque/{id}', 'Remover estoque', '/estoque/{id}', 'DELETE', 'backend', 'Estoque', 'Remover item de estoque'),
    ('backend:GET:/pedidos', 'Listar pedidos', '/pedidos', 'GET', 'backend', 'Pedidos', 'Listar pedidos'),
    ('backend:POST:/pedidos', 'Criar pedido', '/pedidos', 'POST', 'backend', 'Pedidos', 'Registrar pedido'),
    ('backend:GET:/pedidos/{id}', 'Consultar pedido', '/pedidos/{id}', 'GET', 'backend', 'Pedidos', 'Consultar pedido por ID'),
    ('backend:PATCH:/pedidos/{id}/status', 'Atualizar status do pedido', '/pedidos/{id}/status', 'PATCH', 'backend', 'Pedidos', 'Atualizar status do pedido'),
    ('backend:GET:/pedidos/{pedidoId}/itens', 'Listar itens do pedido', '/pedidos/{pedidoId}/itens', 'GET', 'backend', 'Pedidos', 'Listar itens de um pedido'),
    ('backend:GET:/itens-pedido/{id}', 'Consultar item do pedido', '/itens-pedido/{id}', 'GET', 'backend', 'Pedidos', 'Consultar item de pedido por ID'),
    ('backend:GET:/drops', 'Listar drops', '/drops', 'GET', 'backend', 'Drops', 'Listar lançamentos'),
    ('backend:POST:/drops', 'Criar drop', '/drops', 'POST', 'backend', 'Drops', 'Cadastrar lançamento'),
    ('backend:GET:/drops/{id}', 'Consultar drop', '/drops/{id}', 'GET', 'backend', 'Drops', 'Consultar drop por ID'),
    ('backend:PUT:/drops/{id}', 'Atualizar drop', '/drops/{id}', 'PUT', 'backend', 'Drops', 'Atualizar drop'),
    ('backend:DELETE:/drops/{id}', 'Remover drop', '/drops/{id}', 'DELETE', 'backend', 'Drops', 'Remover drop'),
    ('backend:GET:/reservas', 'Listar reservas', '/reservas', 'GET', 'backend', 'Reservas', 'Listar reservas'),
    ('backend:POST:/reservas', 'Criar reserva', '/reservas', 'POST', 'backend', 'Reservas', 'Reservar produto de um drop'),
    ('backend:GET:/reservas/{id}', 'Consultar reserva', '/reservas/{id}', 'GET', 'backend', 'Reservas', 'Consultar reserva por ID'),
    ('backend:PUT:/reservas/{id}', 'Atualizar reserva', '/reservas/{id}', 'PUT', 'backend', 'Reservas', 'Atualizar reserva'),
    ('backend:DELETE:/reservas/{id}', 'Remover reserva', '/reservas/{id}', 'DELETE', 'backend', 'Reservas', 'Remover reserva'),
    ('backend:PATCH:/reservas/{id}/status', 'Atualizar status da reserva', '/reservas/{id}/status', 'PATCH', 'backend', 'Reservas', 'Atualizar status da reserva'),
    ('backend:GET:/trocas', 'Listar trocas', '/trocas', 'GET', 'backend', 'Trocas', 'Listar solicitações de troca'),
    ('backend:POST:/trocas', 'Criar troca', '/trocas', 'POST', 'backend', 'Trocas', 'Solicitar troca'),
    ('backend:GET:/trocas/{id}', 'Consultar troca', '/trocas/{id}', 'GET', 'backend', 'Trocas', 'Consultar troca por ID'),
    ('backend:PUT:/trocas/{id}', 'Atualizar troca', '/trocas/{id}', 'PUT', 'backend', 'Trocas', 'Atualizar troca'),
    ('backend:PATCH:/trocas/{id}/status', 'Atualizar status da troca', '/trocas/{id}/status', 'PATCH', 'backend', 'Trocas', 'Atualizar status da troca'),
    ('backend:DELETE:/trocas/{id}', 'Remover troca', '/trocas/{id}', 'DELETE', 'backend', 'Trocas', 'Remover troca'),
    ('backend:GET:/alertas', 'Listar alertas', '/alertas', 'GET', 'backend', 'Alertas', 'Listar alertas'),
    ('backend:POST:/alertas', 'Criar alerta', '/alertas', 'POST', 'backend', 'Alertas', 'Criar alerta'),
    ('backend:GET:/alertas/disparaveis', 'Listar alertas disparáveis', '/alertas/disparaveis', 'GET', 'backend', 'Alertas', 'Consultar alertas que podem ser disparados'),
    ('backend:GET:/alertas/{id}', 'Consultar alerta', '/alertas/{id}', 'GET', 'backend', 'Alertas', 'Consultar alerta por ID'),
    ('backend:PUT:/alertas/{id}', 'Atualizar alerta', '/alertas/{id}', 'PUT', 'backend', 'Alertas', 'Atualizar alerta'),
    ('backend:DELETE:/alertas/{id}', 'Remover alerta', '/alertas/{id}', 'DELETE', 'backend', 'Alertas', 'Remover alerta'),
    ('frontend:customer.profile', 'Perfil do cliente', '/perfil.html', 'VIEW', 'frontend', 'Conta', 'Acessar área da conta'),
    ('frontend:customer.save-product', 'Salvar produto', '/#catalogo', 'ACTION', 'frontend', 'Itens salvos', 'Mostrar ação de salvar produto'),
    ('frontend:customer.reserve-drop', 'Reservar drop', '/drops.html', 'ACTION', 'frontend', 'Reservas', 'Mostrar ação de reserva'),
    ('frontend:admin.panel', 'Painel administrativo', '/admin.html', 'VIEW', 'frontend', 'Administração', 'Acessar operações administrativas'),
    ('frontend:catalog.product.create', 'Cadastrar tênis', '/#catalogo', 'ACTION', 'frontend', 'Produtos', 'Mostrar ação de cadastro de tênis'),
    ('frontend:drops.create', 'Cadastrar drop', '/drops.html', 'ACTION', 'frontend', 'Drops', 'Mostrar ação de cadastro de drop')
ON CONFLICT (codigo) DO UPDATE SET
    nome_programa = EXCLUDED.nome_programa,
    url_programa = EXCLUDED.url_programa,
    metodo = EXCLUDED.metodo,
    tipo = EXCLUDED.tipo,
    modulo = EXCLUDED.modulo,
    descricao = EXCLUDED.descricao;

INSERT INTO programa_perfil (id_perfil, id_programa)
SELECT perfil.id_perfil, programa.id_programa
  FROM perfis perfil
 CROSS JOIN programas programa
 WHERE perfil.codigo = 'admin'
ON CONFLICT DO NOTHING;
WITH permissoes_cliente(codigo) AS (
    VALUES
        ('backend:POST:/auth/logout'),
        ('backend:GET:/auth/me'),
        ('backend:GET:/auth/permissions'),
        ('backend:GET:/usuarios/{id}'),
        ('backend:PUT:/usuarios/{id}'),
        ('backend:DELETE:/usuarios/{id}'),
        ('backend:GET:/usuarios/{usuarioId}/medidas'),
        ('backend:PUT:/usuarios/{usuarioId}/medidas'),
        ('backend:DELETE:/usuarios/{usuarioId}/medidas'),
        ('backend:GET:/usuarios/{usuarioId}/produtos-no-tamanho'),
        ('backend:GET:/usuarios/{usuarioId}/troca-gratis'),
        ('backend:GET:/itens-salvos'),
        ('backend:POST:/itens-salvos'),
        ('backend:DELETE:/itens-salvos/{produtoId}'),
        ('backend:GET:/pedidos'),
        ('backend:POST:/pedidos'),
        ('backend:GET:/pedidos/{id}'),
        ('backend:GET:/pedidos/{pedidoId}/itens'),
        ('backend:GET:/itens-pedido/{id}'),
        ('backend:GET:/reservas'),
        ('backend:POST:/reservas'),
        ('backend:GET:/reservas/{id}'),
        ('backend:PUT:/reservas/{id}'),
        ('backend:DELETE:/reservas/{id}'),
        ('backend:PATCH:/reservas/{id}/status'),
        ('backend:GET:/trocas'),
        ('backend:POST:/trocas'),
        ('backend:GET:/trocas/{id}'),
        ('backend:PUT:/trocas/{id}'),
        ('backend:DELETE:/trocas/{id}'),
        ('backend:GET:/alertas'),
        ('backend:POST:/alertas'),
        ('backend:GET:/alertas/disparaveis'),
        ('backend:GET:/alertas/{id}'),
        ('backend:PUT:/alertas/{id}'),
        ('backend:DELETE:/alertas/{id}'),
        ('frontend:customer.profile'),
        ('frontend:customer.save-product'),
        ('frontend:customer.reserve-drop')
)
INSERT INTO programa_perfil (id_perfil, id_programa)
SELECT perfil.id_perfil, programa.id_programa
  FROM perfis perfil
  JOIN permissoes_cliente permissao ON TRUE
  JOIN programas programa ON programa.codigo = permissao.codigo
 WHERE perfil.codigo = 'customer'
ON CONFLICT DO NOTHING;
