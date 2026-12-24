import { RequireLogin } from '@/features/auth/require-login';
import { OrderList } from '@/features/orders/order-list';

export default function OrdersPage() {
  return (
    <RequireLogin>
      <OrderList />
    </RequireLogin>
  );
}
