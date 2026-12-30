#!/usr/bin/env bash
# Run from repository root after building lemnt-system-start with Java 17.
set -euo pipefail
d=$(mktemp -d); mysqlc=lemnt-asset-qa-db-$$; obj=lemnt-asset-qa-obj-$$
pw=$(openssl rand -hex 24); export ASSET_QA_PASS="$pw"
trap 'docker rm -fv "$mysqlc" "$obj" >/dev/null 2>&1 || true; rm -rf "$d"' EXIT
docker run --pull=never -d --name "$mysqlc" -p 127.0.0.1::3306 -e MYSQL_ROOT_PASSWORD="$pw" -e MYSQL_DATABASE=fixture -e MYSQL_USER=fixture -e MYSQL_PASSWORD="$pw" mysql:8.0 --innodb-buffer-pool-size=48M --performance-schema=OFF >/dev/null
docker run --pull=never -d --name "$obj" -p 127.0.0.1::9000 -e MINIO_ROOT_USER=fixtureuser -e MINIO_ROOT_PASSWORD="$pw" cgr.dev/chainguard/minio:latest server /data >/dev/null
sql(){ docker exec -i -e MYSQL_PWD="$pw" "$mysqlc" mysql --protocol=TCP -h127.0.0.1 -ufixture --default-character-set=utf8mb4 fixture "$@"; }
for i in $(seq 1 120); do if sql -e 'SELECT 1' >/dev/null 2>&1; then break; fi; sleep 1; done
sql < lemnt-server/sql/upgrade/migrate_shared_commerce_images.sql
sql -e 'SELECT VERSION(); ALTER TABLE sys_commerce_image AUTO_INCREMENT=9007199254740993'
dbp=$(docker port "$mysqlc" 3306/tcp | head -1 | cut -d: -f2)
op=$(docker port "$obj" 9000/tcp | head -1 | cut -d: -f2)
for i in $(seq 1 30); do if curl -sf "http://127.0.0.1:$op/minio/health/ready" >/dev/null; then break; fi; sleep 1; done
unzip -oq lemnt-server/lemnt-system/lemnt-system-start/target/lemnt-system-start.jar 'BOOT-INF/lib/*.jar' -d "$d"
"${JAVA_HOME:+$JAVA_HOME/bin/}java" -Djava.awt.headless=true -cp "$d/BOOT-INF/lib/*" lemnt-server/ops/qa/shared-images/SharedImagesQa.java "jdbc:mysql://127.0.0.1:$dbp/fixture?useSSL=false&allowPublicKeyRetrieval=true" "http://127.0.0.1:$op" "$(find lemnt-server/lemnt-system -path '*/src/main/resources/mapper/SharedImageMapper.xml')"
# The two services never share credentials at runtime. Only this throwaway fixture shares a schema.
sql < lemnt-server/lemnt-product/sql/lemnt_product.sql
sql < lemnt-server/lemnt-promotion/sql/lemnt_promotion.sql
sql <<'SQL'
SET @u='https://cdn.example.invalid/scope_1%/test.png';
INSERT INTO product_category(id,name) VALUES (1,'fixture');
INSERT INTO product_brand(name,pic_url) VALUES ('asset fixture',@u);
INSERT INTO product_spu(code,name,category_id,brand_id,slider_pic_urls) VALUES ('fixture','fixture',1,1,JSON_ARRAY(@u));
INSERT INTO promotion_banner(id,title,url,pic_url) VALUES (1,'fixture','/test',@u);
INSERT INTO promotion_diy_template(id,name,preview_pic_urls,property) VALUES
(1,'match','[]',JSON_OBJECT('img',@u)),(2,'near URL','[]',JSON_OBJECT('img',REPLACE(@u,'_','x'))),(3,'bad historical JSON','[]','bad');
INSERT INTO promotion_diy_release(id,template_id,version_no,published_time,name,preview_pic_urls,property)
VALUES(1,1,1,NOW(),'old',JSON_ARRAY(@u),'{}'),(2,1,2,NOW(),'current',JSON_ARRAY(@u),'{}');
UPDATE promotion_diy_state SET release_id=2 WHERE id=1;
SQL
for domain in product promotion; do
 { printf "%s\n" "SET @asset_url='https://cdn.example.invalid/scope_1%/test.png';"; cat "lemnt-server/ops/commerce-image-${domain}-usage.sql"; } | sql -NB > "$d/$domain.txt"
done
test "$(wc -l < "$d/product.txt" | tr -d ' ')" = 2
test "$(wc -l < "$d/promotion.txt" | tr -d ' ')" = 4
grep -q "$(printf 'DIY_RELEASE\t1\tNULL\t0')" "$d/promotion.txt"
grep -q "$(printf 'DIY_RELEASE\t2\tNULL\t1')" "$d/promotion.txt"
echo 'PASS usage queries: product cover/slider and actual promotion draft, current/history release; wildcard-near URL and malformed JSON excluded.'
