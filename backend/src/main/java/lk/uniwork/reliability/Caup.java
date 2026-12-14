package lk.uniwork.reliability;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

public record Caup(int hours, int minimum) {
    // Changes to these parameters require a model version bump and reconciliation.
    private static final double ALPHA = 1.0, BETA = 1.0;
    private static final double EARLY = 0.5, LATE = 1.0, AFTER_START = 1.0;

    public Caup {
        if(hours < 1 || minimum < 1) throw new IllegalArgumentException("Invalid reliability parameters");
    }
    public String version() { return "CAUP-RM/1.0-"+hours+"h-min"+minimum; }
    public record Contribution(String reason,double s,double f,double u,UUID source) {}
    public record Result(double low,double high,double uncertainty,String status) {}
    public Result calculate(double s,double f,double u,int attributable) {
        double numerator = 100 * (s + ALPHA);
        double denominator = s + f + ALPHA + BETA;
        double low = numerator / (denominator + u);
        double high = numerator / denominator;
        return new Result(low,high,high-low,s+attributable<minimum?"BUILDING":u>0?"RANGE":"ESTABLISHED");
    }
    public record Facts(Instant scheduled, Instant cancelled, String stage, String responsibility,
                        UUID decision, boolean reported, String response, String resolution, UUID review) {}
    public Contribution classify(String role,Facts x) {
        if(x.cancelled()==null) {
            if(!x.reported()) return new Contribution("UNCONFIRMED",0,0,0,null);
            boolean confirmed="CONFIRMED".equals(x.review()==null?x.response():x.resolution());
            String reason=confirmed?(x.review()==null?"MUTUAL_COMPLETION":"RESOLVED_COMPLETION"):
                    x.response()==null?"STUDENT_REPORTED":"DISPUTED";
            return new Contribution(reason,confirmed?1:0,0,0,x.review());
        }
        UUID source=x.decision();
        String finding=source==null?"UNRESOLVED":x.responsibility();
        if("EXTERNAL".equals(finding)) return new Contribution("EXTERNAL",0,0,0,source);
        boolean assigned=role.equals(finding)||"SHARED".equals(finding);
        if(!assigned && ("TASK_POSTER".equals(finding)||"STUDENT".equals(finding)))
            return new Contribution("OTHER_PARTY",0,0,0,source);
        boolean started="STARTED".equals(x.stage())||"ONGOING".equals(x.stage());
        if(!started && (!"ACCEPTED".equals(x.stage())||x.scheduled()==null))
            return new Contribution("MISSING_CONTEXT",0,0,0,source);
        boolean early=!started && Duration.between(x.cancelled(),x.scheduled()).compareTo(Duration.ofHours(hours))>0;
        double weight = started ? AFTER_START : early ? EARLY : LATE;
        String timing=started?"AFTER_START":early?"EARLY":"LATE";
        return new Contribution((assigned?"ATTRIBUTABLE_":"UNRESOLVED_")+timing,0,assigned?weight:0,assigned?0:weight,source);
    }
}
