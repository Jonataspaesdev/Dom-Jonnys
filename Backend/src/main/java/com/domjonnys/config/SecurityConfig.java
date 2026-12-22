package com.domjonnys.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfigurationSource;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, CorsConfigurationSource corsConfigurationSource) throws Exception {
        http
            // Integra explicitamente a configuração do CorsConfig com o Spring Security
            .cors(cors -> cors.configurationSource(corsConfigurationSource))
            // Desativa a proteção CSRF para permitir requisições POST/PUT/PATCH/DELETE do front-end
            .csrf(csrf -> csrf.disable())
            // Libera o carregamento de frames (necessário para o H2 Console funcionar na página)
            .headers(headers -> headers.frameOptions(frame -> frame.disable()))
            // Autoriza qualquer requisição sem pedir autenticação nesta fase
            .authorizeHttpRequests(auth -> auth
                .anyRequest().permitAll()
            );

        return http.build();
    }
}