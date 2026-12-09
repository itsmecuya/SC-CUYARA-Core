import React, { useMemo, useState } from 'react';
import { Copy, Check, Download, FolderGit2, AlertTriangle } from 'lucide-react';

const androidFiles = import.meta.glob('/android-project/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export const AndroidProjectView: React.FC = () => {
  const fileEntries = useMemo(
    () =>
      Object.entries(androidFiles)
        .map(([path, content]) => ({
          path: path.replace(/^\/android-project\//, ''),
          content,
        }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    []
  );

  const [selectedPath, setSelectedPath] = useState<string>(
    fileEntries[0]?.path ?? 'README.md'
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const activeFile =
    fileEntries.find((f) => f.path === selectedPath) ?? fileEntries[0] ?? null;

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPath(id);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked in non-focused context
    }
  };

  const handleDownloadBundle = () => {
    const lines = [
      '#!/usr/bin/env bash',
      'set -euo pipefail',
      'mkdir -p CUYARA-Core && cd CUYARA-Core',
    ];
    for (const file of fileEntries) {
      const dir = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : '.';
      lines.push(`mkdir -p "${dir}"`);
      lines.push(`cat <<'__CUYARA_EOF__' > "${file.path}"`);
      lines.push(file.content);
      lines.push('__CUYARA_EOF__');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/x-shellscript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'create-cuyara-core-project.sh';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FolderGit2 className="h-5 w-5 text-[#E92E9A]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
                Native Android Project & GitHub Output (itsmeecuya/CUYARA-Core)
              </h2>
            </div>
            <p className="text-xs text-[#AAA1AC]">
              {fileEntries.length} project files (Kotlin, Jetpack Compose, Gradle, Javet Node.js bridge, JUnit tests, and GitHub scripts) generated on disk.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadBundle}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] hover:bg-[#F44BAA] shrink-0 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download Project Export (.sh)</span>
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#302833] bg-[#1C1720] p-3 text-xs text-[#AAA1AC]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F0B44D]" aria-hidden="true" />
          <span>
            This sandbox does not have GitHub credentials, Android SDK, Gradle, or access to your local V2 folder.
            Repository creation and pushing to <span className="font-mono text-[#F6F2F6]">itsmeecuya/CUYARA-Core</span> (Public,{' '}
            <span className="font-mono text-[#F6F2F6]">main</span>) must be executed locally after exporting.
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="rounded-xl border border-[#302833] bg-[#141217] p-4 lg:col-span-4 max-h-[540px] overflow-y-auto">
          <h3 className="px-2 pb-3 font-display text-sm font-semibold text-[#F6F2F6]">
            Project Files ({fileEntries.length})
          </h3>
          <nav aria-label="Android project files" className="space-y-1">
            {fileEntries.map((file) => {
              const active = file.path === activeFile?.path;
              const lastSlash = file.path.lastIndexOf('/');
              const fileName = lastSlash >= 0 ? file.path.slice(lastSlash + 1) : file.path;
              const dirName = lastSlash >= 0 ? file.path.slice(0, lastSlash) : 'root';
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  aria-label={file.path}
                  className={`w-full rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E92E9A] ${
                    active
                      ? 'bg-[#E92E9A]/20 text-[#F6F2F6] border border-[#E92E9A]/40'
                      : 'text-[#AAA1AC] hover:bg-[#1C1720] hover:text-[#F6F2F6] border border-transparent'
                  }`}
                >
                  <p className="truncate font-mono text-xs font-medium text-[#F6F2F6]">{fileName}</p>
                  <p className="truncate font-mono text-[11px] text-[#AAA1AC]">{dirName}</p>
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="rounded-xl border border-[#302833] bg-[#141217] p-4 lg:col-span-8 flex flex-col max-h-[540px]">
          {activeFile ? (
            <>
              <div className="flex items-center justify-between gap-4 border-b border-[#302833] pb-3">
                <p className="truncate font-mono text-xs font-medium text-[#F6F2F6]">
                  {activeFile.path}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy(activeFile.content, activeFile.path)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#302833] bg-[#1C1720] px-3 py-1 text-xs font-medium text-[#F6F2F6] hover:border-[#E92E9A]/60 shrink-0"
                >
                  {copiedPath === activeFile.path ? (
                    <Check className="h-3.5 w-3.5 text-[#35C98A]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedPath === activeFile.path ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="mt-3 flex-1 overflow-auto rounded-lg bg-[#09090B] p-4 font-mono text-xs leading-relaxed text-[#F6F2F6]">
                <code>{activeFile.content}</code>
              </pre>
            </>
          ) : (
            <p className="text-sm text-[#AAA1AC]">Select a file to inspect.</p>
          )}
        </section>
      </div>
    </div>
  );
};
