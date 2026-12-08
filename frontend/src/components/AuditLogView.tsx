import React from 'react';
import { AuditLogRecord } from '../types';
import { ShieldCheck, UserCheck, Clock, FileText } from 'lucide-react';

interface AuditLogViewProps {
  logs: AuditLogRecord[];
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({ logs }) => {
  return (
    <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
      <div className="px-5 py-3.5 bg-slate-50 dark:bg-navy-950/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Maritime Security &amp; Operations Audit Trail
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Immutable record of emergency acknowledgements, fleet edits, and operator commands</p>
        </div>
        <span className="text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 font-semibold">
          {logs.length} Logged Entries
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
          <thead className="bg-slate-100/70 dark:bg-navy-950/60 uppercase font-mono text-[11px] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-4 py-3">Timestamp (UTC)</th>
              <th className="px-4 py-3">Operator / User</th>
              <th className="px-4 py-3">Action Command</th>
              <th className="px-4 py-3">Entity Target</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
            {logs.map((log, index) => (
              <tr key={index} className="hover:bg-slate-50 dark:hover:bg-slate-850/50">
                <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-3 font-bold text-sky-700 dark:text-sky-400 font-sans">
                  {log.username}
                </td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                    {log.action}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-800 dark:text-slate-300">
                  {log.target_entity} {log.target_id ? `(${log.target_id})` : ''}
                </td>
                <td className="px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                  {log.details_json ? JSON.stringify(log.details_json) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
