import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">ViralLens</h1>
        <p className="text-gray-600 mb-8">Document Intelligence Platform</p>
        <div className="space-x-4">
          <Link
            href="/signup"
            className="inline-block bg-primary-700 hover:bg-primary-800 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200"
          >
            Sign up
          </Link>
          <Link
            href="/login"
            className="inline-block bg-white hover:bg-gray-50 text-gray-900 font-semibold py-3 px-6 rounded-lg border border-gray-300 transition-colors duration-200"
          >
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
