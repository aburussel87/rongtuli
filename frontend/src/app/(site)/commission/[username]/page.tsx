'use client';
import { useParams } from 'next/navigation';
import { CommissionRequestForm } from '@/features/commissions/request/commission-request-form';

export default function CommissionRequestPage() {
  const { username } = useParams<{ username: string }>();
  return <CommissionRequestForm username={username} />;
}
