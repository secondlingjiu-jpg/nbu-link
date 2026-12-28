export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startDailyAdvisorScheduler } = await import("@/lib/advisorScheduler");
    startDailyAdvisorScheduler();
  }
}
