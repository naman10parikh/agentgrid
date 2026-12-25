/**
 * BudgetAlert: shows the warning toast that Settings > Cost Budget promises.
 * Renders nothing. It warns once each time the session cost passes the budget.
 */

import { useEffect, useRef } from "react";
import { showToast } from "./Toast";

const CHECK_INTERVAL_MS = 2000;

export function BudgetAlert() {
  // The budget already warned about, so one overrun gives one toast and a new budget can warn again
  const warnedBudgetRef = useRef<number | null>(null);

  useEffect(() => {
    async function check() {
      // The toast goes away by itself: keep the warning until someone can see it
      if (document.hidden) return;
      try {
        const total = await window.api?.cost?.getTotal();
        const budget = await window.api?.cost?.getBudget();
        if (!total || !budget) return;
        if (total.costUsd <= budget) {
          warnedBudgetRef.current = null;
        } else if (warnedBudgetRef.current !== budget) {
          warnedBudgetRef.current = budget;
          showToast(
            "warning",
            `Session cost is about $${total.costUsd.toFixed(2)}, over your $${budget} budget`,
            10_000,
          );
        }
      } catch {
        // IPC not available (mock mode)
      }
    }

    check();
    const id = setInterval(check, CHECK_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return null;
}
