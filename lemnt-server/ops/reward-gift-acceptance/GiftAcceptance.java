import com.baomidou.mybatisplus.core.*;
import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.common.security.context.SecurityContextHolder;
import com.lemnt.promotion.adapter.admin.coupon.GiftReceiptController;
import com.lemnt.promotion.application.coupon.executor.GiftReceiptPageQueryExe;
import com.lemnt.promotion.application.coupon.service.*;
import com.lemnt.promotion.application.dubbo.PromotionLockClientImpl;
import com.lemnt.promotion.application.promotion.service.*;
import com.lemnt.promotion.client.bo.*;
import com.lemnt.promotion.domain.member.gateway.MemberLockGateway;
import com.lemnt.promotion.domain.order.gateway.PromotionOrderGateway;
import com.lemnt.promotion.domain.order.model.PromotionOrderResources;
import com.lemnt.promotion.infrastructure.coupon.gateway.*;
import com.lemnt.promotion.infrastructure.coupon.mapper.*;
import com.lemnt.promotion.infrastructure.promotion.gateway.PromotionResourceReceiptGatewayImpl;
import com.lemnt.promotion.infrastructure.promotion.mapper.ResourceActionMapper;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.Environment;
import org.mybatis.spring.*;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.transaction.support.*;

import java.sql.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;

/** Synthetic fixture only, launched against a new local container by run.sh. */
public class GiftAcceptance {
    static final long MEMBER = 9007199254740999L, TEMPLATE = 37;
    static JdbcTemplate db;
    static DataSourceTransactionManager tm;
    static GiftReceiptController admin;
    static PromotionLockClientImpl rpc;
    static GiftReceiptGatewayImpl tasks;
    static GiftReceiptProcessor worker;
    static GiftRetryService retry;
    static GiftObligationService obligations;
    static PromotionResourceReceiptGatewayImpl actions;
    static final Map<String, PromotionOrderResources> orders = new ConcurrentHashMap<>();
    static int asserts = 0;

    static void check(boolean b, String what) {
        if (!b) throw new AssertionError(what);
        System.out.println("PASS " + (++asserts) + " " + what);
    }

    static void expectReject(Runnable call, String why) {
        try {
            call.run();
        } catch (RuntimeException e) {
            check(true, why);
            return;
        }
        throw new AssertionError(why);
    }

    static long count(String sql, Object... args) {
        return db.queryForObject(sql, Long.class, args);
    }

    static String result(long id) {
        return tasks.get(id).state();
    }

    static long row(String no, int seq) {
        return count(
                "SELECT id FROM promotion_gift_receipt WHERE order_no=? AND gift_sequence=?",
                no,
                seq);
    }

    static long issued(String no) {
        return count("SELECT COUNT(*) FROM promotion_coupon WHERE source_order_no=?", no);
    }

    @SuppressWarnings("unchecked")
    static <T> T tx(T target) {
        var proxy = new ProxyFactory(target);
        proxy.setProxyTargetClass(true);
        proxy.addAdvice(new TransactionInterceptor(tm, new AnnotationTransactionAttributeSource()));
        return (T) proxy.getProxy();
    }

    static PromotionOrderResources incoming(String no, String status, int qty) {
        return new PromotionOrderResources(
                7L,
                no,
                MEMBER,
                null,
                null,
                null,
                null,
                null,
                List.of(new PromotionOrderResources.Line(9L, 10L, 4)),
                status,
                null,
                Map.of(TEMPLATE, qty));
    }

    static void prepare(String no, int qty) {
        orders.put(no, incoming(no, "PAID", qty));
        var key =
                new PromotionLockBo(
                        7L,
                        no,
                        MEMBER,
                        null,
                        null,
                        null,
                        null,
                        null,
                        List.of(new PromotionLockBo.Line(9L, 10L, 4)));
        for (var action : List.of("FENCE", "LOCK"))
            actions.record(no, no, action, JsonUtils.toJsonStr(key));
    }

    static void paid(String no, int qty) {
        prepare(no, qty);
        rpc.confirm(no);
    }

    static void full(String no, int qty) {
        orders.put(no, incoming(no, "REFUNDED", qty));
        rpc.refund(no, no + "-FULL", 10L, 4, true);
    }

    static void callback(String no, int qty) {
        rpc.issueGifts(new PromotionGiftBo(MEMBER, no, Map.of(TEMPLATE, qty)));
    }

    static void pair(Runnable one, Runnable two) throws Exception {
        var pool = Executors.newFixedThreadPool(2);
        var latch = new CountDownLatch(1);
        try {
            var fs = new ArrayList<Future<?>>();
            for (Runnable op : List.of(one, two))
                fs.add(
                        pool.submit(
                                () -> {
                                    latch.await();
                                    op.run();
                                    return null;
                                }));
            latch.countDown();
            for (var f : fs) f.get(15, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
    }

    static void setup(String url) throws Exception {
        var ds = new DriverManagerDataSource(url, "fixture", System.getenv("MYSQL_PWD"));
        db = new JdbcTemplate(ds);
        tm = new DataSourceTransactionManager(ds);
        var config =
                new MybatisConfiguration(
                        new Environment("test", new SpringManagedTransactionFactory(), ds));
        config.setMapUnderscoreToCamelCase(true);
        com.baomidou.mybatisplus.core.toolkit.GlobalConfigUtils.getGlobalConfig(config)
                .setMetaObjectHandler(new com.lemnt.common.mybatis.handler.MyMetaObjectHandler());
        for (var n :
                List.of(
                        "GiftReceiptMapper",
                        "CouponTemplateMapper",
                        "CouponMapper",
                        "ResourceActionMapper")) {
            var path = "mapper/" + n + ".xml";
            try (var in = GiftAcceptance.class.getClassLoader().getResourceAsStream(path)) {
                new XMLMapperBuilder(in, config, path, config.getSqlFragments()).parse();
            }
        }
        var ses = new SqlSessionTemplate(new MybatisSqlSessionFactoryBuilder().build(config));
        tasks = new GiftReceiptGatewayImpl(ses.getMapper(GiftReceiptMapper.class));
        var templates = new CouponTemplateGatewayImpl(ses.getMapper(CouponTemplateMapper.class));
        var coupons = new CouponGatewayImpl(ses.getMapper(CouponMapper.class));
        actions =
                new PromotionResourceReceiptGatewayImpl(
                        ses.getMapper(ResourceActionMapper.class), null);
        db.execute("create table synthetic_member_lock(id bigint primary key)");
        db.update("insert into synthetic_member_lock values(?)", MEMBER);
        MemberLockGateway member =
                id ->
                        db.queryForObject(
                                "select id from synthetic_member_lock where id=? for update",
                                Long.class,
                                id);
        var source =
                new PromotionOrderGateway() {
                    public PromotionOrderResources resources(String no) {
                        return orders.get(no);
                    }

                    public boolean matchesRefund(
                            String no, String refundNo, Long sku, int qty, boolean full) {
                        return orders.containsKey(no)
                                && sku == 10L
                                && refundNo.equals(no + (full ? "-FULL" : "-PART"));
                    }
                };
        obligations = tx(new GiftObligationService(tasks));
        worker = tx(new GiftReceiptProcessor(tasks, member, templates, coupons));
        retry = new GiftRetryService(tasks, worker);
        var res =
                tx(
                        new PromotionResourceService(
                                source,
                                obligations,
                                actions,
                                coupons,
                                templates,
                                new CouponLifecycleService(coupons, templates),
                                null,
                                null,
                                null,
                                null,
                                null,
                                null));
        rpc = new PromotionLockClientImpl(res, new RewardGiftService(res, retry));
        admin = new GiftReceiptController(tx(new GiftReceiptPageQueryExe(tasks)), worker, res);
        db.update(
                "insert into"
                    + " promotion_coupon_template(id,code,name,kind,threshold,fixed_amount,total_count,valid_from,valid_until,take_type)"
                    + " values(?,'GIFT','synthetic','FIXED',10,1,1,NOW()-interval 1"
                    + " day,NOW()+interval 10 day,'USER')",
                TEMPLATE);
        SecurityContextHolder.setUserId("99");
    }

    public static void main(String[] args) throws Exception {
        setup(args[0]);
        paid("G1", 3);
        check(
                count("select count(*) from promotion_gift_receipt") == 3 && issued("G1") == 0,
                "PAID commits three obligations before delivering coupons");
        expectReject(
                () -> rpc.issueGifts(new PromotionGiftBo(MEMBER + 1, "G1", Map.of(TEMPLATE, 3))),
                "reject wrong recipient");
        expectReject(() -> callback("G1", 4), "reject changed frozen count");
        prepare("G-unpaid", 1);
        expectReject(() -> callback("G-unpaid", 1), "reject missing PAID receipt");
        orders.put("G-unpaid", incoming("G-unpaid", "PENDING_PAYMENT", 1));
        expectReject(() -> rpc.confirm("G-unpaid"), "cannot seed entitlement on unpaid order");
        callback("G1", 3);
        callback("G1", 3);
        check(
                issued("G1") == 1
                        && result(row("G1", 1)).equals("ISSUED")
                        && result(row("G1", 2)).equals("REVIEW"),
                "partial issue is not silently marked complete");
        check(
                tasks.get(row("G1", 3)).reason().equals("QUOTA_UNAVAILABLE")
                        && count("select issued_count from promotion_coupon_template") == 1,
                "quota enforced and each missing ordinal visible");
        var pag = admin.page("G1", "REVIEW", 1, 1);
        check(
                pag.getTotal() == 2
                        && pag.getRows().size() == 1
                        && pag.getRows().get(0).memberId().equals(Long.toString(MEMBER)),
                "admin SQL pagination and exact member ID");
        db.update("update promotion_coupon_template set total_count=20");
        long id = row("G1", 2);
        pair(() -> worker.process(id, 99L), () -> worker.process(id, 101L));
        check(
                issued("G1") == 2 && tasks.get(id).couponId() != null,
                "racing retries consume one slot for the same ordinal");
        check(
                admin.retry(row("G1", 3)).getData().equals("ISSUED") && issued("G1") == 3,
                "authorized admin retry delivers remaining exact slot");
        db.update(
                "update promotion_coupon set status='USED',order_no='OTHER' where id=?",
                tasks.get(id).couponId());
        full("G1", 3);
        check(
                obligations.recalling(
                        new com.lemnt.promotion.domain.coupon.model.Coupon(
                                null, TEMPLATE, MEMBER, "AVAILABLE", null, null, null, "G1", 1)),
                "fully refunded gift cannot start a new lock while asynchronous reclamation is"
                        + " pending");
        callback("G1", 3);
        full("G1", 3);
        callback("G1", 3);
        expectReject(
                () -> admin.retry(id), "stale issue request cannot trigger a full-refund recall");
        check(
                admin.recall(id).getData().equals("REVIEW"),
                "used coupon remains for manual reconciliation even on authorized recall");
        check(
                result(id).equals("REVIEW") && tasks.get(id).reason().equals("USED_OR_LOCKED"),
                "full refund cannot revoke a consumed coupon or mask the review");
        check(
                count(
                                        "select count(*) from promotion_coupon where"
                                                + " source_order_no='G1' and deleted=true")
                                == 2
                        && issued("G1") == 3
                        && count("select issued_count from promotion_coupon_template") == 1,
                "restore two unused quotas exactly once, never reissue on replay");
        paid("G2", 2);
        full("G2", 2);
        callback("G2", 2);
        check(
                issued("G2") == 0 && result(row("G2", 1)).equals("CANCELLED"),
                "full refund before gift RPC cancels all unissued slots");
        paid("G3", 2);
        rpc.refund("G3", "G3-PART", 10L, 1, false);
        callback("G3", 2);
        check(
                issued("G3") == 0 && tasks.get(row("G3", 1)).reason().equals("PARTIAL_REFUND"),
                "partial refund never invents remaining entitlement");
        var accept = new GiftReceiptController.Decision("KEEP", "partial qualification checked");
        var waive = new GiftReceiptController.Decision("WAIVE", "partial eligibility ended");
        check(
                admin.decide(row("G3", 1), accept).getData().equals("ISSUED")
                        && admin.decide(row("G3", 1), accept).getData().equals("ISSUED"),
                "audited partial KEEP replay idempotent");
        expectReject(
                () -> admin.decide(row("G3", 1), waive), "conflicting manual decision refused");
        check(
                admin.decide(row("G3", 2), waive).getData().equals("CANCELLED")
                        && tasks.get(row("G3", 2)).decisionOperator() == 99L
                        && issued("G3") == 1,
                "partial WAIVE records operator/reason without fake coupon");
        full("G3", 2);
        callback("G3", 2);
        check(
                result(row("G3", 1)).equals("REVOKED"),
                "subsequent full refund overrides prior partial KEEP");
        paid("G4", 1);
        db.update("update promotion_coupon_template set enabled=false");
        callback("G4", 1);
        check(
                tasks.get(row("G4", 1)).reason().equals("TEMPLATE_UNAVAILABLE")
                        && issued("G4") == 0,
                "disabled template remains due for review");
        db.update(
                "update promotion_coupon_template set enabled=true,valid_from=now()-interval 10"
                        + " day,valid_until=now()-interval 1 day");
        admin.retry(row("G4", 1));
        check(
                tasks.get(row("G4", 1)).reason().equals("TEMPLATE_EXPIRED"),
                "expired template never issued");
        db.update("update promotion_coupon_template set valid_until=now()+interval 1 day");
        admin.retry(row("G4", 1));
        db.update("update promotion_coupon set deleted=1 where source_order_no='G4'");
        callback("G4", 1);
        check(
                admin.page("G4", "REVOKED", 1, 20).getTotal() == 1 && issued("G4") == 1,
                "logical revocation remains visible and does not trigger replacement");
        paid("G5", 1);
        db.execute(
                "alter table promotion_coupon add constraint synthetic_fail check(source_order_no"
                        + " <> 'G5')");
        var prior = count("select issued_count from promotion_coupon_template");
        callback("G5", 1);
        check(
                result(row("G5", 1)).equals("PENDING")
                        && tasks.get(row("G5", 1)).attempts() == 1
                        && prior == count("select issued_count from promotion_coupon_template")
                        && issued("G5") == 0,
                "fault rolls back quota and coupon, durably backs off only that slot");
        db.execute("alter table promotion_coupon drop check synthetic_fail");
        db.update("update promotion_gift_receipt set next_attempt_at=NOW() where order_no='G5'");
        retry.drain(null, 100);
        check(
                result(row("G5", 1)).equals("ISSUED") && issued("G5") == 1,
                "scheduled retry recovers actual persisted obligation");
        paid("G6", 1);
        pair(() -> callback("G6", 1), () -> full("G6", 1));
        callback("G6", 1);
        check(
                Set.of("REVOKED", "CANCELLED").contains(result(row("G6", 1)))
                        && count(
                                        "select count(*) from promotion_coupon where"
                                                + " source_order_no='G6' and deleted=false")
                                == 0,
                "overlapping paid replay and full refund leave no available gift");
        paid("G7", 1);
        db.execute(
                "alter table promotion_coupon add constraint synthetic_again check(source_order_no"
                        + " <> 'G7')");
        for (int i = 0; i < 8; i++) {
            db.update(
                    "update promotion_gift_receipt set next_attempt_at=now() where order_no='G7'");
            retry.drain("G7", 1);
        }
        check(
                result(row("G7", 1)).equals("REVIEW")
                        && tasks.get(row("G7", 1)).attempts() == 8
                        && issued("G7") == 0,
                "bounded transient retries surface permanent technical review, no hot loop");
        db.execute("alter table promotion_coupon drop check synthetic_again");
        check(
                admin.retry(row("G7", 1)).getData().equals("ISSUED"),
                "operator can recover a repaired technical failure");
        // Simulated historical issuance before the new obligation ledger was installed.
        paid("G8", 1);
        db.update(
                "insert into"
                    + " promotion_coupon(template_id,member_id,source_order_no,gift_sequence,status,deleted)"
                    + " values(?,?,'G8',1,'AVAILABLE',1)",
                TEMPLATE,
                MEMBER);
        var baseline = count("select issued_count from promotion_coupon_template");
        callback("G8", 1);
        check(
                result(row("G8", 1)).equals("REVOKED")
                        && issued("G8") == 1
                        && baseline == count("select issued_count from promotion_coupon_template"),
                "legacy logically revoked exact gift is recognized, not replaced");
        paid("G9", 1);
        callback("G9", 1);
        db.update(
                "update promotion_gift_receipt set coupon_id=9223372036854770000,state='REVIEW'"
                        + " where order_no='G9'");
        admin.retry(row("G9", 1));
        admin.retry(row("G9", 1));
        check(
                tasks.get(row("G9", 1)).couponId() == 9223372036854770000L
                        && tasks.get(row("G9", 1)).reason().equals("FACT_MISMATCH")
                        && issued("G9") == 1,
                "conflicting historical coupon identity is never rewritten or auto-resolved");
        prepare("GH", 2);
        expectReject(
                () -> admin.reconcile(new GiftReceiptController.Historical("GH")),
                "historic audit rejects order with no local paid proof");
        // A historical payment receipt (but no new obligation rows) is seeded directly, as on
        // upgrade.
        db.update(
                "insert into promotion_resource_action(order_no,biz_key,action,snapshot_hash)"
                    + " select order_no,biz_key,'PAID',snapshot_hash from promotion_resource_action"
                    + " where order_no='GH' and action='LOCK'");
        check(
                admin.reconcile(new GiftReceiptController.Historical("GH")).getData() == 2,
                "historic audit reads exact frozen counts, no client member or template");
        callback("GH", 2);
        retry.drain("GH", 100);
        var old = tasks.get(row("GH", 1));
        check(
                "HISTORICAL_VERIFY".equals(old.reason())
                        && old.historicalOperator() > 0
                        && issued("GH") == 0,
                "historical replays and scheduled jobs cannot issue an uncertain entitlement");
        check(
                "ISSUED"
                                .equals(
                                        admin.decide(
                                                        old.id(),
                                                        new GiftReceiptController.Decision(
                                                                "KEEP", "已核查原支付及套券记录"))
                                                .getData())
                        && issued("GH") == 1,
                "historical paid missing coupon requires explicit operator action");
        check(
                admin.reconcile(new GiftReceiptController.Historical("GH")).getData() == 2
                        && issued("GH") == 1,
                "repeating history audit preserves partial progress");
        full("GH", 2);
        retry.drain("GH", 100);
        check(
                "HISTORICAL_RECALL".equals(tasks.get(old.id()).reason())
                        && result(row("GH", 2)).equals("CANCELLED"),
                "historic full refund defers actual recall for review; never grants unissued gift");
        check(
                "REVOKED".equals(admin.recall(old.id()).getData()) && issued("GH") == 1,
                "authorized historic recall revokes the original coupon only");
        var unknown = incoming("GU", "PAID", 1);
        prepare("GU", 1);
        db.update(
                "insert into promotion_resource_action(order_no,biz_key,action,snapshot_hash)"
                    + " select order_no,biz_key,'PAID',snapshot_hash from promotion_resource_action"
                    + " where order_no='GU' and action='LOCK'");
        orders.put(
                "GU",
                new PromotionOrderResources(
                        unknown.orderId(),
                        unknown.orderNo(),
                        unknown.memberId(),
                        null,
                        null,
                        null,
                        null,
                        null,
                        unknown.lines(),
                        "REFUNDED",
                        null,
                        null));
        expectReject(
                () -> admin.reconcile(new GiftReceiptController.Historical("GU")),
                "absent original historical snapshot not misreported as zero or fabricated");
        rpc.refund("GU", "GU-FULL", 10L, 4, true);
        check(
                actions.exists("GU", "GU-FULL", "AFTER_SALE") && issued("GU") == 0,
                "unknown historical gift does not obstruct a proven actual refund or create"
                    + " coupons");
        long unchanged = issued("G6");
        expectReject(
                () -> rpc.refund("G6", "invalid", 10L, 1, false),
                "untrusted refund cannot alter original gift");
        check(issued("G6") == unchanged, "no additional delivery on rejected event");
        var q =
                GiftReceiptController.class
                        .getMethod("page", String.class, String.class, int.class, int.class)
                        .getAnnotation(RequiresPermissions.class);
        var w =
                GiftReceiptController.class
                        .getMethod("retry", long.class)
                        .getAnnotation(RequiresPermissions.class);
        check(
                Arrays.equals(q.value(), new String[] {"mall:coupon:list"})
                        && Arrays.asList(w.value())
                                .containsAll(List.of("mall:coupon:list", "mall:coupon:issue")),
                "read/write permissions are distinct");
        var recall =
                GiftReceiptController.class
                        .getMethod("recall", long.class)
                        .getAnnotation(RequiresPermissions.class);
        check(
                Arrays.asList(recall.value())
                        .containsAll(List.of("mall:coupon:list", "mall:coupon:remove")),
                "actual manual recall needs existing revoke permission");
        expectReject(
                () -> admin.page(null, "INVALID", 1, 20),
                "invalid state not silently treated as all");
        SecurityContextHolder.remove();
        System.out.println("PASS: " + asserts + " groups, Spring TX + MyBatis + MySQL");
    }
}
