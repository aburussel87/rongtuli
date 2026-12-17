import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="card max-w-md p-8 text-center">
        <p className="text-6xl font-extrabold tracking-tight text-primary">404</p>
        <h1 className="h2 mt-3">We couldn't find that page</h1>
        <p className="mt-2 text-sm text-muted">It may have been moved, unpublished or never existed.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/" className="btn btn-primary">
            Go to feed
          </Link>
          <Link href="/explore" className="btn btn-soft">
            Explore art
          </Link>
        </div>
      </div>
    </div>
  );
}
