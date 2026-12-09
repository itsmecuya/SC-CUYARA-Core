import React, { useState } from 'react';
import type { AccessControlRule, AccessRole } from '../core/types';
import { Shield, Trash2, UserPlus } from 'lucide-react';

interface AccessControlViewProps {
  rules: AccessControlRule[];
  onAddRule: (rule: AccessControlRule) => void;
  onRemoveRule: (jid: string) => void;
}

const ROLES: AccessRole[] = ['OWNER', 'PARTNER', 'REGISTERED', 'USER'];

export const AccessControlView: React.FC<AccessControlViewProps> = ({
  rules,
  onAddRule,
  onRemoveRule,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [jid, setJid] = useState('');
  const [accessLevel, setAccessLevel] = useState<AccessRole>('PARTNER');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !jid.trim()) {
      setError('Display name and WhatsApp JID are required.');
      return;
    }
    if (rules.some((r) => r.jid === jid.trim())) {
      setError('A rule for this JID already exists.');
      return;
    }
    setError(null);
    onAddRule({
      displayName: displayName.trim(),
      jid: jid.trim(),
      accessLevel,
      isOwner: accessLevel === 'OWNER',
      isPartner: accessLevel === 'PARTNER',
    });
    setDisplayName('');
    setJid('');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 lg:col-span-5">
        <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
          Add Access Control Rule
        </h2>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Preserves V2 accessLevel, isOwner, and isPartner flags across the adapter boundary.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="acl-name" className="block text-xs font-medium text-[#94A3B8]">
              Display Name
            </label>
            <input
              id="acl-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Operations Lead"
              className="mt-1.5 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="acl-jid" className="block text-xs font-medium text-[#94A3B8]">
              WhatsApp JID
            </label>
            <input
              id="acl-jid"
              type="text"
              value={jid}
              onChange={(e) => setJid(e.target.value)}
              placeholder="6281200000999@s.whatsapp.net"
              className="mt-1.5 w-full rounded-lg border border-[#1E293B] bg-[#070B12] px-3 py-2 font-mono text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-[#94A3B8]">Access Level</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setAccessLevel(role)}
                  className={`min-h-[36px] rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                    accessLevel === role
                      ? 'border-[#10B981] bg-[#10B981]/20 text-[#34D399]'
                      : 'border-[#1E293B] bg-[#070B12] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#FB7185]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#052E16] hover:bg-[#34D399]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Add Rule</span>
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-[#1E293B] bg-[#0E1523] p-6 lg:col-span-7">
        <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
              Active V2 Access Rules ({rules.length})
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Evaluated before delivering serialized context in V2 messageHandler
            </p>
          </div>
          <Shield className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
        </div>

        <div className="divide-y divide-[#1E293B]">
          {rules.map((rule) => (
            <div key={rule.jid} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-[#F1F5F9]">{rule.displayName}</p>
                <p className="truncate font-mono text-xs text-[#94A3B8]">{rule.jid}</p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  accessLevel={rule.accessLevel} · isOwner={String(rule.isOwner)} · isPartner=
                  {String(rule.isPartner)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRemoveRule(rule.jid)}
                aria-label={`Remove rule for ${rule.displayName}`}
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#1E293B] bg-[#131D2E] text-[#94A3B8] hover:border-[#F43F5E]/60 hover:text-[#FB7185]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
