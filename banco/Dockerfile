FROM postgres:16-alpine

# Os scripts de init/ (urbanstep.sql) rodam em ordem alfabética, e SÓ na primeira subida
# (volume vazio). Para reaplicar: docker compose down -v
COPY init/ /docker-entrypoint-initdb.d/
COPY migrations/20261207_create_program_permissions.sql /docker-entrypoint-initdb.d/zz_program_permissions.sql
COPY migrations/20261207_create_user_program_permissions.sql /docker-entrypoint-initdb.d/zzz_user_program_permissions.sql
COPY migrations/20261207_add_profile_permission_management.sql /docker-entrypoint-initdb.d/zzzz_profile_permission_management.sql
COPY migrations/20261208_unify_admin_pages.sql /docker-entrypoint-initdb.d/zzzzz_unify_admin_pages.sql
COPY migrations/20261208_restrict_customer_permissions.sql /docker-entrypoint-initdb.d/zzzzzz_restrict_customer_permissions.sql
