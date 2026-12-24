'use client';
import { useParams } from 'next/navigation';
import { CommissionView } from '@/features/commissions/detail/commission-view';

export default function CommissionPage() {
  const { id } = useParams<{ id: string }>();
  return <CommissionView id={id} />;
}
