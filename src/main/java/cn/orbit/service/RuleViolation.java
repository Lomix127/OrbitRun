package cn.orbit.service;

public class RuleViolation extends RuntimeException {
    public final int status;
    public RuleViolation(int status, String message) {
        super(message);
        this.status = status;
    }
}
