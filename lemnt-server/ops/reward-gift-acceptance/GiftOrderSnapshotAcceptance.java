import com.baomidou.mybatisplus.core.*;
import com.lemnt.order.application.dubbo.OrderSnapshotClientImpl;
import com.lemnt.order.infrastructure.order.gateway.*;
import com.lemnt.order.infrastructure.order.mapper.*;
import com.lemnt.order.infrastructure.promotion.gateway.*;
import com.lemnt.order.infrastructure.promotion.mapper.*;

import org.apache.ibatis.mapping.Environment;
import org.mybatis.spring.*;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.util.Map;

/** Original order provider also proves SQL NULL vs '{}' vs an exact 19-digit template ID. */
public class GiftOrderSnapshotAcceptance {
    public static void main(String[] args) {
        var ds = new DriverManagerDataSource(args[0], "fixture", System.getenv("MYSQL_PWD"));
        var db = new JdbcTemplate(ds);
        var cfg =
                new MybatisConfiguration(
                        new Environment("fixture", new SpringManagedTransactionFactory(), ds));
        cfg.setMapUnderscoreToCamelCase(true);
        cfg.addMapper(TradeOrderMapper.class);
        cfg.addMapper(TradeOrderItemMapper.class);
        cfg.addMapper(OrderPromotionMapper.class);
        cfg.addMapper(PromotionOrderMapper.class);
        var sql = new SqlSessionTemplate(new MybatisSqlSessionFactoryBuilder().build(cfg));
        var heads = sql.getMapper(TradeOrderMapper.class);
        var items = sql.getMapper(TradeOrderItemMapper.class);
        var resources =
                new OrderResourceGatewayImpl(
                        new TradeOrderGatewayImpl(heads),
                        new TradeOrderItemGatewayImpl(items),
                        new OrderPromotionGatewayImpl(
                                sql.getMapper(OrderPromotionMapper.class),
                                null,
                                null,
                                items,
                                heads),
                        new PromotionOrderGatewayImpl(
                                sql.getMapper(PromotionOrderMapper.class), null));
        var provider = new OrderSnapshotClientImpl(null, null, null, null, resources, null);
        String insert =
                "INSERT INTO"
                    + " order_info(order_no,member_id,total_amount,status,give_coupon_template_counts)"
                    + " VALUES(?,1,3.50,'PAID',?)";
        db.update(insert, "none-known", "{}");
        db.update(insert, "unknown-sql", null);
        db.update(insert, "unknown-json", "null");
        db.update(insert, "known-gifts", "{\"9223372036854775801\":2}");
        if (!Map.of().equals(provider.promotionResources("none-known").giftCounts())
                || provider.promotionResources("unknown-sql").giftCounts() != null
                || provider.promotionResources("unknown-json").giftCounts() != null
                || !Map.of(9223372036854775801L, 2)
                        .equals(provider.promotionResources("known-gifts").giftCounts()))
            throw new AssertionError("Original gift entitlements changed on read");
        System.out.println(
                "PASS: actual order snapshot provider + MyBatis/MySQL distinguishes 4 frozen"
                    + " facts.");
    }
}
