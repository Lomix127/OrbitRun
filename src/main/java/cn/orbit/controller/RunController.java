package cn.orbit.controller;

import cn.orbit.model.Game.*;
import cn.orbit.service.*;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping("/api")
public class RunController {
    public record Reply(int code, String message, Object data) {
        static Reply success(Object data) { return new Reply(0, "success", data); }
    }

    private final RunService service;
    public RunController(RunService service) { this.service = service; }

    @PostMapping("/runs")
    public Reply start(@RequestBody Start input) { return Reply.success(service.start(input)); }

    @PostMapping("/runs/coop")
    public Reply startCoop(@RequestBody Start input) { return Reply.success(service.start(input, true)); }

    @PostMapping("/runs/{runId}/finish")
    public Reply finish(@PathVariable long runId, @RequestBody Finish input) {
        return Reply.success(service.finish(runId, input));
    }

    @PutMapping("/settings")
    public Reply save(@RequestBody Settings input) { return Reply.success(service.save(input)); }

    @ExceptionHandler(RuleViolation.class)
    public ResponseEntity<Reply> invalid(RuleViolation ex) {
        int code = ex.status == 404 ? 3004 : ex.status == 409 ? 3009 : 1001;
        return ResponseEntity.status(ex.status).body(new Reply(code, ex.getMessage(), null));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<Reply> badJson() {
        return ResponseEntity.badRequest().body(new Reply(1001, "请求参数格式不正确", null));
    }
}
