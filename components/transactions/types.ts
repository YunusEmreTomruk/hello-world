import type { Transaction, TransactionItem } from '@/types/database';

export type TransactionItemWithProduct = TransactionItem & {
  products: { name: string; image_url: string | null } | null;
};

export type TransactionWithItems = Transaction & {
  machines: { name: string } | null;
  transaction_items: TransactionItemWithProduct[];
};
