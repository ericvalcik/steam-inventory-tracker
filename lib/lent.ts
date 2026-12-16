// Items lent to a friend: still owned, but missing from the Steam inventory.
// The snapshot cron keeps recording them and the UI tags them.
//
// Keyed by the assetid the item had in our inventory, which is what its buy
// price and history hang off. Steam assigns a new assetid on every trade, so a
// returned item shows up as a new asset: remove its entry here at that point,
// or it will be counted twice.
export const LENT_ASSET_IDS: string[] = [
  "49408138531", // ★ Butterfly Knife | Autotronic (Battle-Scarred)
  "49622523967", // ★ Sport Gloves | Slingshot (Battle-Scarred)
];
