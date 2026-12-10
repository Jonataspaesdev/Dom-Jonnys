package com.domjonnys.controller;

import com.domjonnys.model.Profissional;
import com.domjonnys.repository.ProfissionalRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/profissionais")
public class ProfissionalController {

    private final ProfissionalRepository profissionalRepository;

    public ProfissionalController(ProfissionalRepository profissionalRepository) {
        this.profissionalRepository = profissionalRepository;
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
    public ResponseEntity<?> criarProfissional(@RequestBody Profissional profissional) {

        if (profissional.getNome() == null || profissional.getNome().isBlank()) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Informe o nome do profissional.");
        }

        profissional.setNome(profissional.getNome().trim());

        if (profissional.getEspecialidade() != null) {
            profissional.setEspecialidade(profissional.getEspecialidade().trim());
        }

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