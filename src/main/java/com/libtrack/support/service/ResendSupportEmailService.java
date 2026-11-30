package com.libtrack.support.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.libtrack.support.api.SupportRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Service
public class ResendSupportEmailService implements SupportEmailService {
    private static final URI RESEND_ENDPOINT = URI.create("https://api.resend.com/emails");
    private static final String RECIPIENT = "otooprof@gmail.com";
    private final HttpClient http;
    private final ObjectMapper mapper;
    private final String apiKey;
    private final String from;

    @Autowired
    public ResendSupportEmailService(ObjectMapper mapper,
                                     @Value("${libtrack.support.resend-api-key:}") String apiKey,
                                     @Value("${libtrack.support.resend-from-email:}") String from) {
        this(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build(), mapper,
                apiKey, from);
    }

    ResendSupportEmailService(HttpClient http, ObjectMapper mapper, String apiKey, String from) {
        this.http = http;
        this.mapper = mapper;
        this.apiKey = apiKey;
        this.from = from;
    }

    @Override
    public void send(SupportRequest request) {
        if (apiKey == null || apiKey.isBlank() || from == null || from.isBlank()) throw new SupportDeliveryException();
        String text = "Name: " + request.name() + "\nReply email: " + request.email()
                + "\nSubject: " + request.subject() + "\n\n" + request.message();
        Map<String, Object> payload = Map.of(
                "from", from,
                "to", List.of(RECIPIENT),
                "reply_to", request.email(),
                "subject", "LibTrack support: " + request.subject(),
                "text", text);
        try {
            String json = mapper.writeValueAsString(payload);
            HttpRequest httpRequest = HttpRequest.newBuilder(RESEND_ENDPOINT)
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<Void> response = http.send(httpRequest, HttpResponse.BodyHandlers.discarding());
            if (response.statusCode() < 200 || response.statusCode() >= 300) throw new SupportDeliveryException();
        } catch (SupportDeliveryException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new SupportDeliveryException();
        }
    }
}
