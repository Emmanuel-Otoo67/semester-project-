package com.libtrack.support.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.libtrack.support.api.SupportRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLParameters;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.Authenticator;
import java.net.CookieHandler;
import java.net.ProxySelector;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandler;
import java.net.http.HttpResponse.PushPromiseHandler;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executor;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.SSLSession;

import static org.junit.jupiter.api.Assertions.*;

class ResendSupportEmailServiceTest {
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void marksConfiguredConstructorForSpringInjection() {
        var constructor = java.util.Arrays.stream(ResendSupportEmailService.class.getConstructors())
                .filter(candidate -> candidate.isAnnotationPresent(Autowired.class))
                .findFirst();
        assertTrue(constructor.isPresent(), "Spring must select the configuration constructor when multiple constructors exist.");
        assertEquals(3, constructor.orElseThrow().getParameterCount());
    }

    @Test
    void sendsPlainTextToFixedRecipientWithReplyToAndApiAuthorization() throws Exception {
        CapturingHttpClient http = new CapturingHttpClient(200);
        var service = new ResendSupportEmailService(http, mapper, "re_test_secret", "LibTrack <verified@example.com>");

        service.send(new SupportRequest("Ama Mensah", "ama@example.com", "Need a book", "Please help", ""));

        HttpRequest sentRequest = http.request;
        JsonNode sent = mapper.readTree(readBody(sentRequest));
        assertEquals("Bearer re_test_secret", sentRequest.headers().firstValue("Authorization").orElseThrow());
        assertEquals("https://api.resend.com/emails", sentRequest.uri().toString());
        assertEquals("otooprof@gmail.com", sent.path("to").get(0).asText());
        assertEquals("ama@example.com", sent.path("reply_to").asText());
        assertEquals("LibTrack <verified@example.com>", sent.path("from").asText());
        assertEquals("LibTrack support: Need a book", sent.path("subject").asText());
        assertTrue(sent.has("text"));
        assertFalse(sent.has("html"));
        assertTrue(sent.path("text").asText().contains("Please help"));
    }

    @Test
    void hidesProviderFailureBehindRetryableException() {
        var service = new ResendSupportEmailService(new CapturingHttpClient(500), mapper,
                "re_test_secret", "LibTrack <verified@example.com>");
        SupportDeliveryException thrown = assertThrows(SupportDeliveryException.class,
                () -> service.send(new SupportRequest("Ama", "ama@example.com", "Need a book", "Please help", "")));
        assertEquals("Support email could not be delivered. Please try again later.", thrown.getMessage());
    }

    @Test
    void refusesToClaimDeliveryWhenConfigurationIsMissing() {
        CapturingHttpClient http = new CapturingHttpClient(200);
        var service = new ResendSupportEmailService(http, mapper, "", "");
        assertThrows(SupportDeliveryException.class,
                () -> service.send(new SupportRequest("Ama", "ama@example.com", "Help", "Please", "")));
        assertNull(http.request);
    }

    private static String readBody(HttpRequest request) throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        CountDownLatch complete = new CountDownLatch(1);
        request.bodyPublisher().orElseThrow().subscribe(new Flow.Subscriber<>() {
            @Override public void onSubscribe(Flow.Subscription subscription) { subscription.request(Long.MAX_VALUE); }
            @Override public void onNext(ByteBuffer item) { byte[] chunk = new byte[item.remaining()]; item.get(chunk); bytes.write(chunk, 0, chunk.length); }
            @Override public void onError(Throwable throwable) { complete.countDown(); }
            @Override public void onComplete() { complete.countDown(); }
        });
        assertTrue(complete.await(2, TimeUnit.SECONDS));
        return bytes.toString(StandardCharsets.UTF_8);
    }

    private static final class CapturingHttpClient extends HttpClient {
        private final int responseStatus;
        private HttpRequest request;
        private CapturingHttpClient(int responseStatus) { this.responseStatus = responseStatus; }
        @Override public Optional<CookieHandler> cookieHandler() { return Optional.empty(); }
        @Override public Optional<Duration> connectTimeout() { return Optional.empty(); }
        @Override public Redirect followRedirects() { return Redirect.NEVER; }
        @Override public Optional<ProxySelector> proxy() { return Optional.empty(); }
        @Override public SSLContext sslContext() { return null; }
        @Override public SSLParameters sslParameters() { return new SSLParameters(); }
        @Override public Optional<Authenticator> authenticator() { return Optional.empty(); }
        @Override public Version version() { return Version.HTTP_1_1; }
        @Override public Optional<Executor> executor() { return Optional.empty(); }
        @Override public <T> HttpResponse<T> send(HttpRequest request, BodyHandler<T> handler) throws IOException {
            this.request = request;
            return new CapturedResponse<>(responseStatus, request);
        }
        @Override public <T> CompletableFuture<HttpResponse<T>> sendAsync(HttpRequest request, BodyHandler<T> handler) {
            this.request = request;
            return CompletableFuture.completedFuture(new CapturedResponse<>(responseStatus, request));
        }
        @Override public <T> CompletableFuture<HttpResponse<T>> sendAsync(HttpRequest request, BodyHandler<T> handler, PushPromiseHandler<T> pushPromiseHandler) {
            this.request = request;
            return CompletableFuture.completedFuture(new CapturedResponse<>(responseStatus, request));
        }
    }

    private record CapturedResponse<T>(int statusCode, HttpRequest request) implements HttpResponse<T> {
        @Override public Optional<HttpResponse<T>> previousResponse() { return Optional.empty(); }
        @Override public java.net.http.HttpHeaders headers() { return java.net.http.HttpHeaders.of(java.util.Map.of(), (name, value) -> true); }
        @Override public T body() { return null; }
        @Override public Optional<SSLSession> sslSession() { return Optional.empty(); }
        @Override public URI uri() { return request.uri(); }
        @Override public HttpClient.Version version() { return HttpClient.Version.HTTP_1_1; }
    }
}
