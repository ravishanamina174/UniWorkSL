package lk.uniwork.reliability;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CaupTest {
    final Caup model=new Caup(24,3);
    final Instant now=Instant.EPOCH;
    Caup.Facts cancel(String finding,long seconds,String stage) {
        return new Caup.Facts(now.plusSeconds(seconds),now,stage,finding,UUID.randomUUID(),false,null,null,null);
    }
    @Test void scenariosAndCorrection() {
        assertEquals(new Caup.Result(75,90,15,"RANGE"),model.calculate(8,0,2,0));
        assertEquals(new Caup.Result(75,75,0,"ESTABLISHED"),model.calculate(8,2,0,2));
        assertEquals(81.818181818,model.calculate(8,1,0,2).low(),1e-8);
        assertEquals(90,model.calculate(8,0,0,0).high());
        assertEquals("BUILDING",model.calculate(0,0,0,0).status());
        assertEquals("BUILDING",model.calculate(2,0,10,0).status());
        assertEquals("ESTABLISHED",model.calculate(1,1,0,2).status());
    }
    @Test void timingAndBothRoles() {
        for(String role:new String[]{"TASK_POSTER","STUDENT"}) {
            assertEquals(1,model.classify(role,cancel(role,86400,"ACCEPTED")).f());
            assertEquals(.5,model.classify(role,cancel(role,86401,"ACCEPTED")).f());
            assertEquals(1,model.classify(role,cancel("SHARED",90000,"STARTED")).f());
            assertEquals(.5,model.classify(role,cancel("INSUFFICIENT_EVIDENCE",90000,"ACCEPTED")).u());
            assertEquals(0,model.classify(role,cancel("EXTERNAL",0,"STARTED")).f());
            assertEquals("MISSING_CONTEXT",model.classify(role,cancel(role,0,null)).reason());
        }
        assertEquals("OTHER_PARTY",model.classify("TASK_POSTER",cancel("STUDENT",0,"STARTED")).reason());
    }
    @Test void completionNeedsConfirmation() {
        for(String response:new String[]{null,"DISAGREED","CONFIRMED"}) {
            var facts=new Caup.Facts(null,null,null,null,null,true,response,null,null);
            assertEquals("CONFIRMED".equals(response)?1:0,model.classify("STUDENT",facts).s());
        }
        assertEquals(1,model.classify("STUDENT",new Caup.Facts(null,null,null,null,null,true,"DISAGREED","CONFIRMED",UUID.randomUUID())).s());
    }
}
