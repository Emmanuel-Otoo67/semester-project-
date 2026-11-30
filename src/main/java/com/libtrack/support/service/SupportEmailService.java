package com.libtrack.support.service;

import com.libtrack.support.api.SupportRequest;

public interface SupportEmailService {
    void send(SupportRequest request);
}
