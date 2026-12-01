package com.libtrack.dashboard.api;

import java.time.LocalDate;

public record DailyCirculation(LocalDate date, long checkouts, long returns) {}
