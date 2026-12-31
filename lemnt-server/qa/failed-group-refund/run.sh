#!/usr/bin/env bash
# Build order-start + promotion-start first. Only a new, disposable loopback MySQL fixture is touched.
set -euo pipefail
cd "$(dirname "$0")/../../.."
qa="$PWD/lemnt-server/qa/failed-group-refund"
tmp=$(mktemp -d); name="lemnt-failed-group-$$"; export MYSQL_PWD="$(openssl rand -hex 24)"; rootpw="$(openssl rand -hex 24)"
trap 'docker rm -fv "$name" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
docker run --pull=never -d --name "$name" --publish 127.0.0.1::3306 -e MYSQL_DATABASE=ord -e MYSQL_USER=fixture -e MYSQL_PASSWORD="$MYSQL_PWD" -e MYSQL_ROOT_PASSWORD="$rootpw" mysql:8.0 >/dev/null
for i in $(seq 1 75);do if docker exec -e MYSQL_PWD="$rootpw" "$name" mysql --protocol=TCP -h127.0.0.1 -uroot -e 'SELECT 1' >/dev/null 2>&1;then break;fi;sleep 1;done
docker exec -e MYSQL_PWD="$rootpw" "$name" mysql -uroot -e "SELECT VERSION(); CREATE DATABASE mkt; GRANT ALL ON mkt.* TO 'fixture'@'%'; CREATE DATABASE upgrade_mkt; CREATE DATABASE upgrade_ord; GRANT ALL ON upgrade_mkt.* TO 'fixture'@'%'; GRANT ALL ON upgrade_ord.* TO 'fixture'@'%';"
q(){ docker exec -i -e MYSQL_PWD="$MYSQL_PWD" "$name" mysql -N -B --default-character-set=utf8mb4 -ufixture "$1"; }
q ord < lemnt-server/lemnt-order/sql/lemnt_order.sql
q mkt < lemnt-server/lemnt-promotion/sql/lemnt_promotion.sql
q upgrade_ord < lemnt-server/sql/upgrade/migrate_order_failed_group_refund.sql
q upgrade_mkt < lemnt-server/sql/upgrade/migrate_promotion_failed_group_refund.sql
for pair in 'mkt promotion_failed_group_refund_task' 'ord order_failed_group_refund_line'; do
  read -r db tbl <<< "$pair"
  echo "SHOW CREATE TABLE $tbl" | q "$db" > "$tmp/fresh"
  echo "SHOW CREATE TABLE $tbl" | q "upgrade_$db" > "$tmp/upgrade"
  diff -u "$tmp/fresh" "$tmp/upgrade"; echo "PASS fresh/upgrade match: $tbl"
done
for jar in lemnt-server/lemnt-{order,promotion}/lemnt-*-start/target/*-start.jar; do unzip -oq "$jar" 'BOOT-INF/lib/*.jar' -d "$tmp"; done
port=$(docker port "$name" 3306/tcp | head -1 | cut -d: -f2)
cp=$(find lemnt-server/lemnt-{order,promotion} -name classes -path '*/target/classes' | paste -sd: -)
java -cp "$cp:$tmp/BOOT-INF/lib/*" "$qa/FailedGroupFixture.java" "jdbc:mysql://127.0.0.1:$port/"
