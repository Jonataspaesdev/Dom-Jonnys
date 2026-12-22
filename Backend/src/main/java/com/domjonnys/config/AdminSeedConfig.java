package com.domjonnys.config;

import com.domjonnys.model.Profissional;
import com.domjonnys.repository.ProfissionalRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class AdminSeedConfig {

    @Bean
    CommandLineRunner seedAdmin(
            ProfissionalRepository repository,
            PasswordEncoder encoder,
            @Value("${app.admin.email:admin@domjonnys.com}") String adminEmail,
            @Value("${app.admin.senha:Admin@123}") String adminSenha) {
        return args -> {
            if (!repository.existsByRole("ADMIN") && !repository.existsByEmailIgnoreCase(adminEmail)) {
                Profissional admin = new Profissional("Administrador", "Gestão");
                admin.setEmail(adminEmail.trim().toLowerCase());
                admin.setSenhaHash(encoder.encode(adminSenha));
                admin.setRole("ADMIN");
                admin.setAtivo(true);
                repository.save(admin);
            }
        };
    }
}       