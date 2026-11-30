package com.libtrack.support.api;

import com.libtrack.support.service.SupportEmailService;
import com.libtrack.support.service.SupportRequestThrottle;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/public/support")
public class SupportController {
    private final SupportEmailService emailService;
    private final SupportRequestThrottle throttle;

    public SupportController(SupportEmailService emailService, SupportRequestThrottle throttle) {
        this.emailService = emailService;
        this.throttle = throttle;
    }

    @PostMapping
    public SupportReceipt submit(@Valid @RequestBody SupportRequest request, HttpServletRequest httpRequest) {
        if (request.website() != null && !request.website().isBlank()) return new SupportReceipt(true);
        if (!throttle.allow(httpRequest.getRemoteAddr())) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Please wait before sending another message.");
        emailService.send(request);
        return new SupportReceipt(true);
    }
}
