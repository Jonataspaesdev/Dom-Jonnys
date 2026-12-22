package com.domjonnys.controller;

import com.domjonnys.model.Profissional;
import com.domjonnys.repository.ProfissionalRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/profissionais")
public class ProfissionalController {

    public record CriarProfissionalRequest(
            String nome,
            String especialidade,
            String email,
            String senha,
            String role
    ) {}

    private static final Set<String> ROLES_VALIDAS = Set.of("ADMIN", "BARBEIRO");

    private final ProfissionalRepository profissionalRepository;
    private final PasswordEncoder passwordEncoder;

    public ProfissionalController(
            ProfissionalRepository profissionalRepository,
            PasswordEncoder passwordEncoder) {
        this.profissionalRepository = profissionalRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping
    public ResponseEntity<List<Profissional>> listarProfissionais(
            @RequestParam(defaultValue = "false") boolean apenasAtivos) {

        List<Profissional> lista = apenasAtivos
                ? profissionalRepository.findByAtivoTrueOrderByNomeAsc()
                : profissionalRepository.findAllByOrderByNomeAsc();

        return ResponseEntity.ok(lista);
    }

    @PostMapping
    public ResponseEntity<?> criarProfissional(@RequestBody CriarProfissionalRequest req) {
        if (req == null || req.nome() == null || req.nome().isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Informe o nome do profissional.");
        }

        if (req.email() == null || req.email().isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Informe o e-mail de acesso do profissional.");
        }

        if (req.senha() == null || req.senha().length() < 6) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Informe uma senha com pelo menos 6 caracteres.");
        }

        String emailLimpo = req.email().trim().toLowerCase();
        if (profissionalRepository.existsByEmailIgnoreCase(emailLimpo)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body("Já existe um profissional cadastrado com este e-mail.");
        }

        String roleLimpa = (req.role() == null || req.role().isBlank())
                ? "BARBEIRO"
                : req.role().trim().toUpperCase();
        if (!ROLES_VALIDAS.contains(roleLimpa)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body("Perfil inválido. Use ADMIN ou BARBEIRO.");
        }

        Profissional profissional = new Profissional();
        profissional.setNome(req.nome().trim());
        profissional.setEspecialidade(req.especialidade() != null ? req.especialidade().trim() : null);
        profissional.setEmail(emailLimpo);
        profissional.setSenhaHash(passwordEncoder.encode(req.senha()));
        profissional.setRole(roleLimpa);
        profissional.setAtivo(true);

        Profissional salvo = profissionalRepository.save(profissional);
        return ResponseEntity.status(HttpStatus.CREATED).body(salvo);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<Profissional> alternarStatus(@PathVariable Long id) {
        return profissionalRepository.findById(id).map(prof -> {
            prof.setAtivo(!prof.isAtivo());
            return ResponseEntity.ok(profissionalRepository.save(prof));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluirProfissional(@PathVariable Long id) {
        if (profissionalRepository.existsById(id)) {
            profissionalRepository.deleteById(id);
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }
}