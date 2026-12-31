import com.baomidou.mybatisplus.core.*;
import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.security.context.SecurityContextHolder;
import com.lemnt.member.application.dubbo.MemberUserClientImpl;
import com.lemnt.member.client.MemberUserClient;
import com.lemnt.member.infrastructure.user.gateway.MemberUserGatewayImpl;
import com.lemnt.member.infrastructure.user.mapper.MemberUserMapper;
import com.lemnt.promotion.adapter.admin.promotion.KefuConversationController;
import com.lemnt.promotion.adapter.admin.promotion.req.KefuConversationPageReq;
import com.lemnt.promotion.adapter.admin.promotion.req.KefuMessageSendReq;
import com.lemnt.promotion.adapter.app.promotion.AppKefuController;
import com.lemnt.promotion.adapter.app.promotion.req.AppKefuMessageSendReq;
import com.lemnt.promotion.application.promotion.executor.*;
import com.lemnt.promotion.application.promotion.service.KefuChatService;
import com.lemnt.promotion.infrastructure.member.gateway.MemberLookupGatewayImpl;
import com.lemnt.promotion.infrastructure.promotion.gateway.*;
import com.lemnt.promotion.infrastructure.promotion.mapper.*;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.Environment;
import org.mybatis.spring.SqlSessionTemplate;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.jdbc.datasource.*;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;

import java.nio.file.*;
import java.sql.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.*;

public class InboxMysqlSmoke {
    static int n;

    static void check(boolean ok, String name) {
        if (!ok) throw new AssertionError(name);
        System.out.println("PASS " + (++n) + " " + name);
    }

    static void rejects(Runnable r, String label) {
        try {
            r.run();
            throw new AssertionError(label);
        } catch (ServiceException e) {
            check(true, label);
        }
    }

    static void auth(long id) {
        SecurityContextHolder.setLocalMap(new ConcurrentHashMap<>());
        SecurityContextHolder.setUserId(Long.toString(id));
    }

    static long val(DriverManagerDataSource ds, String sql) throws Exception {
        try (var c = ds.getConnection();
                var st = c.createStatement();
                var r = st.executeQuery(sql)) {
            r.next();
            return r.getLong(1);
        }
    }

    static void exec(DriverManagerDataSource ds, String sql) throws Exception {
        try (var c = ds.getConnection();
                var st = c.createStatement()) {
            st.execute(sql);
        }
    }

    static void concurrent(int count, IntConsumer job) throws Exception {
        var go = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(count);
        try {
            var fs = new ArrayList<Future<?>>();
            for (int i = 0; i < count; i++) {
                int j = i;
                fs.add(
                        pool.submit(
                                () -> {
                                    go.await();
                                    job.accept(j);
                                    return null;
                                }));
            }
            go.countDown();
            for (var f : fs) f.get(35, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
    }

    public static void main(String[] args) throws Exception {
        var ds = new DriverManagerDataSource(args[0], "fixture", System.getenv("MYSQL_PWD"));
        var c =
                new MybatisConfiguration(
                        new Environment("fixture", new SpringManagedTransactionFactory(), ds));
        c.setMapUnderscoreToCamelCase(true);
        try (var in = Files.newInputStream(Path.of(args[1]))) {
            new XMLMapperBuilder(in, c, args[1], c.getSqlFragments()).parse();
        }
        var msgXml = Path.of(args[1]).resolveSibling("KefuMessageMapper.xml");
        try (var in = Files.newInputStream(msgXml)) {
            new XMLMapperBuilder(in, c, msgXml.toString(), c.getSqlFragments()).parse();
        }
        var f = new MybatisSqlSessionFactoryBuilder().build(c);
        var session = new SqlSessionTemplate(f);
        var md = new DriverManagerDataSource(args[2], "fixture", System.getenv("MYSQL_PWD"));
        var mcfg =
                new MybatisConfiguration(
                        new Environment(
                                "member-fixture", new SpringManagedTransactionFactory(), md));
        mcfg.setMapUnderscoreToCamelCase(true);
        try (var in = Files.newInputStream(Path.of(args[3]))) {
            new XMLMapperBuilder(in, mcfg, args[3], mcfg.getSqlFragments()).parse();
        }
        var ms = new SqlSessionTemplate(new MybatisSqlSessionFactoryBuilder().build(mcfg));
        var provider =
                new MemberUserClientImpl(
                        new MemberUserGatewayImpl(ms.getMapper(MemberUserMapper.class)),
                        null,
                        null);
        var batchCalls = new AtomicInteger();
        var nameCalls = new AtomicInteger();
        var counted =
                (MemberUserClient)
                        java.lang.reflect.Proxy.newProxyInstance(
                                MemberUserClient.class.getClassLoader(),
                                new Class[] {MemberUserClient.class},
                                (o, m, a) -> {
                                    if (m.getName().equals("contactLabels"))
                                        batchCalls.incrementAndGet();
                                    else if (m.getName().equals("contactNicknameIds"))
                                        nameCalls.incrementAndGet();
                                    else
                                        throw new AssertionError(
                                                "unexpected rich member lookup " + m.getName());
                                    try {
                                        return m.invoke(provider, a);
                                    } catch (java.lang.reflect.InvocationTargetException e) {
                                        throw e.getCause();
                                    }
                                });
        var memberGateway = new MemberLookupGatewayImpl();
        var field = MemberLookupGatewayImpl.class.getDeclaredField("memberUserClient");
        field.setAccessible(true);
        field.set(memberGateway, counted);
        var service =
                new KefuChatService(
                        new KefuConversationGatewayImpl(
                                session.getMapper(KefuConversationMapper.class)),
                        new KefuMessageGatewayImpl(session.getMapper(KefuMessageMapper.class)),
                        memberGateway);
        var proxy = new ProxyFactory(service);
        proxy.setProxyTargetClass(true);
        proxy.addAdvice(
                new TransactionInterceptor(
                        new DataSourceTransactionManager(ds),
                        new AnnotationTransactionAttributeSource()));
        var svc = (KefuChatService) proxy.getProxy();
        var app =
                new AppKefuController(
                        new AppKefuConversationQueryExe(svc),
                        new AppKefuMessageListQueryExe(svc),
                        new AppKefuMessageSendCmdExe(svc),
                        new AppKefuReadCmdExe(svc));
        var admin =
                new KefuConversationController(
                        new KefuConversationListQueryExe(svc),
                        new KefuConversationDetailQueryExe(svc),
                        new KefuMessageListQueryExe(svc),
                        new KefuMessageSendCmdExe(svc),
                        new KefuReadCmdExe(svc),
                        new KefuConversationPinCmdExe(svc),
                        new KefuConversationDeleteCmdExe(svc));
        long member = 951L;
        auth(member);
        check(
                app.conversation().getData() == null,
                "read of fresh member does not create a conversation");
        rejects(
                () -> app.messages(null, 9223372036854775807L, 1),
                "cursor invalid with no own conversation");
        concurrent(
                8,
                i -> {
                    auth(member);
                    app.send(new AppKefuMessageSendReq(1, "first" + i));
                });
        var conv = app.conversation().getData().id();
        String cid = "conversation_id=" + conv;
        check(
                val(ds, "SELECT COUNT(*) FROM promotion_kefu_conversation WHERE user_id=" + member)
                        == 1,
                "eight simultaneous first sends, one conversation");
        check(
                val(ds, "SELECT COUNT(*) FROM promotion_kefu_message WHERE " + cid) == 8,
                "all eight replies retained");
        check(
                admin.detail(conv).getData().adminUnreadMessageCount() == 8,
                "unread projection initially eight");
        auth(45);
        admin.read(conv);
        check(
                admin.detail(conv).getData().adminUnreadMessageCount() == 0,
                "admin read clears unread summary");
        check(
                val(
                                ds,
                                "SELECT COUNT(*) FROM promotion_kefu_message WHERE "
                                        + cid
                                        + " AND read_status=0")
                        == 0,
                "admin read advances message flags");
        concurrent(
                16,
                i -> {
                    if (i % 4 == 0) {
                        auth(45);
                        admin.read(conv);
                    } else {
                        auth(member);
                        app.send(new AppKefuMessageSendReq(1, "race" + i));
                    }
                });
        check(
                val(ds, "SELECT COUNT(*) FROM promotion_kefu_message WHERE " + cid) == 20,
                "twelve writes and four reads completed");
        check(
                val(
                                ds,
                                "SELECT COUNT(*) FROM promotion_kefu_message WHERE "
                                        + cid
                                        + " AND read_status=0 AND sender_type=1")
                        == admin.detail(conv).getData().adminUnreadMessageCount(),
                "concurrent detail/summary counts match committed flags");
        auth(member);
        var raw = "🐈".repeat(300) + "x".repeat(900);
        var longid = app.send(new AppKefuMessageSendReq(1, raw)).getData();
        check(
                app.conversation()
                        .getData()
                        .lastMessageContent()
                        .equals("🐈".repeat(300) + "x".repeat(200)),
                "unicode-safe 500-character preview");
        check(
                app.messages(null, null, 1).getData().get(0).content().equals(raw),
                "full long message remains readable (not truncated)");
        auth(45);
        admin.send(conv, new KefuMessageSendReq(1, "hello"));
        auth(member);
        check(
                app.conversation().getData().unreadCount() == 1,
                "operator reply addressed to member");
        app.read();
        check(
                app.conversation().getData().unreadCount() == 0,
                "member read picks up operator reply only");
        auth(952);
        app.send(new AppKefuMessageSendReq(1, "isolated"));
        var other = app.messages(null, null, 1).getData().get(0).id();
        auth(member);
        rejects(
                () -> app.messages(null, other, 3),
                "foreign cursor is rejected by the member endpoint");
        rejects(
                () -> admin.messages(conv, null, other, 3),
                "foreign cursor is rejected by the admin endpoint");
        var T = LocalDateTime.parse("2025-01-10T11:20:30");
        long base = 9223372036854775700L;
        for (var i = 0; i < 6; i++) {
            exec(
                    ds,
                    "INSERT INTO promotion_kefu_message"
                        + " (id,conversation_id,sender_id,sender_type,receiver_id,receiver_type,content_type,content,read_status,create_time)"
                        + " VALUES ("
                            + (base + i)
                            + ","
                            + conv
                            + ",951,1,0,2,1,'hist"
                            + i
                            + "',1,'2025-01-10 11:20:30."
                            + (i == 5 ? "400" : "123")
                            + "')");
        }
        var seed = app.messages(T.plusSeconds(1), null, 2).getData();
        check(
                seed.get(0).id() == base + 4 && seed.get(1).id() == base + 5,
                "legacy strict beforeTime remains compatible");
        var p2 = app.messages(null, seed.get(0).id(), 2).getData();
        var p3 = app.messages(null, p2.get(0).id(), 2).getData();
        check(
                p2.get(0).id() == base + 2
                        && p2.get(1).id() == base + 3
                        && p3.get(0).id() == base
                        && p3.get(1).id() == base + 1,
                "same-millisecond history traversed via 19-digit cursors without gaps or"
                        + " duplicates");
        check(
                admin.messages(conv, null, base + 4, 2).getData().get(0).id() == base + 2,
                "admin uses identical scoped tuple ordering");
        check(
                app.messages(null, base, 2).getData().isEmpty(),
                "earliest cursor returns empty history");
        rejects(() -> app.messages(T, base, 2), "ambiguous dual cursor rejected");
        rejects(() -> app.messages(null, 0L, 2), "non-positive cursor rejected");
        // Rebuild fixture population; only our disposable database is touched.
        exec(ds, "DELETE FROM promotion_kefu_message");
        exec(ds, "DELETE FROM promotion_kefu_conversation");
        for (int i = 0; i < 125; i++) {
            exec(
                    md,
                    "INSERT INTO member_user(id,nickname) VALUES("
                            + (7000 + i)
                            + ",'"
                            + (i == 102 ? "Only%_Name" : "Tester" + i)
                            + "')");
            exec(
                    ds,
                    "INSERT INTO"
                        + " promotion_kefu_conversation(id,user_id,last_message_time,last_message_content,admin_pinned,admin_deleted,admin_unread_message_count)"
                        + " VALUES("
                            + (9000 + i)
                            + ","
                            + (7000 + i)
                            + ",'2025-01-01 00:00:00','"
                            + (i == 64 ? "Sample%_Text" : "hello")
                            + "',"
                            + (i == 1 ? 1 : 0)
                            + ","
                            + (i == 2 ? 1 : 0)
                            + ","
                            + (i == 3 ? 2 : 0)
                            + ")");
        }
        batchCalls.set(0);
        nameCalls.set(0);
        var page = admin.page(new KefuConversationPageReq(1, 20, false, ""));
        check(
                page.getRows().size() == 20 && page.getTotal() == 124,
                "real page/count excludes soft-deleted rows");
        check(
                page.getRows().get(0).id() == 9001L && page.getRows().get(1).id() == 9124L,
                "pinned first; equal millisecond ties sorted by exact descending ID");
        check(
                batchCalls.get() == 1 && nameCalls.get() == 0,
                "one narrow member RPC for a full page; no per-row lookup");
        var more = admin.page(new KefuConversationPageReq(2, 20, false, null));
        check(more.getRows().get(0).id() == 9105L, "stable second page");
        var un = admin.page(new KefuConversationPageReq(1, 20, true, null));
        check(
                un.getTotal() == 1 && un.getRows().get(0).id() == 9003L,
                "server unread filter and total share criteria");
        var match = admin.page(new KefuConversationPageReq(1, 20, false, "%_"));
        check(
                match.getTotal() == 2
                        && match.getRows().stream()
                                .anyMatch(row -> "Only%_Name".equals(row.nickname())),
                "literal wildcard-looking query matches nicknames and summaries across all pages");
        var byId = admin.page(new KefuConversationPageReq(1, 20, false, "7102"));
        check(byId.getRows().get(0).id() == 9102L, "member ID search matches off-page record");
        var empty = admin.page(new KefuConversationPageReq(999, 20, false, null));
        check(
                empty.getRows().isEmpty() && empty.getTotal() == 124,
                "out-of-range returns truthful total");
        batchCalls.set(0);
        check(
                admin.list().getData().size() == 124 && batchCalls.get() == 2,
                "legacy unpaged GET keeps complete shape via bounded batches");
        rejects(
                () -> admin.page(new KefuConversationPageReq(1, 101, false, "")),
                "server enforces max page size");
        rejects(
                () -> admin.detail(9002L),
                "removed entry not accessible by selected-detail refresh");
        for (int i = 1; i <= 201; i++)
            exec(md, "INSERT INTO member_user(nickname) VALUES('AmbiguousName')");
        rejects(
                () -> admin.page(new KefuConversationPageReq(1, 20, false, "AmbiguousName")),
                "ambiguous nickname asks to narrow; never silently truncates");
        // Missing member display label must not remove the underlying conversation.
        exec(md, "DELETE FROM member_user WHERE id=7124");
        check(
                admin.detail(9124L).getData().nickname() == null,
                "missing member label has honest null fallback");
        auth(999991);
        var identical = new ConcurrentLinkedQueue<Long>();
        concurrent(
                12,
                i -> {
                    auth(999991);
                    identical.add(
                            app.send(new AppKefuMessageSendReq(1, " one ", "same-Key")).getData());
                });
        var conv2 = app.conversation().getData().id();
        check(
                new HashSet<>(identical).size() == 1,
                "12 concurrent first-send retries produce one exact receipt");
        check(
                val(
                                        ds,
                                        "SELECT COUNT(*) FROM promotion_kefu_message WHERE"
                                                + " conversation_id="
                                                + conv2)
                                == 1
                        && admin.detail(conv2).getData().adminUnreadMessageCount() == 1,
                "one stored message and one unread increment");
        var first = identical.peek();
        auth(999991);
        check(
                app.send(new AppKefuMessageSendReq(1, "one", "same-Key")).getData().equals(first),
                "normalized payload replay returns original ID");
        rejects(
                () -> app.send(new AppKefuMessageSendReq(1, "different", "same-Key")),
                "same request ID different body rejected");
        rejects(
                () -> app.send(new AppKefuMessageSendReq(1, "one", "bad key")),
                "non-opaque action key rejected without persistence");
        auth(45);
        var a1 = admin.send(conv2, new KefuMessageSendReq(1, "one", "same-Key")).getData();
        auth(46);
        var a2 = admin.send(conv2, new KefuMessageSendReq(1, "one", "same-Key")).getData();
        check(
                !a1.equals(a2) && !a1.equals(first),
                "scope includes admin sender and principal type");
        auth(45);
        check(
                admin.send(conv2, new KefuMessageSendReq(1, "one", "same-Key"))
                        .getData()
                        .equals(a1),
                "admin replay returns original reply");
        admin.read(conv2);
        admin.delete(conv2);
        auth(999991);
        check(
                app.send(new AppKefuMessageSendReq(1, "one", "same-Key")).getData().equals(first),
                "lost-response replay after delete returns receipt");
        check(
                val(
                                ds,
                                "SELECT admin_deleted*10+admin_unread_message_count FROM"
                                        + " promotion_kefu_conversation WHERE id="
                                        + conv2)
                        == 10,
                "old replay neither resurrects conversation nor undoes read");
        var newId = app.send(new AppKefuMessageSendReq(1, "one", "same-key")).getData();
        check(!newId.equals(first), "ASCII case-sensitive independent message intent");
        check(
                admin.detail(conv2).getData().adminUnreadMessageCount() == 1,
                "new member message really restores conversation");
        var l1 = app.send(new AppKefuMessageSendReq(1, "repeat")).getData();
        var l2 = app.send(new AppKefuMessageSendReq(1, "repeat")).getData();
        check(!l1.equals(l2), "legacy no-key messages not silently coalesced by text");
        auth(999992);
        check(
                !app.send(new AppKefuMessageSendReq(1, "one", "same-Key")).getData().equals(first),
                "same key in another member conversation is isolated");
        var pmax = 9223372036854775807L;
        exec(
                ds,
                "INSERT INTO promotion_kefu_conversation(id,user_id,last_message_time) VALUES("
                        + pmax
                        + ",9223372036854775806,'2026-01-01')");
        check(
                admin.page(new KefuConversationPageReq(1, 20, false, "9223372036854775807"))
                                .getRows()
                                .get(0)
                                .id()
                        == pmax,
                "page search preserves full 19-digit identity");
        System.out.println("ALL " + n + " assertions PASS");
    }
}
