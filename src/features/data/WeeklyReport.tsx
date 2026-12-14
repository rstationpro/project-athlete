import { Download, FileJson } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../../app/context';
import { Button } from '../../components/ui';
import { makeWeeklyReport } from '../../domain/analytics';
import { earliestDate, rangeWeeks } from '../../domain/dataViews';
import { addDays, localDate, nowISO } from '../../domain/time';
import { downloadText } from './format';

/** Weekly report export: Markdown for reading or AI review, JSON for tools. Canonical units only. */
export function weeklyReportJSON(report: ReturnType<typeof makeWeeklyReport>, generatedAt: string) {
  return JSON.stringify(
    { format: 'project-athlete-weekly-report', version: 1, generatedAt, units: { weight: 'kg', distance: 'cm', time: 'seconds' }, ...report, markdown: undefined },
    null,
    2,
  );
}

export function WeeklyReportCard() {
  const { settings, sessions, ledger, records, measurements } = useData();
  const today = localDate(new Date(), settings.timezone);
  const weeks = rangeWeeks('all', today, earliestDate(sessions, measurements)).reverse();
  const [week, setWeek] = useState(weeks[0]);
  const selected = weeks.includes(week) ? week : weeks[0];
  const report = makeWeeklyReport(selected, sessions, ledger, records, measurements, today);
  const name = `project-athlete-week-${selected}`;

  return (
    <div className="card">
      <div className="card-actions">
        <label className="field report-week">
          报告周
          <select value={selected} onChange={(e) => setWeek(e.target.value)}>
            {weeks.map((w, i) => (
              <option key={w} value={w}>
                {w} — {addDays(w, 6)}
                {i === 0 ? '（本周）' : ''}
              </option>
            ))}
          </select>
        </label>
        <div className="button-row">
          <Button variant="secondary" onClick={() => downloadText(`${name}.md`, report.markdown, 'text/markdown;charset=utf-8')}>
            <Download size={18} />
            Markdown
          </Button>
          <Button variant="secondary" onClick={() => downloadText(`${name}.json`, weeklyReportJSON(report, nowISO()), 'application/json')}>
            <FileJson size={18} />
            JSON
          </Button>
        </div>
      </div>
      <pre className="report-preview" aria-label="周报告预览" tabIndex={0}>
        {report.markdown}
      </pre>
      <p className="micro muted">报告只在本机生成并下载；建议只基于真实记录，不构成医疗建议。分享前请自行检查内容。</p>
    </div>
  );
}
