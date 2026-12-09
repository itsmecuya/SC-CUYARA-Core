import React from 'react';
import { ExternalLink, GitBranch, Package, CircleDot, Globe } from 'lucide-react';

export const CUYARA_PUBLIC_REPO_URL = 'https://github.com/itsmeecuya/CUYARA-Core';
export const CUYARA_RELEASES_URL = 'https://github.com/itsmeecuya/CUYARA-Core/releases';
export const CUYARA_ISSUES_URL = 'https://github.com/itsmeecuya/CUYARA-Core/issues';

export const GitHubGlyph: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

export const GitHubRepoPreview: React.FC<{
  primaryButtonLabel?: string;
  onOpenReadme?: () => void;
}> = ({ primaryButtonLabel = 'View Repository', onOpenReadme }) => {
  return (
    <section
      aria-labelledby="github-repo-preview-heading"
      className="relative overflow-hidden rounded-2xl border border-[#302833] bg-gradient-to-br from-[#1C1720]/90 via-[#141217] to-[#141217] p-6 backdrop-blur-sm"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E92E9A]/45 to-transparent"
      />
      <div className="flex flex-col gap-4 border-b border-[#302833] pb-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#AAA1AC]">
            <GitHubGlyph className="h-4 w-4 shrink-0 text-[#F6F2F6]" />
            <span className="font-medium text-[#AAA1AC]">GITHUB</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#35C98A]">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Public</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono text-[#F6F2F6]">
              <GitBranch className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
              <span>main</span>
            </span>
          </div>

          <h2
            id="github-repo-preview-heading"
            className="font-display text-lg font-bold text-[#F6F2F6] break-all sm:break-normal"
          >
            itsmeecuya/CUYARA-Core
          </h2>

          <p className="text-sm text-[#F6F2F6]">
            Aplikasi BOT WA Android On-Device (@ITSME.CUYA).
          </p>
          <p className="text-xs leading-relaxed text-[#AAA1AC]">
            Tempat distribusi release, APK, changelog, dan dokumentasi publik CUYARA Core.
          </p>
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2.5 lg:shrink-0">
          {onOpenReadme && (
            <button
              type="button"
              onClick={onOpenReadme}
              className="cuyara-btn-interactive inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E92E9A]/50 bg-[#1C1720] px-3.5 py-2 text-xs font-semibold text-[#F6F2F6] hover:border-[#F44BAA] whitespace-nowrap"
            >
              <GitHubGlyph className="h-3.5 w-3.5 text-[#E92E9A]" />
              <span>Baca README</span>
            </button>
          )}
          <a
            href={CUYARA_PUBLIC_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="cuyara-btn-interactive inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] shadow-[0_0_20px_rgba(233,46,154,0.22)] hover:bg-[#F44BAA] whitespace-nowrap"
          >
            <span>{primaryButtonLabel}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <a
            href={CUYARA_RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="cuyara-btn-interactive inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#302833] bg-[#1C1720] px-3.5 py-2 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60 whitespace-nowrap"
          >
            <Package className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
            <span>Releases</span>
          </a>
          <a
            href={CUYARA_ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="cuyara-btn-interactive inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#302833] bg-[#1C1720] px-3.5 py-2 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60 whitespace-nowrap"
          >
            <CircleDot className="h-3.5 w-3.5 text-[#F0B44D]" aria-hidden="true" />
            <span>Issues</span>
          </a>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
        <div className="rounded-lg border border-[#302833] bg-[#09090B]/90 p-3.5">
          <p className="text-[#AAA1AC]">Repository URL</p>
          <p className="mt-1 truncate font-mono text-[#F6F2F6]">{CUYARA_PUBLIC_REPO_URL}</p>
        </div>
        <div className="rounded-lg border border-[#302833] bg-[#09090B]/90 p-3.5">
          <p className="text-[#AAA1AC]">Visibility &amp; Branch</p>
          <p className="mt-1 font-mono text-[#F6F2F6]">Public · main</p>
        </div>
        <div className="rounded-lg border border-[#302833] bg-[#09090B]/90 p-3.5">
          <p className="text-[#AAA1AC]">Preview Mode</p>
          <p className="mt-1 text-[#F6F2F6]">
            Native preview card (GitHub blocks iframe embedding)
          </p>
        </div>
      </div>
    </section>
  );
};
