package com.libtrack.support.api;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;

public record SupportRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(max = 160) @Pattern(regexp = "^[^\\r\\n]*$", message = "Subject must be a single line.") String subject,
        @NotBlank @Size(max = 5000) String message,
        @Size(max = 2000) String website) {}
