import { useEffect, useState } from 'react';

function App() {
  const [status, setStatus] = useState('Checking API connection...');

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth(): Promise<void> {
      try {
        const response = await fetch('/api/health', { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`API returned ${response.status}`);
        }
        const data: unknown = await response.json();
        if (typeof data !== 'object' || data === null || !('status' in data) || data.status !== 'ok') {
          throw new Error('Unexpected API response');
        }
        setStatus('API connected');
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('API health check failed:', error);
          setStatus('API unavailable. Make sure the backend is running on port 3003.');
        }
      }
    }

    void checkHealth();
    return () => controller.abort();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-24 text-slate-100">
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold tracking-widest text-teal-300">NEXTWAY</p>
        <h1 className="mt-4 text-4xl font-semibold">Application foundation</h1>
        <p className="mt-4 text-lg text-slate-300">
          The modular monolith is ready for approved product features.
        </p>
        <p role="status" className="mt-8 rounded-lg border border-slate-700 bg-slate-900 p-4 text-sm">
          {status}
        </p>
      </div>
    </main>
  );
}

export default App;
