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
      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-5">
        <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
          Add Access Control Rule
        </h2>
        <p className="mt-1 text-xs text-[#AAA1AC]">
          Preserves V2 accessLevel, isOwner, and isPartner flags across the adapter boundary.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="acl-name" className="block text-xs font-medium text-[#AAA1AC]">
              Display Name
            </label>
            <input
              id="acl-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Operations Lead"
              className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 text-sm text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="acl-jid" className="block text-xs font-medium text-[#AAA1AC]">
              WhatsApp JID
            </label>
            <input
              id="acl-jid"
              type="text"
              value={jid}
              onChange={(e) => setJid(e.target.value)}
              placeholder="6281200000999@s.whatsapp.net"
              className="mt-1.5 w-full rounded-lg border border-[#302833] bg-[#09090B] px-3 py-2 font-mono text-xs text-[#F6F2F6] focus:border-[#E92E9A] focus:outline-none"
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-[#AAA1AC]">Access Level</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setAccessLevel(role)}
                  className={`min-h-[36px] rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                    accessLevel === role
                      ? 'border-[#E92E9A] bg-[#E92E9A]/20 text-[#F6F2F6]'
                      : 'border-[#302833] bg-[#09090B] text-[#AAA1AC] hover:text-[#F6F2F6]'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#F06476]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-sm font-semibold text-[#F6F2F6] hover:bg-[#F44BAA]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Add Rule</span>
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-[#302833] bg-[#141217] p-6 lg:col-span-7">
        <div className="flex items-center justify-between border-b border-[#302833] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F6F2F6]">
              Active V2 Access Rules ({rules.length})
            </h2>
            <p className="text-xs text-[#AAA1AC]">
              Evaluated before delivering serialized context in V2 messageHandler
            </p>
          </div>
          <Shield className="h-4 w-4 text-[#E92E9A]" aria-hidden="true" />
        </div>

        <div className="divide-y divide-[#302833]">
          {rules.map((rule) => (
            <div key={rule.jid} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-[#F6F2F6]">{rule.displayName}</p>
                <p className="truncate font-mono text-xs text-[#AAA1AC]">{rule.jid}</p>
                <p className="font-mono text-xs text-[#AAA1AC]">
                  accessLevel={rule.accessLevel} · isOwner={String(rule.isOwner)} · isPartner=
                  {String(rule.isPartner)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRemoveRule(rule.jid)}
                aria-label={`Remove rule for ${rule.displayName}`}
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#302833] bg-[#1C1720] text-[#AAA1AC] hover:border-[#F06476]/60 hover:text-[#F06476]"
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
