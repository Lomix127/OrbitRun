package cn.orbit.coop;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.net.InetAddress;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** 仅本机可以操作游戏服务。局域网设备只获得导航页面和中继访问权。 */
@Component
public class NavigatorAccessFilter extends OncePerRequestFilter {
    private static final Set<String> PUBLIC = Set.of("/nav", "/relay", "/icon.svg",
            "/style.css", "/coop.css", "/js/art.js", "/js/scene.js", "/js/draw.js",
            "/js/search.js", "/js/link.js", "/js/navigator.js");

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        InetAddress remote = InetAddress.getByName(req.getRemoteAddr());
        String path = req.getRequestURI();
        if (remote.isLoopbackAddress()) {
            chain.doFilter(req, res);
            return;
        }
        if (!remote.isSiteLocalAddress() || !"GET".equals(req.getMethod())) {
            res.sendError(403);
            return;
        }
        if ("/".equals(path)) {
            res.sendRedirect("/nav");
            return;
        }
        if (!PUBLIC.contains(path)) {
            res.sendError(403);
            return;
        }
        chain.doFilter(req, res);
    }
}
