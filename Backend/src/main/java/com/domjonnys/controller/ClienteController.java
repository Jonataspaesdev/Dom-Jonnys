package com.domjonnys.controller;

import com.domjonnys.model.Cliente;
import com.domjonnys.repository.ClienteRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/clientes")
@CrossOrigin(origins = "*")
public class ClienteController {

    private final ClienteRepository clienteRepository;
    private final PasswordEncoder passwordEncoder;

    public ClienteController(ClienteRepository clienteRepository, PasswordEncoder passwordEncoder) {
        this.clienteRepository = clienteRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/cadastrar")
    public ResponseEntity<?> cadastrarCliente(@RequestBody Cliente cliente) {
        if (cliente.getNome() == null || cliente.getNome().isBlank()
                || cliente.getTelefone() == null || cliente.getTelefone().isBlank()
                || cliente.getEmail() == null || cliente.getEmail().isBlank()
                || cliente.getSenha() == null || cliente.getSenha().isBlank()) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Preencha nome, telefone, e-mail e senha.");
        }

        String emailNormalizado = cliente.getEmail().trim().toLowerCase();

        if (clienteRepository.findByEmail(emailNormalizado).isPresent()) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body("Já existe um cliente cadastrado com este e-mail.");
        }

        Cliente novoCliente = new Cliente(
                cliente.getNome().trim(),
                cliente.getTelefone().trim(),
                emailNormalizado,
                passwordEncoder.encode(cliente.getSenha())
        );

        Cliente salvo = clienteRepository.save(novoCliente);
        return ResponseEntity.status(HttpStatus.CREATED).body(salvo);
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credenciais) {
        String email = credenciais.get("email");
        String senha = credenciais.get("senha");

        if (email == null || email.isBlank() || senha == null || senha.isBlank()) {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body("Informe e-mail e senha.");
        }

        Optional<Cliente> clienteOpt = clienteRepository.findByEmail(email.trim().toLowerCase());
        if (clienteOpt.isEmpty() || !passwordEncoder.matches(senha, clienteOpt.get().getSenha())) {
            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .body("E-mail ou senha inválidos.");
        }

        return ResponseEntity.ok(clienteOpt.get());
    }
}