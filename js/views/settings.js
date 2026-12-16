import { exportAllData, importAllData, dbClear, getSetting, setSetting } from '../db.js';
import { showToast } from '../app.js';

export async function renderSettings(container) {
  const lastBackup = await getSetting('last_backup');
  const daysSinceBackup = lastBackup
    ? Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86400000)
    : null;

  function buildPage() {
    const backupStatus = daysSinceBackup === null
      ? { cls: 'warning', text: 'Never backed up' }
      : daysSinceBackup <= 3
        ? { cls: 'ok', text: `Backed up ${daysSinceBackup === 0 ? 'today' : `${daysSinceBackup}d ago`}` }
        : daysSinceBackup <= 7
          ? { cls: 'warning', text: `Last backup ${daysSinceBackup}d ago` }
          : { cls: 'stale', text: `Last backup ${daysSinceBackup}d ago — consider exporting` };

    return `
      <div class="settings-view view-enter">
        <div class="page-header">
          <div class="page-header-title">Settings</div>
        </div>

        <!-- DATA BACKUP -->
        <div class="section-header"><span class="section-title">Data & Backup</span></div>
        <div class="settings-section">
          <div class="settings-row">
            <div>
              <div class="settings-label">Export data</div>
              <div class="settings-sublabel">Download all data as JSON</div>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
              <div class="backup-status">
                <div class="backup-dot ${backupStatus.cls}"></div>
                <span style="font-size:0.75rem;color:var(--text-2)">${backupStatus.text}</span>
              </div>
              <button class="btn btn-secondary btn-sm" id="export-btn">Export JSON</button>
            </div>
          </div>
          <div class="settings-row">
            <div>
              <div class="settings-label">Import data</div>
              <div class="settings-sublabel">Restore from a backup file</div>
            </div>
            <button class="btn btn-secondary btn-sm" id="import-btn">Import JSON</button>
            <input type="file" id="import-input" accept=".json" style="display:none">
          </div>
        </div>

        <!-- DANGER -->
        <div class="section-header"><span class="section-title">Danger Zone</span></div>
        <div class="settings-section">
          <div class="settings-row">
            <div>
              <div class="settings-label" style="color:var(--danger)">Clear all data</div>
              <div class="settings-sublabel">Permanently delete all entries</div>
            </div>
            <button class="btn btn-danger btn-sm" id="clear-btn">Clear All</button>
          </div>
        </div>

        <!-- ABOUT -->
        <div style="padding:24px 16px;text-align:center;color:var(--text-3);font-size:0.75rem">
          <p>Tracker v1.22.1 — All data stays on your device</p>
          <p style="margin-top:4px">Built as a PWA. Add to home screen from your browser menu.</p>
        </div>
      </div>
    `;
  }

  function mount() {
    container.innerHTML = buildPage();
    bindEvents();
  }

  function bindEvents() {
    // Export
    container.querySelector('#export-btn')?.addEventListener('click', async () => {
      const btn = container.querySelector('#export-btn');
      btn.textContent = 'Exporting…';
      btn.disabled = true;
      try {
        const data = await exportAllData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const date = new Date().toISOString().split('T')[0];
        a.href = url;
        a.download = `tracker-backup-${date}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        await setSetting('last_backup', new Date().toISOString());
        showToast('Backup downloaded');
        mount();
      } finally {
        btn.textContent = 'Export JSON';
        btn.disabled = false;
      }
    });

    // Import
    container.querySelector('#import-btn')?.addEventListener('click', () => {
      container.querySelector('#import-input')?.click();
    });

    container.querySelector('#import-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!confirm('This will replace all your current data. Continue?')) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        await importAllData(data);
        showToast('Data imported successfully');
        mount();
      } catch (err) {
        showToast('Error: invalid backup file');
      }
    });

    // Clear all data
    container.querySelector('#clear-btn')?.addEventListener('click', async () => {
      if (!confirm('Delete ALL data permanently? This cannot be undone.')) return;
      if (!confirm('Are you absolutely sure? Export a backup first.')) return;
      await Promise.all([
        dbClear('logs'),
        dbClear('reflections'),
        dbClear('plans'),
        dbClear('weekly_goals'),
        dbClear('worries'),
      ]);
      showToast('All data cleared');
    });
  }

  mount();
}
