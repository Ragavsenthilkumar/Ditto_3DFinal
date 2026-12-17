import { Link } from "react-router-dom";
import { StudioLogo } from "./StudioLogo";

export function Footer() {
  return (
    <footer className="relative border-t border-[#F4D9A0]/14 bg-[#0B0907]/92 text-[#F5EBDD]/70">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 py-14">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <Link to="/" className="inline-flex">
              <StudioLogo size="sm" subtitle="Dream • Design • Create" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-[#F5EBDD]/65">
              Turn real-world photos into luminous, interactive 3D creations you can
              inspect from every angle, organize, and download.
            </p>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4D9A0]">
                Explore
              </p>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <Link to="/about" className="hover:text-[#FFF8ED] transition-colors">
                    About Ditto3D
                  </Link>
                </li>
                <li>
                  <Link to="/features" className="hover:text-[#FFF8ED] transition-colors">
                    Capabilities
                  </Link>
                </li>
                <li>
                  <Link to="/showcase" className="hover:text-[#FFF8ED] transition-colors">
                    3D Showcase
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[#FFF8ED] transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4D9A0]">
                Studio
              </p>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <Link to="/dashboard" className="hover:text-[#FFF8ED] transition-colors">
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link to="/generate" className="hover:text-[#FFF8ED] transition-colors">
                    Create 3D Model
                  </Link>
                </li>
                <li>
                  <Link to="/history" className="hover:text-[#FFF8ED] transition-colors">
                    My Models
                  </Link>
                </li>
                <li>
                  <Link to="/viewer" className="hover:text-[#FFF8ED] transition-colors">
                    3D Viewer
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4D9A0]">
                Account &amp; Legal
              </p>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <Link to="/login" className="hover:text-[#FFF8ED] transition-colors">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#FFF8ED] transition-colors">
                    Create Account
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-[#FFF8ED] transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[#FFF8ED] transition-colors">
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#F4D9A0]/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F5EBDD]/45">
          <p>&copy; {new Date().getFullYear()} Ditto3D Studio. Dream &bull; Design &bull; Create.</p>
          <p>Photos supported: JPG, PNG &bull; Downloads: 3D Models (GLB) &amp; Folders (ZIP)</p>
        </div>
      </div>
    </footer>
  );
}
