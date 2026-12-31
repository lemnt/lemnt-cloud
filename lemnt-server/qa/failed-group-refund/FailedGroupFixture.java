import com.baomidou.mybatisplus.core.*;
import com.lemnt.order.application.aftersale.service.*;
import com.lemnt.order.application.brokerage.service.BrokerageService;
import com.lemnt.order.application.dubbo.FailedGroupOrderClientImpl;
import com.lemnt.order.application.order.service.OrderLogService;
import com.lemnt.order.application.paymentrefund.executor.PaymentRefundCreateCmdExe;
import com.lemnt.order.application.promotion.service.ActivityOrderLifecycleService;
import com.lemnt.order.domain.aftersale.gateway.*;
import com.lemnt.order.domain.aftersale.model.FailedGroupOrderProof;
import com.lemnt.order.domain.order.gateway.*;
import com.lemnt.order.domain.order.model.TradeOperator;
import com.lemnt.order.domain.payment.gateway.TradePaymentGateway;
import com.lemnt.order.domain.payment.model.PaymentRecord;
import com.lemnt.order.domain.paymentrefund.gateway.PaymentRefundGateway;
import com.lemnt.order.domain.paymentrefund.model.PaymentRefund;
import com.lemnt.order.domain.promotion.gateway.OrderPromotionGateway;
import com.lemnt.order.infrastructure.aftersale.gateway.*;
import com.lemnt.order.infrastructure.aftersale.mapper.*;
import com.lemnt.order.infrastructure.order.gateway.*;
import com.lemnt.order.infrastructure.order.mapper.*;
import com.lemnt.order.infrastructure.promotion.gateway.*;
import com.lemnt.order.infrastructure.promotion.mapper.*;
import com.lemnt.promotion.application.dubbo.FailedGroupProofClientImpl;
import com.lemnt.promotion.application.promotion.service.*;
import com.lemnt.promotion.domain.promotion.gateway.*;
import com.lemnt.promotion.domain.promotion.model.CombinationActivity;
import com.lemnt.promotion.infrastructure.promotion.gateway.CombinationRecordGatewayImpl;
import com.lemnt.promotion.infrastructure.promotion.mapper.*;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.datasource.unpooled.UnpooledDataSource;
import org.apache.ibatis.mapping.Environment;
import org.mybatis.spring.SqlSessionTemplate;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.lang.reflect.*;
import java.math.BigDecimal;
import java.nio.file.*;
import java.sql.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.function.*;

import javax.sql.DataSource;

/**
 * Executable synthetic fixture. No real member, provider credentials or network payment adapter.
 */
class FailedGroupFixture {
    static int n;

    static void ck(boolean v, String s) {
        if (!v) throw new AssertionError(s);
        System.out.println("PASS " + (++n) + " " + s);
    }

    static <T> T stub(Class<T> c, BiFunction<String, Object[], Object> f) {
        return c.cast(
                Proxy.newProxyInstance(
                        c.getClassLoader(), new Class[] {c}, (o, m, a) -> f.apply(m.getName(), a)));
    }

    static void inject(Class<?> type, Object o, String name, Object v) throws Exception {
        var f = type.getDeclaredField(name);
        f.setAccessible(true);
        f.set(o, v);
    }

    static class Db {
        DataSource ds;
        TransactionTemplate tx;
        SqlSessionTemplate ses;

        Db(String url, String svc, String[] files, Class<?>... extra) throws Exception {
            ds =
                    new UnpooledDataSource(
                            "com.mysql.cj.jdbc.Driver", url, "fixture", System.getenv("MYSQL_PWD"));
            var c = new MybatisConfiguration();
            c.setMapUnderscoreToCamelCase(true);
            c.setEnvironment(new Environment("fixture", new SpringManagedTransactionFactory(), ds));
            com.baomidou.mybatisplus.core.toolkit.GlobalConfigUtils.getGlobalConfig(c)
                    .setMetaObjectHandler(
                            new com.lemnt.common.mybatis.handler.MyMetaObjectHandler());
            for (String f : files) {
                String path =
                        "lemnt-server/lemnt-"
                                + svc
                                + "/lemnt-"
                                + svc
                                + "-infrastructure/src/main/resources/mapper/"
                                + f
                                + "Mapper.xml";
                try (var in = Files.newInputStream(Path.of(path))) {
                    new XMLMapperBuilder(in, c, path, c.getSqlFragments()).parse();
                }
            }
            for (var t : extra) if (!c.hasMapper(t)) c.addMapper(t);
            ses = new SqlSessionTemplate(new MybatisSqlSessionFactoryBuilder().build(c));
            tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
            tx.setIsolationLevel(Connection.TRANSACTION_READ_COMMITTED);
        }

        <T> T m(Class<T> c) {
            return ses.getMapper(c);
        }

        void sql(String s, Object... args) {
            try (var c = ds.getConnection();
                    var p = c.prepareStatement(s)) {
                for (int i = 0; i < args.length; i++) p.setObject(i + 1, args[i]);
                p.executeUpdate();
            } catch (SQLException e) {
                throw new IllegalStateException(e);
            }
        }

        long count(String s) throws Exception {
            try (var c = ds.getConnection();
                    var p = c.createStatement();
                    var r = p.executeQuery(s)) {
                r.next();
                return r.getLong(1);
            }
        }
    }

    static void member(
            Db db,
            long id,
            long user,
            long order,
            long activity,
            long head,
            int state,
            int quantity) {
        db.sql(
                "INSERT INTO"
                    + " promotion_combination_record(id,activity_id,combination_price,spu_id,spu_name,sku_id,count,user_id,head_id,status,order_id,user_size,user_count,expire_time,start_time)"
                    + " VALUES(?,?,10,41,'fixture',51,?,?,?,?,?,3,?,NOW()-INTERVAL 1"
                    + " MINUTE,NOW()-INTERVAL 2 HOUR)",
                id,
                activity,
                quantity,
                user,
                head,
                state,
                order,
                state == 3 ? 0 : 2);
    }

    static void order(Db d, long id, long user, long record, int price, int lines) {
        String no = "G" + id;
        d.sql(
                "INSERT INTO"
                    + " order_info(id,order_no,member_id,total_amount,status,pricing_snapshot_status,pricing_snapshot_version,confirmed_payment_no,confirmed_payment_channel,payment_booked_at,paid_effects_applied_at)"
                    + " VALUES(?,?,?,?,'PAID','COMPLETE',1,?,?,?,NOW())",
                id,
                no,
                user,
                price,
                price == 0 ? null : "P" + id,
                price == 0 ? null : "TEST",
                price == 0 ? null : Timestamp.valueOf("2026-01-01 00:00:00"));
        d.sql(
                "INSERT INTO"
                    + " order_activity(id,order_no,request_no,member_id,activity_type,activity_id,activity_record_id,sku_id,quantity,activity_price,status)"
                    + " VALUES(?,?,?,?,'COMBINATION',7,?,51,?,10,'PAID')",
                id,
                no,
                "req" + id,
                user,
                record,
                lines);
        for (int i = 1; i <= lines; i++)
            d.sql(
                    "INSERT INTO"
                        + " order_item(id,order_id,sku_id,product_code,product_name,unit_price,quantity,pay_amount,use_point,give_point,refunded_quantity)"
                        + " VALUES(?,?,51,'sku','fixture',10,1,?,0,0,0)",
                    id * 10 + i,
                    id,
                    new BigDecimal(price).divide(BigDecimal.valueOf(lines)));
    }

    public static void main(String[] args) throws Exception {
        String opts = "?useSSL=false&allowPublicKeyRetrieval=true";
        var m =
                new Db(
                        args[0] + "mkt" + opts,
                        "promotion",
                        new String[] {"CombinationRecord", "FailedGroupTask"});
        var o =
                new Db(
                        args[0] + "ord" + opts,
                        "order",
                        new String[] {
                            "TradeOrder",
                            "TradeOrderLock",
                            "OrderLog",
                            "AfterSale",
                            "AfterSaleLog",
                            "PromotionOrder"
                        },
                        TradeOrderItemMapper.class,
                        FailedGroupLineMapper.class,
                        PromotionOrderRefundMapper.class,
                        PromotionOrderItemMapper.class);
        var rec = new CombinationRecordGatewayImpl(m.m(CombinationRecordMapper.class));
        var tasks = m.m(FailedGroupTaskMapper.class);
        var activity =
                stub(
                        CombinationActivityGateway.class,
                        (name, a) ->
                                new CombinationActivity(
                                        (Long) a[0],
                                        "fixture",
                                        41L,
                                        9,
                                        9,
                                        null,
                                        null,
                                        3,
                                        ((long) a[0]) == 8L,
                                        0,
                                        2));
        var groups =
                new CombinationRecordService(rec, activity, null, null, null, null) {
                    @Override
                    public boolean expireHead(
                            com.lemnt.promotion.domain.promotion.model.CombinationRecord row) {
                        return m.tx.execute(v -> super.expireHead(row));
                    }
                };
        var expiry =
                new com.lemnt.promotion.application.promotion.executor.CombinationExpireCmdExe(
                        groups);
        member(m, 11, 101, 1001, 7, 0, 0, 2);
        member(m, 12, 102, 1002, 7, 11, 0, 1);
        member(m, 13, 103, 1003, 8, 0, 0, 1); // policy success
        member(m, 14, 104, 1004, 7, 0, 0, 1);
        member(m, 15, 105, 1005, 7, 14, 3, 1); // waiting for unpaid seat
        member(m, 16, 106, 1006, 7, 0, 2, 1); // legacy failed before rollout
        member(m, 21, 121, 1021, 7, 0, 0, 1);
        member(m, 22, 122, 1022, 7, 21, 0, 1);
        m.sql("UPDATE promotion_combination_record SET user_size=2 WHERE id IN(21,22)");
        // Inject duplicate to force INSERT failure: both the head and all participants roll back.
        m.sql(
                "INSERT INTO"
                    + " promotion_failed_group_refund_task(record_id,head_id,activity_id,member_id,order_id)"
                    + " VALUES(12,11,7,102,1002)");
        boolean rollback = false;
        try {
            expiry.execute();
        } catch (RuntimeException expected) {
            rollback = true;
        }
        ck(
                rollback
                        && rec.find(11L).status() == 0
                        && m.count("SELECT COUNT(*) FROM promotion_failed_group_refund_task") == 1,
                "expiry and real-member intents roll back together");
        ck(
                rec.find(21L).status() == 1 && rec.find(13L).status() == 1,
                "one corrupt group never rolls back unrelated groups in the same expiry job");
        m.sql("DELETE FROM promotion_failed_group_refund_task WHERE record_id=12");
        expiry.execute();
        expiry.execute();
        ck(
                tasks.due().equals(List.of(11L, 12L))
                        && rec.find(11L).status() == 2
                        && rec.find(12L).status() == 2,
                "one intent per real paying member, repeated expiry no duplicates");
        ck(
                rec.find(13L).status() == 1
                        && rec.find(14L).status() == 0
                        && rec.find(15L).status() == 3,
                "time-policy success and reserved seat are excluded");
        ck(
                rec.find(21L).status() == 1
                        && rec.find(22L).status() == 1
                        && rec.refundState(21L, 121L) == null,
                "actual paid quorum must succeed even if an old head remained active");
        ck(rec.refundState(16L, 106L) == null, "legacy failure not backfilled");
        ck(
                groups.detail(12L, 101L).refundProgress() == null
                        && "PENDING".equals(groups.detail(12L, 102L).refundProgress()),
                "other member cannot see private progress");
        String first = UUID.randomUUID().toString(), second = UUID.randomUUID().toString();
        ck(
                tasks.claim(11, first) == 1 && tasks.claim(11, second) == 0,
                "one lease, concurrent contender skipped");
        m.sql(
                "UPDATE promotion_failed_group_refund_task SET next_attempt_at=NOW()-INTERVAL 1"
                        + " SECOND WHERE record_id=11");
        ck(
                tasks.verify(11, first) == null
                        && tasks.claim(11, second) == 1
                        && tasks.finish(11, first, "DONE", "DONE", 0) == 0,
                "expired lease recoverable; stale ack fenced");
        ck(
                tasks.verify(11, second).orderId() == 1001 && tasks.verify(12, second) == null,
                "proof bound to exact record and original member");
        m.sql("UPDATE promotion_combination_record SET status=1 WHERE id=11");
        ck(
                tasks.verify(11, second) == null,
                "successful head never verifies even with stale real task");
        m.sql("UPDATE promotion_combination_record SET status=2 WHERE id=11");
        var src = new FailedGroupProofClientImpl(tasks);
        var proof = new FailedGroupProofGatewayImpl();
        inject(FailedGroupProofGatewayImpl.class, proof, "source", src);
        var orders = new TradeOrderGatewayImpl(o.m(TradeOrderMapper.class));
        var items = new TradeOrderItemGatewayImpl(o.m(TradeOrderItemMapper.class));
        var acts =
                new PromotionOrderGatewayImpl(
                        o.m(PromotionOrderMapper.class), o.m(PromotionOrderRefundMapper.class));
        var sales = new AfterSaleGatewayImpl(o.m(AfterSaleMapper.class));
        var links = o.m(FailedGroupLineMapper.class);
        var alogs =
                new AfterSaleLogService(
                        new AfterSaleLogGatewayImpl(o.m(AfterSaleLogMapper.class)), orders);
        var ologs = new OrderLogService(new OrderLogGatewayImpl(o.m(OrderLogMapper.class)), orders);
        var paidByNo = new HashMap<String, PaymentRecord>();
        var money = new HashMap<String, PaymentRefund>();
        var pay =
                stub(
                        TradePaymentGateway.class,
                        (s, a) ->
                                s.equals("confirmed")
                                        ? Boolean.TRUE
                                        : Optional.ofNullable(paidByNo.get(a[0]))
                                                .map(List::of)
                                                .orElse(List.of()));
        var cash = stub(PaymentRefundGateway.class, (s, a) -> money.get(a[0]));
        var snap =
                new AfterSalePromotionService(
                        items, stub(OrderPromotionGateway.class, (s, a) -> List.of()));
        var service = new AfterSaleService(orders, items, sales, pay, alogs, snap);
        var stock = new HashSet<String>();
        var promo = new HashSet<String>();
        var memberEffects = new HashSet<String>();
        var fullBySale = new HashMap<String, Boolean>();
        var memberOutage = new AtomicBoolean(false);
        var effectPort =
                stub(
                        OrderBenefitsProgressGateway.class,
                        (s, a) -> {
                            var no =
                                    ((com.lemnt.order.domain.aftersale.model.AfterSale) a[0])
                                            .refundNo();
                            return stock.contains(no)
                                    && promo.contains(no)
                                    && memberEffects.contains(no);
                        });
        var effectGateway =
                new OrderEffectGatewayImpl(
                        stub(
                                PromotionResourceGateway.class,
                                (s, a) -> {
                                    promo.add((String) a[1]);
                                    fullBySale.put((String) a[1], (Boolean) a[4]);
                                    return null;
                                }),
                        stub(
                                com.lemnt.order.domain.inventory.gateway.InventoryGateway.class,
                                (s, a) -> {
                                    stock.add((String) a[1]);
                                    return null;
                                }),
                        stub(
                                com.lemnt.order.domain.member.gateway.MemberTradeGateway.class,
                                (s, a) -> {
                                    if (memberOutage.getAndSet(false))
                                        throw new IllegalStateException("fixture member offline");
                                    var delta =
                                            (com.lemnt.order.domain.member.model.MemberTradeChange)
                                                    a[0];
                                    memberEffects.add(delta.refundNo());
                                    return null;
                                }));
        var persist =
                new com.lemnt.order.application.order.service.OrderPersistenceService(
                        orders,
                        items,
                        ologs,
                        stub(OrderPromotionGateway.class, (s, a) -> List.of()));
        var eventBuilder =
                new com.lemnt.order.application.event.service.RefundEffectService(sales, persist);
        var handler =
                new com.lemnt.order.application.event.service.OrderEventService(
                        orders, sales, persist, null, effectGateway);
        var criterion =
                new FailedGroupRefundService(
                        orders, acts, sales, service, links, pay, cash, effectPort) {
                    @Override
                    public Step step(FailedGroupOrderProof p) {
                        return o.tx.execute(v -> super.step(p));
                    }
                };
        var notifications = new AtomicInteger();
        var lifecycle =
                new ActivityOrderLifecycleService(
                        acts,
                        new PromotionOrderItemGatewayImpl(o.m(PromotionOrderItemMapper.class)));
        var broker =
                new BrokerageService(
                        null,
                        null,
                        stub(
                                com.lemnt.order.domain.brokerage.gateway.BrokerageRecordGateway
                                        .class,
                                (s, a) -> List.of()),
                        null,
                        null,
                        null,
                        new com.lemnt.order.application.brokerage.service.OrderCommissionService(
                                null,
                                null,
                                stub(
                                        com.lemnt.order.domain.brokerage.gateway
                                                .OrderCommissionLineGateway.class,
                                        (s, a) -> List.of())));
        var coordinator =
                new AfterSaleRefundCoordinator(
                        orders,
                        items,
                        sales,
                        pay,
                        cash,
                        ologs,
                        alogs,
                        e -> notifications.incrementAndGet(),
                        lifecycle,
                        broker) {
                    @Override
                    public com.lemnt.order.domain.aftersale.model.AfterSale prepare(
                            String no, TradeOperator operator) {
                        return o.tx.execute(v -> super.prepare(no, operator));
                    }
                };
        var dispatched = new AtomicInteger();
        var exec =
                new PaymentRefundCreateCmdExe(
                        coordinator,
                        stub(
                                com.lemnt.order.domain.payment.gateway.PaymentGateway.class,
                                (s, a) -> {
                                    var af =
                                            (com.lemnt.order.domain.aftersale.model.AfterSale) a[0];
                                    if (!"refund".equals(s) || af.amount().signum() <= 0)
                                        throw new AssertionError("unexpected payment I/O");
                                    dispatched.incrementAndGet();
                                    return money.computeIfAbsent(
                                            af.refundNo(),
                                            no ->
                                                    new PaymentRefund(
                                                            "fund-" + no,
                                                            no,
                                                            af.paymentNo(),
                                                            af.orderNo(),
                                                            "TEST",
                                                            af.amount(),
                                                            "PROCESSING",
                                                            null));
                                }),
                        cash);
        var rpc =
                new FailedGroupOrderClientImpl(
                        proof, criterion, exec, sales, eventBuilder, handler);
        order(o, 1001, 101, 11, 20, 2);
        order(o, 1002, 102, 12, 0, 1);
        var original =
                new PaymentRecord(
                        1L,
                        "P1001",
                        "G1001",
                        "TEST",
                        "T1001",
                        new BigDecimal("20.00"),
                        "SUCCESS",
                        null,
                        101L,
                        LocalDateTime.now());
        paidByNo.put("G1001", original);
        ck(
                "REVIEW_PROOF".equals(rpc.advance(11, first)) && !sales.activeRefund("G1001"),
                "invalid capability cannot initiate a refund");
        o.sql("UPDATE order_info SET member_id=999 WHERE id=1001");
        ck("REVIEW_ORDER".equals(rpc.advance(11, second)), "wrong order owner rejected");
        o.sql("UPDATE order_info SET member_id=101 WHERE id=1001");
        o.sql("UPDATE order_info SET status='SHIPPED' WHERE id=1001");
        ck("REVIEW_FULFILLED".equals(rpc.advance(11, second)), "shipped order quarantined");
        o.sql("UPDATE order_info SET status='PAID' WHERE id=1001");
        o.sql("UPDATE order_info SET confirmed_payment_no='wrong' WHERE id=1001");
        ck(
                "REVIEW_PAYMENT".equals(rpc.advance(11, second)),
                "unknown winning cash attempt rejected");
        o.sql("UPDATE order_info SET confirmed_payment_no='P1001' WHERE id=1001");
        var pool = Executors.newFixedThreadPool(2);
        try {
            var a = pool.submit(() -> rpc.advance(11, second));
            var b = pool.submit(() -> rpc.advance(11, second));
            ck(
                    "WAIT_APPROVAL".equals(a.get())
                            && "WAIT_APPROVAL".equals(b.get())
                            && sales.afterSales("G1001").size() == 1
                            && links.links(11, 1001).size() == 1
                            && dispatched.get() == 0,
                    "duplicate delivery creates one actual application, manual by default");
        } finally {
            pool.shutdownNow();
        }
        var sale = sales.afterSales("G1001").get(0);
        ck(
                "REQUESTED".equals(sale.status())
                        && sale.amount().compareTo(BigDecimal.TEN) == 0
                        && sale.memberId() == 101L
                        && "P1001".equals(sale.paymentNo()),
                "real frozen amount, original payment, actual owner");
        inject(FailedGroupRefundService.class, criterion, "autoRefund", true);
        ck(
                "WAIT_FUNDS".equals(rpc.advance(11, second))
                        && "REFUNDING".equals(sales.afterSale(sale.refundNo()).status())
                        && dispatched.get() == 1,
                "explicit policy enters existing refund coordinator only once");
        ck(
                "WAIT_FUNDS".equals(rpc.advance(11, second)) && dispatched.get() == 1,
                "response lost does not reissue funds");
        var fact =
                new PaymentRefund(
                        "Q1",
                        sale.refundNo(),
                        "P1001",
                        "G1001",
                        "TEST",
                        sale.amount(),
                        "SUCCESS",
                        "channel-Q1");
        money.put(sale.refundNo(), fact);
        o.tx.executeWithoutResult(v -> coordinator.cashSucceeded(fact));
        memberOutage.set(true);
        boolean outage = false;
        try {
            rpc.advance(11, second);
        } catch (IllegalStateException expected) {
            outage = true;
        }
        ck(
                outage
                        && promo.contains(sale.refundNo())
                        && stock.contains(sale.refundNo())
                        && !memberEffects.contains(sale.refundNo())
                        && dispatched.get() == 1,
                "partial rights outage does not reissue funds or mark DONE");
        ck(
                "WAIT_EFFECTS".equals(rpc.advance(11, second))
                        && notifications.get() == 1
                        && Boolean.FALSE.equals(fullBySale.get(sale.refundNo())),
                "cash alone is not final; real order event committed");
        o.tx.executeWithoutResult(v -> coordinator.cashSucceeded(fact));
        ck(notifications.get() == 1, "duplicate cash notification does not repeat rights event");
        ck(
                "NEXT_LINE".equals(rpc.advance(11, second))
                        && sales.afterSales("G1001").size() == 2,
                "multi-line original order processed serially");
        var next = sales.afterSales("G1001").get(1);
        rpc.advance(11, second);
        var last =
                new PaymentRefund(
                        "Q2",
                        next.refundNo(),
                        "P1001",
                        "G1001",
                        "TEST",
                        next.amount(),
                        "SUCCESS",
                        "channel-Q2");
        money.put(next.refundNo(), last);
        o.tx.executeWithoutResult(v -> coordinator.cashSucceeded(last));
        ck(
                "WAIT_EFFECTS".equals(rpc.advance(11, second))
                        && Boolean.TRUE.equals(fullBySale.get(next.refundNo()))
                        && promo.size() == 2
                        && stock.size() == 2
                        && memberEffects.size() == 2,
                "original partial then full per-sale compensation with idempotent per-service"
                        + " receipts");
        ck(
                "DONE".equals(rpc.advance(11, second))
                        && "REFUNDED".equals(orders.findHeader("G1001").status())
                        && "REFUNDED".equals(acts.findByOrderNo("G1001").status()),
                "complete only after all original lines, cash and rights facts");
        ck(
                tasks.finish(11, second, "DONE", "DONE", 0) == 1
                        && "DONE".equals(rec.refundState(11L, 101L)),
                "durable final success, terminal tasks no longer claimed");
        var work = new FailedGroupDispatchService(tasks, rpc::advance);
        work.execute();
        ck(
                "NEXT_LINE".equals(rec.refundState(12L, 102L))
                        && sales.afterSales("G1002").get(0).amount().signum() == 0,
                "zero-cash application with no invented pay number");
        m.sql(
                "UPDATE promotion_failed_group_refund_task SET next_attempt_at=NOW() WHERE"
                        + " record_id=12");
        work.execute();
        m.sql(
                "UPDATE promotion_failed_group_refund_task SET next_attempt_at=NOW() WHERE"
                        + " record_id=12");
        work.execute();
        m.sql(
                "UPDATE promotion_failed_group_refund_task SET next_attempt_at=NOW() WHERE"
                        + " record_id=12");
        work.execute();
        ck(
                "DONE".equals(rec.refundState(12L, 102L))
                        && money.size() == 2
                        && "REFUNDED".equals(orders.findHeader("G1002").status()),
                "zero-cash full return via original coordinator; no new cash fact");
        ck(rec.refundStates(Set.of(11L, 12L)).size() == 2, "admin progress batched; no N+1");
        member(m, 17, 107, 1007, 7, 0, 0, 1);
        expiry.execute();
        order(o, 1007, 107, 17, 0, 1);
        String token = UUID.randomUUID().toString();
        ck(tasks.claim(17, token) == 1, "isolated new participant claimed");
        o.sql("UPDATE order_item SET pay_amount=NULL WHERE order_id=1007");
        ck(
                "REVIEW_SNAPSHOT".equals(rpc.advance(17, token)),
                "missing historical allocation never estimated");
        o.sql("UPDATE order_item SET pay_amount=0 WHERE order_id=1007");
        o.tx.execute(
                v ->
                        service.create(
                                new com.lemnt.order.application.aftersale.cmd.AfterSaleCreateCmd(
                                        "G1007",
                                        "external-user",
                                        10071L,
                                        1,
                                        "REFUND_ONLY",
                                        "external")));
        ck(
                "REVIEW_EXISTING".equals(rpc.advance(17, token))
                        && sales.afterSales("G1007").size() == 1
                        && links.links(17, 1007).isEmpty(),
                "existing user after-sale never adopted by automatic approval");
        m.sql("UPDATE promotion_failed_group_refund_task SET failure_count=11 WHERE record_id=17");
        ck(
                tasks.failed(17, token) == 1
                        && m.count(
                                        "SELECT COUNT(*) FROM promotion_failed_group_refund_task"
                                                + " WHERE record_id=17 AND state='REVIEW' AND"
                                                + " failure_count=12")
                                == 1,
                "consecutive transport failures stop for operator review");
        System.out.println(
                n + " business assertions PASS (external funds/rights/network are simulated)");
    }
}
