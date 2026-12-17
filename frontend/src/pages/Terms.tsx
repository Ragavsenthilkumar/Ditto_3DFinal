export function Terms() {
  return (
    <div className="mx-auto max-w-4xl px-5 sm:px-8 py-14 sm:py-20 space-y-8">
      <div className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
          Legal
        </p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
          Terms of Service
        </h1>
        <p className="text-sm text-[#F5EBDD]/70">
          Clear terms for creating and exporting 3D models with Ditto3D Studio.
        </p>
      </div>

      <div className="space-y-6 rounded-3xl mocha-glass border border-[#F4D9A0]/18 p-7 sm:p-10 text-sm text-[#F5EBDD]/72 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
            1. Studio Usage
          </h2>
          <p>
            You may use Ditto3D to transform photographs that you own or have permission
            to process into 3D models for design, product visualization, and creative workflows.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
            2. Content Responsibility
          </h2>
          <p>
            Do not upload unlawful or infringing material. You retain full responsibility
            for source images and exported 3D files.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
            3. Account Security
          </h2>
          <p>
            Keep your account credentials confidential and sign out when accessing Ditto3D
            from shared workstations.
          </p>
        </section>
      </div>
    </div>
  );
}
