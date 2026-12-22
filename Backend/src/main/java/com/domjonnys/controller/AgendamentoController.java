package com.domjonnys.controller;

import com.domjonnys.model.Agendamento;
import com.domjonnys.model.Profissional;
import com.domjonnys.repository.AgendamentoRepository;
import com.domjonnys.repository.ProfissionalRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@RestController
@RequestMapping("/api/agendamentos")
public class AgendamentoController {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");
    private static final LocalTime HORARIO_ABERTURA = LocalTime.of(9, 0);
    private static final LocalTime HORARIO_FECHAMENTO = LocalTime.of(19, 0);

    private static final Set<LocalDate> FERIADOS = Set.of(
            LocalDate.of(2026, 1, 1),   // Confraternização Universal
            LocalDate.of(2026, 4, 21),  // Tiradentes
            LocalDate.of(2026, 5, 1),   // Dia do Trabalhador
            LocalDate.of(2026, 9, 7),   // Independência do Brasil
            LocalDate.of(2026, 10, 12), // Nossa Senhora Aparecida
            LocalDate.of(2026, 11, 2),  // Finados
            LocalDate.of(2026, 11, 15), // Proclamação da República
            LocalDate.of(2026, 11, 20), // Dia Nacional de Zumbi e da Consciência Negra
            LocalDate.of(2026, 12, 25), // Natal
            LocalDate.of(2027, 1, 1),   // Confraternização Universal
            LocalDate.of(2027, 4, 21),  // Tiradentes
            LocalDate.of(2027, 5, 1),   // Dia do Trabalhador
            LocalDate.of(2027, 9, 7),   // Independência do Brasil
            LocalDate.of(2027, 10, 12), // Nossa Senhora Aparecida
            LocalDate.of(2027, 11, 2),  // Finados
            LocalDate.of(2027, 11, 15), // Proclamação da República
            LocalDate.of(2027, 11, 20), // Dia Nacional de Zumbi e da Consciência Negra
            LocalDate.of(2027, 12, 25)  // Natal
    );

    private final AgendamentoRepository agendamentoRepository;
    private final ProfissionalRepository profissionalRepository;

    public AgendamentoController(
            AgendamentoRepository agendamentoRepository,
            ProfissionalRepository profissionalRepository) {
        this.agendamentoRepository = agendamentoRepository;
        this.profissionalRepository = profissionalRepository;
    }

    @PostMapping
    public ResponseEntity<?> criarAgendamento(@RequestBody Agendamento agendamento) {
        if (agendamento.getData() == null || agendamento.getHorario() == null || agendamento.getHorario().isBlank()) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Informe data e horário para o agendamento.");
        }

        if (agendamento.getData().getDayOfWeek() == DayOfWeek.SUNDAY || FERIADOS.contains(agendamento.getData())) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Não há atendimento aos domingos e feriados. Funcionamento: seg. a sáb., das 09:00 às 19:00.");
        }

        final LocalTime horarioSolicitado;
        try {
            horarioSolicitado = LocalTime.parse(agendamento.getHorario().trim());
        } catch (DateTimeParseException ex) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Formato de horário inválido.");
        }

        LocalDateTime agoraBR = LocalDateTime.now(ZONE_BR);
        LocalDateTime dataHoraSolicitada = LocalDateTime.of(agendamento.getData(), horarioSolicitado);
        if (!dataHoraSolicitada.isAfter(agoraBR)) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Não é permitido agendar em data ou horário que já passou.");
        }

        if (horarioSolicitado.isBefore(HORARIO_ABERTURA) || horarioSolicitado.isAfter(HORARIO_FECHAMENTO)) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("O estabelecimento funciona de segunda a sábado, das 09:00 às 19:00.");
        }

        int minuto = horarioSolicitado.getMinute();
        if ((minuto != 0 && minuto != 30) || horarioSolicitado.getSecond() != 0) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Os agendamentos só podem ser feitos em intervalos de 30 em 30 minutos (ex: 09:00, 09:30).");
        }

        String horarioLimpo = String.format("%02d:%02d", horarioSolicitado.getHour(), minuto);

        List<Profissional> ativos = profissionalRepository.findByAtivoTrueOrderByNomeAsc();
        if (!ativos.isEmpty() && agendamento.getProfissionalId() == null) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Selecione um profissional para realizar o agendamento.");
        }

        if (agendamento.getProfissionalId() != null) {
            Optional<Profissional> profOpt = profissionalRepository.findById(agendamento.getProfissionalId());
            if (profOpt.isEmpty() || !profOpt.get().isAtivo()) {
                return ResponseEntity
                        .status(HttpStatus.BAD_REQUEST)
                        .body("Profissional inválido ou inativo.");
            }

            if (agendamentoRepository.existsByProfissionalIdAndDataAndHorario(
                    agendamento.getProfissionalId(), agendamento.getData(), horarioLimpo)) {
                return ResponseEntity
                        .status(HttpStatus.CONFLICT)
                        .body("Este profissional já possui um agendamento nesta data e horário.");
            }

            agendamento.setProfissionalNome(profOpt.get().getNome());
        } else {
            if (agendamentoRepository.existsByDataAndHorario(agendamento.getData(), horarioLimpo)) {
                return ResponseEntity
                        .status(HttpStatus.CONFLICT)
                        .body("Já existe um agendamento para esta data e horário.");
            }
        }

        agendamento.setHorario(horarioLimpo);

        if (agendamento.getStatus() == null || agendamento.getStatus().isBlank()) {
            agendamento.setStatus("PENDENTE");
        }

        try {
            Agendamento novoAgendamento = agendamentoRepository.save(agendamento);
            return ResponseEntity.status(HttpStatus.CREATED).body(novoAgendamento);
        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body("Este horário já está reservado para esta data.");
        }
    }

    @GetMapping
    public ResponseEntity<List<Agendamento>> listarAgendamentos() {
        List<Agendamento> agendamentos = agendamentoRepository.findAll();
        return ResponseEntity.ok(agendamentos);
    }

    @GetMapping("/cliente")
    public ResponseEntity<List<Agendamento>> listarAgendamentosPorCliente(@RequestParam String termo) {
        String termoLimpo = termo == null ? "" : termo.trim().toLowerCase();
        if (termoLimpo.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }

        List<Agendamento> filtrados = agendamentoRepository.findAll().stream()
                .filter(a -> a.getClienteInfo() != null &&
                             a.getClienteInfo().toLowerCase().contains(termoLimpo))
                .toList();

        return ResponseEntity.ok(filtrados);
    }

    @PutMapping("/{id}/confirmar")
    public ResponseEntity<Agendamento> confirmarAgendamento(@PathVariable Long id) {
        return agendamentoRepository.findById(id).map(agendamento -> {
            agendamento.setStatus("CONFIRMADO");
            Agendamento atualizado = agendamentoRepository.save(agendamento);
            return ResponseEntity.ok(atualizado);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> apagarAgendamento(@PathVariable Long id) {
        if (agendamentoRepository.existsById(id)) {
            agendamentoRepository.deleteById(id);
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }
}