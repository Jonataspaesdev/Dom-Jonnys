package com.domjonnys.controller;

import com.domjonnys.config.TokenService;
import com.domjonnys.model.Profissional;
import com.domjonnys.repository.ProfissionalRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record LoginRequest(String email, String senha) {}

    private final ProfissionalRepository profissionalRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;

    public AuthController(
            ProfissionalRepository profissionalRepository,
            PasswordEncoder passwordEncoder,
            TokenService tokenService) {
        this.profissionalRepository = profissionalRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest req) {
        if (req == null || req.email() == null || req.senha() == null ||
                req.email().isBlank() || req.senha().isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Informe e-mail e senha.");
        }

        Optional<Profissional> profOpt = profissionalRepository
                .findByEmailIgnoreCase(req.email().trim())
                .filter(Profissional::isAtivo)
                .filter(p -> p.getSenhaHash() != null && passwordEncoder.matches(req.senha(), p.getSenhaHash()));

        if (profOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("E-mail, senha inválidos ou conta inativa.");
        }

        Profissional prof = profOpt.get();
        String role = prof.getRole() == null ? "BARBEIRO" : prof.getRole().toUpperCase();
        String token = tokenService.gerarToken(prof.getId(), role);

        return ResponseEntity.ok(Map.of(
                "token", token,
                "id", prof.getId(),
                "nome", prof.getNome(),
                "email", prof.getEmail(),
                "role", role
        ));
    }
}