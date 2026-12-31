export interface SimplifiedTransfer {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
}

/**
 * Simplifies group debts to the fewest direct transfers.
 * Positive net balance = creditor (is owed money); negative = debtor (owes money).
 */
export class DebtSimplifier {
  simplify(netBalances: ReadonlyMap<string, number>): SimplifiedTransfer[] {
    const creditors: Array<{ userId: string; amount: number }> = [];
    const debtors: Array<{ userId: string; amount: number }> = [];

    for (const [userId, balance] of netBalances.entries()) {
      if (balance > 0) creditors.push({ userId, amount: balance });
      else if (balance < 0) debtors.push({ userId, amount: -balance });
    }

    const transfers: SimplifiedTransfer[] = [];

    while (creditors.length > 0 && debtors.length > 0) {
      creditors.sort((a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId));
      debtors.sort((a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId));

      const creditor = creditors[0];
      const debtor = debtors[0];
      const transferMinor = Math.min(creditor.amount, debtor.amount);

      transfers.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amountMinor: transferMinor,
      });

      creditor.amount -= transferMinor;
      debtor.amount -= transferMinor;

      if (creditor.amount === 0) creditors.shift();
      if (debtor.amount === 0) debtors.shift();
    }

    return transfers;
  }
}
