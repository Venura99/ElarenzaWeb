/**
 * What to add to a bill so that the shop still receives the bill in full.
 *
 * Payzy's commission comes out of the whole transaction, including the part
 * added to cover it. Charging the percentage *of the bill* therefore leaves
 * the shop short on every card order: on a Rs 1,000 bill at 9%, adding Rs 90
 * makes the customer pay Rs 1,090, Payzy takes 9% of that — Rs 98.10 — and
 * Rs 991.90 arrives. The shortfall grows with the order.
 *
 * Solving for the figure that nets the bill:
 *
 *   customer pays = bill / (1 - percent/100)
 *   fee           = customer pays - bill = bill x percent / (100 - percent)
 *
 * Rs 1,000 at 9% becomes Rs 1,099: Payzy takes Rs 98.91, and Rs 1,000.09
 * arrives. Rounded to whole rupees, the unit Payzy charges in.
 *
 * This lives apart from lib/settings so the checkout page can import it
 * without pulling the database layer into the browser bundle.
 */
export function calculatePayzyFee(amount: number, percent: number): number {
  // A rate of 100% or more has no solution — the fee would be infinite — and
  // a negative one is not a fee. Either is a misconfiguration, and adding
  // nothing is the safe reading of it.
  if (!Number.isFinite(percent) || percent <= 0 || percent >= 100) return 0;
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round((amount * percent) / (100 - percent));
}
