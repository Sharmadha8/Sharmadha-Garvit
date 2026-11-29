// TEMPORARY (tech demo only): example matches for the Matches tab.
// They show only while the signed-in user has no real matches, are labelled "Example",
// and have no working buttons. Nothing here is saved to Firestore.
// Before going live: set SHOW_PLACEHOLDER_MATCHES to false (or delete this file and its use
// in components/exchange/MatchesList.jsx).
export const SHOW_PLACEHOLDER_MATCHES = true

export function placeholderMatches(myOrg) {
  const me = myOrg || 'Your organisation'
  return [
    { id: 'example-1', item: 'learning_kits', quantity: 8, status: 'pending', spareOrg: 'Demo: Harbour Library', needOrg: me },
    { id: 'example-2', item: 'uniforms', quantity: 20, status: 'transferred', replacedPurchase: true, spareOrg: 'Demo: Coastline Secondary', needOrg: me },
    { id: 'example-3', item: 'books', quantity: 15, status: 'transferred', replacedPurchase: false, spareOrg: me, needOrg: 'Demo: Riverside Primary' },
    { id: 'example-4', item: 'desks', quantity: 5, status: 'cancelled', spareOrg: 'Demo: Hilltop Community Group', needOrg: me },
  ]
}
