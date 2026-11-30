package com.libtrack.support.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

@ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
public class SupportDeliveryException extends RuntimeException {
    public SupportDeliveryException() { super("Support email could not be delivered. Please try again later."); }
}
