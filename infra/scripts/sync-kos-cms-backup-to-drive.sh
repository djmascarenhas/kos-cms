#!/bin/sh
set -eu

umask 077

BACKUP_DIRECTORY="${1:?Informe o diretorio do backup validado}"
REMOTE_NAME="gdrive-backups"

case "$BACKUP_DIRECTORY" in
  /opt/kos-cms/backups/20??????T??????Z) ;;
  *) echo "Diretorio de backup nao autorizado: $BACKUP_DIRECTORY" >&2; exit 1 ;;
esac

test -d "$BACKUP_DIRECTORY"
test -s "$BACKUP_DIRECTORY/database.dump"
test -s "$BACKUP_DIRECTORY/documents.tar.gz"
test -s "$BACKUP_DIRECTORY/checksums.sha256"

/usr/bin/rclone copy \
  --checkers 4 \
  --transfers 2 \
  --retries 3 \
  --low-level-retries 5 \
  "$BACKUP_DIRECTORY" \
  "$REMOTE_NAME:$(basename "$BACKUP_DIRECTORY")"

/usr/bin/rclone check \
  --one-way \
  "$BACKUP_DIRECTORY" \
  "$REMOTE_NAME:$(basename "$BACKUP_DIRECTORY")"

echo "Copia externa concluida e validada: $REMOTE_NAME:$(basename "$BACKUP_DIRECTORY")"
