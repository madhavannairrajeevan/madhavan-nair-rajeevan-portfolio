import type { AuditLogRecord } from '../../shared/types';

export function AdminAuditTab({ auditLogs }: { auditLogs: AuditLogRecord[] }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-medium text-[#14212B]">Administrative Audit Log</h1>
        <p className="mt-1 text-sm text-[#4A5B68]">
          Immutable trail of authentication events, publication transitions, meeting updates, file
          uploads, and routing changes.
        </p>
      </div>

      <div className="overflow-x-auto border border-[#E5E0D5] bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E0D5] bg-[#FBF9F4] font-medium text-[#4A5B68]">
              <th className="px-4 py-3">Timestamp (UTC)</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D5]">
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="px-4 py-3 font-mono tabular-nums text-[#4A5B68] whitespace-nowrap">
                  {log.timestamp.slice(0, 19).replace('T', ' ')}
                </td>
                <td className="px-4 py-3 text-[#14212B] whitespace-nowrap">
                  {log.actorName} ({log.actorRole})
                </td>
                <td className="px-4 py-3 font-mono text-[#0F5C5E] whitespace-nowrap">
                  {log.action}
                </td>
                <td className="px-4 py-3 text-[#4A5B68]">{log.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
