import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="card max-w-sm p-8 text-center">
        <p className="text-5xl font-extrabold text-primary">404</p>
        <h1 className="h2 mt-3">Page not found</h1>
        <Link href="/" className="btn btn-primary mt-5">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
