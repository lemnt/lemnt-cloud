#!/usr/bin/env bash
# Run after building lemnt-member-start and lemnt-promotion-start with Java 17.
# Docker local mysql:8.0 image only. No external or existing DB accepted.
set -euo pipefail
cd "$(dirname "$0")/../../.."
qa="lemnt-server/ops/kefu-inbox-test"; tmp=$(mktemp -d); name="lemnt-kefu-fixture-$$"
export MYSQL_PWD="$(openssl rand -hex 20)"; rootpw="$(openssl rand -hex 24)"
trap 'docker rm -fv "$name" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
docker run --pull=never -d --name "$name" --publish 127.0.0.1::3306 -e MYSQL_DATABASE=fixture -e MYSQL_USER=fixture -e MYSQL_PASSWORD="$MYSQL_PWD" -e MYSQL_ROOT_PASSWORD="$rootpw" mysql:8.0 --innodb-buffer-pool-size=48M --performance-schema=OFF >/dev/null
db() { docker exec -i -e MYSQL_PWD="$MYSQL_PWD" "$name" mysql --protocol=TCP -h127.0.0.1 -ufixture --default-character-set=utf8mb4 "$@"; }
for i in $(seq 1 120); do if db fixture -e 'select 1' >/dev/null 2>&1; then break; fi; sleep 1; done
docker exec -e MYSQL_PWD="$rootpw" "$name" mysql -uroot -e "CREATE DATABASE member_fixture; GRANT ALL ON member_fixture.* TO 'fixture'@'%';CREATE DATABASE legacy_fixture;GRANT ALL ON legacy_fixture.* TO 'fixture'@'%';"
db fixture < lemnt-server/lemnt-promotion/sql/lemnt_promotion.sql
db member_fixture < lemnt-server/lemnt-member/sql/lemnt_member.sql
sed -n '/CREATE TABLE IF NOT EXISTS promotion_kefu_message (/,/ENGINE=InnoDB/p' lemnt-server/lemnt-promotion/sql/lemnt_promotion.sql | sed '/request_id VARCHAR/d;/UNIQUE KEY uk_kefu_message_receipt/d' | db legacy_fixture
db legacy_fixture -e "INSERT INTO promotion_kefu_message(id,conversation_id,sender_id,sender_type,receiver_id,receiver_type,content_type,content,read_status) VALUES(1,1,1,1,0,2,1,'synthetic',0)"
db legacy_fixture < lemnt-server/sql/upgrade/migrate_kefu_message_request_id.sql
test "$(db -N legacy_fixture -e 'SELECT COUNT(*) FROM promotion_kefu_message WHERE id=1 AND request_id IS NULL')" = 1
for d in fixture legacy_fixture; do db -N "$d" -e "SELECT COLUMN_TYPE,IS_NULLABLE,COLLATION_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='promotion_kefu_message' AND COLUMN_NAME='request_id';SELECT NON_UNIQUE,SEQ_IN_INDEX,COLUMN_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='promotion_kefu_message' AND INDEX_NAME='uk_kefu_message_receipt' ORDER BY SEQ_IN_INDEX;" >"$tmp/$d.columns"; done
diff -u "$tmp/fixture.columns" "$tmp/legacy_fixture.columns"; echo "PASS legacy message retained and nullable action column + composite unique key match fresh DB"
db fixture -e 'SELECT VERSION()'
for module in promotion member;do unzip -oq lemnt-server/lemnt-"$module"/lemnt-"$module"-start/target/*.jar 'BOOT-INF/lib/*.jar' -d "$tmp";done
port=$(docker port "$name" 3306/tcp | head -1 | cut -d: -f2)
base="jdbc:mysql://127.0.0.1:$port"; flags='useSSL=false&allowPublicKeyRetrieval=true'
"${JAVA_HOME:?JAVA_HOME must select Java 17}/bin/java" -cp "$tmp/BOOT-INF/lib/*" "$qa/InboxMysqlSmoke.java" "$base/fixture?$flags" "$(find lemnt-server -path '*/src/main/resources/mapper/KefuConversationMapper.xml')" "$base/member_fixture?$flags" "$(find lemnt-server -path '*/src/main/resources/mapper/MemberUserMapper.xml')"
