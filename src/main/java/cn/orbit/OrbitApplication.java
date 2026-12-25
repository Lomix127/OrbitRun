package cn.orbit;

import javax.sql.DataSource;
import org.apache.ibatis.session.SqlSessionFactory;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
@MapperScan("cn.orbit.mapper")
public class OrbitApplication {
    public static void main(String[] args) {
        SpringApplication.run(OrbitApplication.class, args);
    }

    @Bean
    SqlSessionFactory sqlSessionFactory(DataSource source) throws Exception {
        var factory = new SqlSessionFactoryBean();
        factory.setDataSource(source);
        return factory.getObject();
    }
}
