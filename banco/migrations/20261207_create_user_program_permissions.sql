ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS permissoes_personalizadas BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS usuario_programa (
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    id_programa INTEGER NOT NULL REFERENCES programas(id_programa) ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, id_programa)
);

INSERT INTO usuario_programa (usuario_id, id_programa)
SELECT usuario.id, permissao.id_programa
  FROM usuarios usuario
  JOIN programa_perfil permissao ON permissao.id_perfil = usuario.perfil_id
ON CONFLICT DO NOTHING;

UPDATE usuarios
   SET permissoes_personalizadas = TRUE
 WHERE permissoes_personalizadas = FALSE;

ALTER TABLE usuarios
    ALTER COLUMN permissoes_personalizadas SET DEFAULT FALSE;

INSERT INTO programas (codigo, nome_programa, url_programa, metodo, tipo, modulo, descricao) VALUES
    ('backend:GET:/admin/users', 'Listar usuários e permissões', '/admin/users', 'GET', 'backend', 'Administração', 'Consultar usuários comuns e suas permissões'),
    ('backend:PUT:/admin/users/{id}/permissions', 'Atualizar permissões do usuário', '/admin/users/{id}/permissions', 'PUT', 'backend', 'Administração', 'Definir permissões individuais de um usuário'),
    ('frontend:admin.users', 'Gerenciar usuários', '/admin-profile.html', 'VIEW', 'frontend', 'Administração', 'Consultar usuários e gerenciar permissões individuais')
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
   AND programa.codigo IN (
       'backend:GET:/admin/users',
       'backend:PUT:/admin/users/{id}/permissions',
       'frontend:admin.users'
   )
ON CONFLICT DO NOTHING;
