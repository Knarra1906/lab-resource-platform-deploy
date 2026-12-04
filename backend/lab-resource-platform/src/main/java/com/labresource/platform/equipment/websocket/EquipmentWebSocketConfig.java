package com.labresource.platform.equipment.websocket;

import com.labresource.platform.common.config.CorsConfig;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class EquipmentWebSocketConfig implements WebSocketConfigurer {
    private final EquipmentWebSocketHandler handler;
    private final EquipmentWebSocketHandshakeInterceptor interceptor;

    @Autowired(required = false)
    private CorsConfig corsConfig;

    @Autowired
    public EquipmentWebSocketConfig(EquipmentWebSocketHandler handler,
                                    EquipmentWebSocketHandshakeInterceptor interceptor) {
        this.handler = handler;
        this.interceptor = interceptor;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        String[] allowedOrigins = corsConfig != null
                ? corsConfig.getAllowedOriginPatterns()
                : CorsConfig.defaultOriginPatterns();
        registry.addHandler(handler, "/ws/equipment")
                .addInterceptors(interceptor)
                .setHandshakeHandler(new EquipmentWebSocketHandshakeHandler())
                .setAllowedOriginPatterns(allowedOrigins);
    }
}
