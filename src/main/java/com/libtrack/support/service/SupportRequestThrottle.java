package com.libtrack.support.service;

import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class SupportRequestThrottle {
    private static final int MAX_REQUESTS = 3;
    private static final int MAX_CLIENTS = 10_000;
    private static final Duration WINDOW = Duration.ofMinutes(15);
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    private final Clock clock;

    public SupportRequestThrottle() { this(Clock.systemUTC()); }
    SupportRequestThrottle(Clock clock) { this.clock = clock; }

    public boolean allow(String client) {
        Instant now = clock.instant();
        if (windows.size() >= MAX_CLIENTS) {
            windows.entrySet().removeIf(entry -> entry.getValue().started.plus(WINDOW).isBefore(now));
            if (windows.size() >= MAX_CLIENTS && !windows.containsKey(client)) return false;
        }
        AtomicInteger allowed = new AtomicInteger();
        windows.compute(client, (key, current) -> {
            if (current == null || current.started.plus(WINDOW).isBefore(now)) current = new Window(now, 0);
            if (current.count < MAX_REQUESTS) allowed.set(1);
            return new Window(current.started, current.count + 1);
        });
        return allowed.get() == 1;
    }

    private record Window(Instant started, int count) {}
}
