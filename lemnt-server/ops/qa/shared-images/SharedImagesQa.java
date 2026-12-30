// Synthetic fixtures only; both disposable services are created by verify.sh.
import com.baomidou.mybatisplus.core.*;
import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.oss.config.MinioProperties;
import com.lemnt.common.security.aspect.PreAuthorizeAspect;
import com.lemnt.common.security.auth.AuthLogic;
import com.lemnt.common.security.constant.SecurityConstants;
import com.lemnt.common.security.context.SecurityContextHolder;
import com.lemnt.common.security.exception.NotPermissionException;
import com.lemnt.common.security.model.SecurityUser;
import com.lemnt.system.adapter.web.file.SharedImageController;
import com.lemnt.system.adapter.web.file.req.*;
import com.lemnt.system.application.file.executor.*;
import com.lemnt.system.application.file.service.SharedImageService;
import com.lemnt.system.infrastructure.file.gateway.*;
import com.lemnt.system.infrastructure.file.mapper.SharedImageMapper;

import io.minio.*;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.Environment;
import org.mybatis.spring.SqlSessionTemplate;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.jdbc.datasource.*;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.web.multipart.MultipartFile;

import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;

import javax.imageio.ImageIO;

public class SharedImagesQa {
    static int count;

    static void ok(boolean b, String m) {
        if (!b) throw new AssertionError(m);
        System.out.println("PASS " + (++count) + " " + m);
    }

    interface Step {
        void run() throws Exception;
    }

    static void reject(Class<?> c, Step f, String msg) throws Exception {
        try {
            f.run();
            throw new AssertionError(msg);
        } catch (Exception e) {
            if (!c.isInstance(e)) throw e;
            ok(true, msg);
        }
    }

    static void actor(long id, Set<String> perms) {
        SecurityContextHolder.setLocalMap(new ConcurrentHashMap<>());
        SecurityContextHolder.setUserId("" + id);
        SecurityContextHolder.set(
                SecurityConstants.LOGIN_USER,
                new SecurityUser().setPermissions(perms).setUserId(id));
    }

    record File(String n, byte[] bytes) implements MultipartFile {
        public String getName() {
            return "file";
        }

        public String getOriginalFilename() {
            return n;
        }

        public String getContentType() {
            return "text/plain";
        }

        public boolean isEmpty() {
            return bytes.length == 0;
        }

        public long getSize() {
            return bytes.length;
        }

        public byte[] getBytes() {
            return bytes;
        }

        public InputStream getInputStream() {
            return new ByteArrayInputStream(bytes);
        }

        public void transferTo(java.io.File dest) throws IOException {
            Files.write(dest.toPath(), bytes);
        }
    }

    static FileUploadReq file(String name, byte[] data) {
        return new FileUploadReq(new File(name, data));
    }

    static byte[] png(int rgb) throws IOException {
        var pic = new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB);
        pic.setRGB(0, 0, rgb);
        var out = new ByteArrayOutputStream();
        ImageIO.write(pic, "png", out);
        out.write(new byte[] {117, 118, 119, 120, 121});
        return out.toByteArray();
    }

    static long sql(DriverManagerDataSource ds, String sql) throws Exception {
        try (var c = ds.getConnection();
                var s = c.createStatement();
                var r = s.executeQuery(sql)) {
            r.next();
            return r.getLong(1);
        }
    }

    static SharedImagePageReq query(int p, int s, boolean archived, String word) {
        return new SharedImagePageReq(p, s, archived, word);
    }

    static SharedImageController controller;

    @org.springframework.context.annotation.Configuration(proxyBeanMethods = false)
    @org.springframework.web.servlet.config.annotation.EnableWebMvc
    public static class Web
            implements org.springframework.web.servlet.config.annotation.WebMvcConfigurer {
        @org.springframework.context.annotation.Bean
        public SharedImageController images() {
            return controller;
        }

        @org.springframework.context.annotation.Bean
        public org.springframework.web.multipart.support.StandardServletMultipartResolver
                multipartResolver() {
            return new org.springframework.web.multipart.support.StandardServletMultipartResolver();
        }

        @Override
        public void addInterceptors(
                org.springframework.web.servlet.config.annotation.InterceptorRegistry registry) {
            registry.addInterceptor(
                    new org.springframework.web.servlet.HandlerInterceptor() {
                        public boolean preHandle(
                                jakarta.servlet.http.HttpServletRequest r,
                                jakarta.servlet.http.HttpServletResponse x,
                                Object h) {
                            actor(29, Set.of("mall:promotion:create"));
                            return true;
                        }

                        public void afterCompletion(
                                jakarta.servlet.http.HttpServletRequest r,
                                jakarta.servlet.http.HttpServletResponse x,
                                Object h,
                                Exception e) {
                            SecurityContextHolder.remove();
                        }
                    });
        }
    }

    static void http(SharedImageController api) throws Exception {
        controller = api;
        var base = Files.createTempDirectory("shared-image-http");
        var tom = new org.apache.catalina.startup.Tomcat();
        tom.setBaseDir(base.toString());
        tom.setPort(0);
        var connector = tom.getConnector();
        connector.setProperty("address", "127.0.0.1");
        var ctx = tom.addContext("", base.toString());
        ctx.setParentClassLoader(SharedImagesQa.class.getClassLoader());
        var web =
                new org.springframework.web.context.support.AnnotationConfigWebApplicationContext();
        web.register(Web.class);
        var servlet = new org.springframework.web.servlet.DispatcherServlet(web);
        var wrap = org.apache.catalina.startup.Tomcat.addServlet(ctx, "mvc", servlet);
        wrap.setLoadOnStartup(1);
        wrap.setMultipartConfigElement(
                new jakarta.servlet.MultipartConfigElement(
                        base.toString(), 6L << 20, 6L << 20, 1024));
        ctx.addServletMappingDecoded("/", "mvc");
        try {
            tom.start();
            String url = "http://127.0.0.1:" + connector.getLocalPort() + "/files/commerce-images";
            var http = java.net.http.HttpClient.newHttpClient();
            var all =
                    http.send(
                            java.net.http.HttpRequest.newBuilder(java.net.URI.create(url))
                                    .GET()
                                    .build(),
                            java.net.http.HttpResponse.BodyHandlers.ofString());
            ok(
                    all.statusCode() == 200
                            && all.body().contains("\"total\":3")
                            && all.body().contains("\"rows\""),
                    "real HTTP page defaults and R.page binding");
            var body = new ByteArrayOutputStream();
            body.write(
                    "--fixture\r\nContent-Disposition: form-data; name=\"ownerId\"\r\n\r\n555\r\n--fixture\r\nContent-Disposition: form-data; name=\"file\"; filename=\"real.png\"\r\nContent-Type: image/png\r\n\r\n"
                            .getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            body.write(png(0xff0000));
            body.write("\r\n--fixture--\r\n".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            var res =
                    http.send(
                            java.net.http.HttpRequest.newBuilder(java.net.URI.create(url))
                                    .header("Content-Type", "multipart/form-data; boundary=fixture")
                                    .POST(
                                            java.net.http.HttpRequest.BodyPublishers.ofByteArray(
                                                    body.toByteArray()))
                                    .build(),
                            java.net.http.HttpResponse.BodyHandlers.ofString());
            ok(
                    res.statusCode() == 200
                            && res.body().contains("/commerce-images/29/")
                            && res.body().contains("\"mine\":true")
                            && !res.body().contains("/commerce-images/555/"),
                    "real HTTP multipart uses trusted actor, ignores forged owner");
            var match = java.util.regex.Pattern.compile("\"id\":\"([0-9]+)\"").matcher(res.body());
            ok(match.find(), "real HTTP ID serialized as string");
            String id = match.group(1);
            var apply =
                    http.send(
                            java.net.http.HttpRequest.newBuilder(
                                            java.net.URI.create(url + "/" + id + "/archive"))
                                    .PUT(java.net.http.HttpRequest.BodyPublishers.noBody())
                                    .build(),
                            java.net.http.HttpResponse.BodyHandlers.ofString());
            ok(
                    apply.statusCode() == 200 && apply.body().contains("\"data\":true"),
                    "HTTP archive route");
            var hidden =
                    http.send(
                            java.net.http.HttpRequest.newBuilder(
                                            java.net.URI.create(
                                                    url + "?archived=true&keyword=real"))
                                    .GET()
                                    .build(),
                            java.net.http.HttpResponse.BodyHandlers.ofString());
            ok(
                    hidden.statusCode() == 200
                            && hidden.body().contains("\"total\":1")
                            && hidden.body().contains(id),
                    "HTTP archive keyword and exact ID");
        } finally {
            try {
                tom.stop();
                tom.destroy();
            } finally {
                try (var paths = Files.walk(base)) {
                    for (var p : paths.sorted(Comparator.reverseOrder()).toList())
                        Files.deleteIfExists(p);
                }
            }
        }
    }

    public static void main(String[] args) throws Exception {
        String password = System.getenv("ASSET_QA_PASS");
        var ds = new DriverManagerDataSource(args[0], "fixture", password);
        var cfg =
                new MybatisConfiguration(
                        new Environment("fixture", new SpringManagedTransactionFactory(), ds));
        cfg.setMapUnderscoreToCamelCase(true);
        try (var in = Files.newInputStream(Path.of(args[2]))) {
            new XMLMapperBuilder(in, cfg, args[2], cfg.getSqlFragments()).parse();
        }
        var mapper =
                new SqlSessionTemplate(new MybatisSqlSessionFactoryBuilder().build(cfg))
                        .getMapper(SharedImageMapper.class);
        var props = new MinioProperties();
        props.setBucketName("pictures");
        props.setUrl("https://cdn.example.invalid");
        var client =
                MinioClient.builder()
                        .endpoint(args[1])
                        .credentials("fixtureuser", password)
                        .build();
        var storage = new SharedImageStorageImpl(props, client);
        var svc = new SharedImageService(new SharedImageCatalogImpl(mapper), storage);
        var proxy = new ProxyFactory(svc);
        proxy.setProxyTargetClass(true);
        proxy.addAdvice(
                new TransactionInterceptor(
                        new DataSourceTransactionManager(ds),
                        new AnnotationTransactionAttributeSource()));
        svc = (SharedImageService) proxy.getProxy();
        var ctl =
                new SharedImageController(
                        new SharedImageUploadCmdExe(svc),
                        new SharedImageArchiveCmdExe(svc),
                        new SharedImagePageQueryExe(svc),
                        new SharedImageDetailQueryExe(svc));
        new AuthLogic().init();
        var ap = new AspectJProxyFactory(ctl);
        ap.addAspect(new PreAuthorizeAspect());
        SharedImageController api = ap.getProxy();
        byte[] png = png(0x123456);
        var blue = file("blue%图.png", png);
        var merch = Set.of("product:spu:edit");
        var ops = Set.of("mall:promotion:update");
        actor(17, Set.of("system:notice:list"));
        reject(
                NotPermissionException.class,
                () -> api.page(query(1, 12, false, "")),
                "unrelated admin read denied");
        reject(
                NotPermissionException.class,
                () -> api.upload(blue),
                "unrelated admin upload denied");
        actor(17, merch);
        props.setUrl("http://bad.invalid");
        reject(
                ServiceException.class,
                () -> api.upload(blue),
                "non-HTTPS CDN refused before registration");
        props.setUrl("https://cdn.example.invalid");
        reject(
                ServiceException.class,
                () -> api.upload(file("bad.png", "<svg/>".getBytes())),
                "non-image bytes rejected despite filename");
        reject(
                ServiceException.class,
                () -> api.upload(file("../blue.png", png)),
                "unsafe display name rejected");
        reject(
                ServiceException.class,
                () -> api.upload(file("size.png", new byte[2 * 1024 * 1024 + 1])),
                "existing configured 2 MiB input limit enforced");
        ok(
                sql(ds, "SELECT COUNT(*) FROM sys_commerce_image") == 0,
                "invalid inputs do not create records");
        reject(
                ServiceException.class,
                () -> api.upload(blue),
                "failed storage never acknowledges success");
        ok(
                sql(ds, "SELECT COUNT(*) FROM sys_commerce_image WHERE state='PENDING'") == 1,
                "failed write tracked as pending");
        ok(api.page(query(1, 10, false, "")).getTotal() == 0, "pending invisible");
        client.makeBucket(MakeBucketArgs.builder().bucket("pictures").build());
        var img = api.upload(blue).getData();
        long id = Long.parseLong(img.id());
        ok(id > 9007199254740991L && img.mine(), "successful retry keeps exact large id");
        ok(
                img.type().equals("image/png") && img.size() == png.length - 5,
                "actual bytes validated and trailing data removed");
        String key = img.url().substring("https://cdn.example.invalid/pictures/".length());
        ok(key.startsWith("commerce-images/17/"), "server-controlled owner namespace");
        ok(
                client.statObject(StatObjectArgs.builder().bucket("pictures").object(key).build())
                                .size()
                        == img.size(),
                "real MinIO size matches database");
        try (var str =
                client.getObject(GetObjectArgs.builder().bucket("pictures").object(key).build())) {
            ok(
                    Arrays.equals(str.readAllBytes(), Arrays.copyOf(png, png.length - 5)),
                    "real stored bytes are normalized output");
        }
        actor(25, ops);
        ok(
                !api.select(id).getData().mine()
                        && api.page(query(1, 12, false, "%")).getTotal() == 1,
                "permitted colleague can pick and search literal percent");
        reject(
                ServiceException.class,
                () -> api.archive(id),
                "cannot archive another uploader's asset");
        reject(
                ServiceException.class,
                () -> api.restore(id),
                "cannot restore another uploader's asset");
        actor(17, merch);
        ok(api.archive(id).getData() && api.archive(id).getData(), "owner archive idempotent");
        reject(ServiceException.class, () -> api.select(id), "stale selection blocked");
        reject(
                ServiceException.class,
                () -> api.upload(blue),
                "upload retry does not resurrect archived record");
        ok(api.page(query(1, 12, true, "")).getTotal() == 1, "own archive discoverable");
        actor(25, ops);
        ok(api.page(query(1, 12, true, "")).getTotal() == 0, "another owner's archive concealed");
        ok(
                client.statObject(StatObjectArgs.builder().bucket("pictures").object(key).build())
                                .size()
                        > 0,
                "published file survives archive");
        actor(17, merch);
        ok(api.restore(id).getData() && api.restore(id).getData(), "owner restore idempotent");
        var yellow = file("yellow.png", png(0xffff00));
        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(6);
        try {
            var futures = new ArrayList<Future<String>>();
            for (int i = 0; i < 6; i++)
                futures.add(
                        pool.submit(
                                () -> {
                                    actor(17, merch);
                                    start.await();
                                    for (int n = 0; n < 50; n++) {
                                        try {
                                            return api.upload(yellow).getData().id();
                                        } catch (ServiceException busy) {
                                            if (!Integer.valueOf(429).equals(busy.getCode()))
                                                throw busy;
                                            Thread.sleep(15);
                                        }
                                    }
                                    throw new AssertionError("decode remained busy");
                                }));
            start.countDown();
            var ids = new HashSet<String>();
            for (var future : futures) ids.add(future.get());
            ok(ids.size() == 1, "six concurrent same-owner uploads return one id");
        } finally {
            pool.shutdownNow();
        }
        actor(25, ops);
        var his = api.upload(blue).getData();
        ok(
                !his.id().equals(img.id()) && !his.url().equals(img.url()) && his.mine(),
                "other uploader cannot claim or overwrite original object");
        ok(sql(ds, "SELECT COUNT(*) FROM sys_commerce_image") == 3, "exactly three logical assets");
        var p2 = api.page(query(2, 1, false, ""));
        ok(p2.getRows().size() == 1 && p2.getTotal() == 3, "server pagination/count");
        ok(
                api.page(query(1, 12, false, "_")).getTotal() == 0,
                "underscore literal, not SQL wildcard");
        reject(
                ServiceException.class,
                () -> api.page(query(1, 100, false, "")),
                "bounded page size");
        reject(
                ServiceException.class,
                () -> api.page(query(0, 1, false, "")),
                "invalid page rejected");
        http(api);
        System.out.println("ALL " + count + " assertions PASS");
        System.exit(
                0); // Finish this isolated test process without waiting for MinIO keep-alive
                    // threads.
    }
}
