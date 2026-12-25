import { CaseView } from '@/features/disputes/case-view';

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  return <CaseView id={(await params).id} />;
}
