import { getDb } from "@/lib/db/client";
import { isAdvisorSyncDue, syncAdvisorsFromNbu } from "@/lib/advisorSync";
import { runDailyMaintenance } from "@/lib/maintenance";

const globalScheduler = globalThis as unknown as {
  nbuAdvisorSchedulerStarted?: boolean;
};

const CHECK_INTERVAL_MS = 60 * 60 * 1000;

export function startDailyAdvisorScheduler(): void {
  if (globalScheduler.nbuAdvisorSchedulerStarted) return;
  globalScheduler.nbuAdvisorSchedulerStarted = true;

  const runIfDue = () => {
    try {
      const db = getDb();
      runDailyMaintenance(db);
      if (isAdvisorSyncDue(db)) {
        void syncAdvisorsFromNbu(db).catch((err) => {
          console.error("[AdvisorScheduler] Daily sync failed:", err);
        });
      }
    } catch (err) {
      console.error("[AdvisorScheduler] Check failed:", err);
    }
  };

  // Warmup delay after server start, then check hourly whether 24h has elapsed
  const startupTimer = setTimeout(runIfDue, 4000);
  startupTimer.unref?.();

  const periodicTimer = setInterval(runIfDue, CHECK_INTERVAL_MS);
  periodicTimer.unref?.();
}
