#!/usr/bin/env bash
# From any cwd. Requires freshly packaged promotion-start and order-start jars, JDK 17, and a cached mysql:8.0 image.
set -euo pipefail
base="$(cd "$(dirname "$0")/../../.." && pwd)"
qa="$(mktemp -d)" ; name="lemnt-gift-fixture-$$"
trap 'docker rm -fv "$name" >/dev/null 2>&1 || true; rm -rf "$qa"' EXIT
export MYSQL_PWD="$(openssl rand -hex 20)"
docker run --pull=never -d --name "$name" -p 127.0.0.1::3306 -e MYSQL_DATABASE=fixture -e MYSQL_USER=fixture -e MYSQL_PASSWORD="$MYSQL_PWD" -e MYSQL_RANDOM_ROOT_PASSWORD=yes mysql:8.0 --innodb-buffer-pool-size=64M --performance-schema=OFF >/dev/null
sql() { docker exec -i -e MYSQL_PWD "$name" mysql --protocol=TCP -h127.0.0.1 -ufixture --default-character-set=utf8mb4 fixture "$@"; }
for _ in $(seq 1 120); do if sql -e 'SELECT 1' >/dev/null 2>&1; then break; fi; sleep 1; done
sql < "$base/lemnt-server/lemnt-promotion/sql/lemnt_promotion.sql"
sql < "$base/lemnt-server/lemnt-order/sql/lemnt_order.sql"
sql -N -e 'SHOW CREATE TABLE promotion_gift_receipt' > "$qa/fresh"
sql -e 'DROP TABLE promotion_gift_receipt'
sql < "$base/lemnt-server/sql/upgrade/migrate_reward_gift_receipt.sql"
sql -N -e 'SHOW CREATE TABLE promotion_gift_receipt' > "$qa/upgrade"
diff -u "$qa/fresh" "$qa/upgrade" && sql -e 'SELECT VERSION()'
unzip -oq "$base/lemnt-server/lemnt-promotion/lemnt-promotion-start/target/lemnt-promotion-start.jar" 'BOOT-INF/lib/*.jar' -d "$qa"
port="$(docker port "$name" 3306/tcp | head -1 | cut -d: -f2)"
"${JAVA_HOME:+$JAVA_HOME/bin/}java" -cp "$qa/BOOT-INF/lib/*" "$base/lemnt-server/ops/reward-gift-acceptance/GiftAcceptance.java" "jdbc:mysql://127.0.0.1:$port/fixture?useSSL=false&allowPublicKeyRetrieval=true"

unzip -oq "$base/lemnt-server/lemnt-order/lemnt-order-start/target/lemnt-order-start.jar" 'BOOT-INF/lib/*.jar' -d "$qa/order"
"${JAVA_HOME:+$JAVA_HOME/bin/}java" -cp "$qa/order/BOOT-INF/lib/*" "$base/lemnt-server/ops/reward-gift-acceptance/GiftOrderSnapshotAcceptance.java" "jdbc:mysql://127.0.0.1:$port/fixture?useSSL=false&allowPublicKeyRetrieval=true"
