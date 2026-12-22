package com.domjonnys.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;

@Service
public class TokenService {

    public record TokenPayload(Long profissionalId, String role, long expEpochSec) {}

    private final byte[] secretKey;

    public TokenService(
            @Value("${app.auth.secret:dom-jonnys-troque-essa-chave-em-producao}") String secret) {
        this.secretKey = secret.getBytes(StandardCharsets.UTF_8);
    }

    public String gerarToken(Long profissionalId, String role) {
        long exp = Instant.now().plusSeconds(60L * 60L * 24L).getEpochSecond(); // 24h
        String data = profissionalId + ":" + role + ":" + exp;
        String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(data.getBytes(StandardCharsets.UTF_8));
        String sig = assinar(payloadB64);
        return payloadB64 + "." + sig;
    }

    public TokenPayload validarToken(String token) {
        if (token == null || !token.contains(".")) return null;
        String[] parts = token.split("\\.", 2);
        String payloadB64 = parts[0];
        String sig = parts[1];

        String esperado = assinar(payloadB64);
        if (!MessageDigest.isEqual(
                sig.getBytes(StandardCharsets.UTF_8),
                esperado.getBytes(StandardCharsets.UTF_8))) {
            return null;
        }

        try {
            String decoded = new String(Base64.getUrlDecoder().decode(payloadB64), StandardCharsets.UTF_8);
            String[] fields = decoded.split(":");
            if (fields.length != 3) return null;

            Long id = Long.parseLong(fields[0]);
            String role = fields[1];
            long exp = Long.parseLong(fields[2]);

            if (Instant.now().getEpochSecond() > exp) return null;
            return new TokenPayload(id, role, exp);
        } catch (Exception ex) {
            return null;
        }
    }

    private String assinar(String payloadB64) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secretKey, "HmacSHA256"));
            byte[] raw = mac.doFinal(payloadB64.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (Exception ex) {
            throw new IllegalStateException("Erro ao assinar token", ex);
        }
    }
}