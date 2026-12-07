FROM postgres:16-alpine

# Os scripts de init/ (urbanstep.sql) rodam em ordem alfabética, e SÓ na primeira subida
# (volume vazio). Para reaplicar: docker compose down -v
COPY init/ /docker-entrypoint-initdb.d/
COPY migrations/20261207_create_program_permissions.sql /docker-entrypoint-initdb.d/zz_program_permissions.sql
COPY migrations/20261207_create_user_program_permissions.sql /docker-entrypoint-initdb.d/zzz_user_program_permissions.sql
