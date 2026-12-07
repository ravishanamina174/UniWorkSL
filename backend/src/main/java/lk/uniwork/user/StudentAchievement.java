package lk.uniwork.user;

public record StudentAchievement(long completedTasks, String achievement) {
    public static String level(long count) {
        if (count >= 50) return "Top Contributor";
        if (count >= 30) return "Platinum";
        if (count >= 20) return "Gold";
        if (count >= 15) return "Silver";
        if (count >= 10) return "Bronze";
        if (count >= 3) return "Starter";
        return "New Member";
    }
}
