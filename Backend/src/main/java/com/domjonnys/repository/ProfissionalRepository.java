package com.domjonnys.repository;

import com.domjonnys.model.Profissional;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProfissionalRepository extends JpaRepository<Profissional, Long> {
    List<Profissional> findByAtivoTrueOrderByNomeAsc();
    List<Profissional> findAllByOrderByNomeAsc();
}