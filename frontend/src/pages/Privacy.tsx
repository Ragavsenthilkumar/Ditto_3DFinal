export function Privacy() {
  return (
    <div className="mx-auto max-w-4xl px-5 sm:px-8 py-14 sm:py-20 space-y-8">
      <div className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
          Legal
        </p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
          Privacy Policy
        </h1>
        <p className="text-sm text-[#F5EBDD]/70">
          How Ditto3D protects your account credentials, uploaded images, and private 3D creations.
        </p>
      </div>

      <div className="space-y-6 rounded-3xl mocha-glass border border-[#F4D9A0]/18 p-7 sm:p-10 text-sm text-[#F5EBDD]/72 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
            1. Account Information
          </h2>
          <p>
            When you create a Ditto3D account using your email or Google
            sign-in, we keep your name and email address only to run your
            personal 3D workspace securely.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
            2. Private Images &amp; 3D Models
          </h2>
          <p>
            Uploaded photographs and generated 3D assets remain strictly scoped to your
            authenticated workspace. Other visitors cannot browse or download your
            creations, and you can remove any item at any time.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
            3. Local Browser Viewing
          </h2>
          <p>
            When previewing local GLB files directly inside the Studio Viewer, files
            render directly inside your browser without being uploaded externally.
          </p>
        </section>
      </div>
    </div>
  );
}
