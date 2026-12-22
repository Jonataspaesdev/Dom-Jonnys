package com.domjonnys.repository;

import com.domjonnys.model.Profissional;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProfissionalRepository extends JpaRepository<Profissional, Long> {
    List<Profissional> findByAtivoTrueOrderByNomeAsc();
    List<Profissional> findAllByOrderByNomeAsc();
    Optional<Profissional> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByRole(String role);
}