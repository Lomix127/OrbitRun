package cn.orbit.controller;

import cn.orbit.service.*;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

@Controller
public class PageController {
    private final RunService service;

    public PageController(RunService service) { this.service = service; }

    @GetMapping("/")
    public String menu(Model model) {
        model.addAttribute("levels", service.levels());
        return "index";
    }

    @GetMapping("/game/{levelId}")
    public String game(@PathVariable int levelId, @RequestParam(defaultValue = "false") boolean coop, Model model) {
        model.addAttribute("coop", coop);
        model.addAttribute("level", service.level(levelId));
        model.addAttribute("settings", service.settings());
        model.addAttribute("nextId", service.levels().stream()
                .filter(l -> l.id() > levelId).map(l -> l.id()).findFirst().orElse(null));
        return "game";
    }

    @GetMapping("/settings")
    public String settings(Model model) {
        model.addAttribute("settings", service.settings());
        return "settings";
    }

    @GetMapping("/records")
    public String records(Model model) {
        model.addAttribute("records", service.history());
        return "records";
    }

    @ExceptionHandler(RuleViolation.class)
    public String unavailable() { return "redirect:/"; }
}
