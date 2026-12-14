package lk.uniwork.task;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import java.util.*;
@RestController @Validated
public class CommitmentEvidenceController {
 private final CommitmentEvidenceService service;
 public CommitmentEvidenceController(CommitmentEvidenceService service){this.service=service;}
 @GetMapping("/api/v1/applications/{id}/withdrawals") public List<Map<String,Object>> withdrawals(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return service.withdrawals(jwt.getSubject(),id);}
 @GetMapping("/api/v1/tasks/{id}/evidence") public CommitmentEvidenceService.Evidence view(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return service.participantEvidence(jwt.getSubject(),id);}
 @PostMapping("/api/v1/tasks/{id}/evidence/statements") public void statement(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody CommitmentEvidenceService.Statement request){service.statement(jwt.getSubject(),id,request);}
 @PostMapping("/api/v1/poster/tasks/{id}/completion-confirmation") public void completion(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody CommitmentEvidenceService.Completion request){service.completion(jwt.getSubject(),id,request);}
 @GetMapping("/api/v1/poster/tasks/{id}/republication") public CommitmentEvidenceService.Republication republication(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return service.republication(jwt.getSubject(),id);}
 @PostMapping("/api/v1/poster/tasks/{id}/republish") public TaskResponse republish(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody TaskRequest request){return service.republish(jwt.getSubject(),id,request);}
 @GetMapping("/api/v1/admin/commitment-reviews") public List<Map<String,Object>> cases(@RequestParam(defaultValue="PENDING") String state,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page){return service.cases(state,page);}
 @PostMapping("/api/v1/admin/completion-disagreements/{id}/decisions") public void completionDecision(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody CommitmentEvidenceService.CompletionDecision request){service.reviewCompletion(jwt.getSubject(),id,request);}
 @GetMapping("/api/v1/admin/completion-disagreements") public List<Map<String,Object>> completions(@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page){return service.completionDisagreements(page);}
 @GetMapping("/api/v1/admin/commitment-reviews/{id}") public CommitmentEvidenceService.Evidence adminView(@PathVariable UUID id){return service.evidence(id);}
 @PostMapping("/api/v1/admin/commitment-reviews/{id}/decisions") public void decide(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody CommitmentEvidenceService.Decision request){service.decide(jwt.getSubject(),id,request);}
}
