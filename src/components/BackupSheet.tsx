import { useEffect, useRef, useState } from 'preact/hooks';
import { buildTransactionsCsv } from '../services/financeMath';
import { parseAndMigrateBackup } from '../services/migration';
import { exportTextFile } from '../services/nativeBridge';
import type { AppState } from '../types/finance';
import { BottomSheet } from './BottomSheet';

export function BackupSheet(props: {
  open: boolean;
  state: AppState;
  onRestore: (nextState: AppState, version: 1 | 2) => void;
  onMarkBackedUp: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (props.open) {
      setText(JSON.stringify(props.state));
      setMsg('');
      setErr('');
    }
  }, [props.open, props.state]);

  const handleCopy = async () => {
    setErr('');
    try {
      await navigator.clipboard.writeText(JSON.stringify(props.state, null, 2));
      props.onMarkBackedUp();
      setMsg('Copied JSON backup to clipboard.');
    } catch {
      setMsg('Select the text below and copy manually.');
    }
  };

  const handleShareJson = async () => {
    setErr('');
    const date = new Date().toISOString().slice(0, 10);
    const res = await exportTextFile(
      `my-money-backup-${date}.json`,
      JSON.stringify(props.state, null, 2),
      'application/json',
      'My Money Backup',
    );
    props.onMarkBackedUp();
    setMsg(res.message);
  };

  const handleExportCsv = async () => {
    setErr('');
    const date = new Date().toISOString().slice(0, 10);
    const csv = buildTransactionsCsv(props.state);
    const res = await exportTextFile(
      `my-money-history-${date}.csv`,
      csv,
      'text/csv',
      'My Money Transactions CSV',
    );
    setMsg(res.message);
  };

  const applyRestore = (raw: string) => {
    setErr('');
    setMsg('');
    try {
      const { state: migrated, migratedFromVersion } = parseAndMigrateBackup(raw);
      props.onRestore(migrated, migratedFromVersion);
      setMsg(
        migratedFromVersion === 1
          ? 'Imported and upgraded v1 backup cleanly.'
          : 'Restored v2 backup.',
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Invalid backup file.');
    }
  };

  const handleFileImport = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setText(content);
      applyRestore(content);
    } catch {
      setErr('Could not read file.');
    } finally {
      input.value = '';
    }
  };

  return (
    <BottomSheet open={props.open} title="Backup, export & restore" onClose={props.onClose}>
      <p class="small mute" style={{ marginTop: 0 }}>
        Your data lives privately on this device. Export a JSON backup (or import an old My Money v1 backup anytime).
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
        <button type="button" class="btn pri sm" onClick={handleShareJson}>
          Export / share JSON
        </button>
        <button type="button" class="btn sm" onClick={handleCopy}>
          Copy JSON
        </button>
        <button type="button" class="btn sm" onClick={handleExportCsv}>
          Export CSV history
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json,text/plain"
          style={{ display: 'none' }}
          onChange={handleFileImport}
        />
        <button type="button" class="btn soft sm" onClick={() => fileRef.current?.click()}>
          Import .json file
        </button>
      </div>

      <label class="field" style={{ marginBottom: '10px' }}>
        Backup JSON text (v1 or v2)
        <textarea
          spellcheck={false}
          value={text}
          onInput={(e) => setText((e.currentTarget as HTMLTextAreaElement).value)}
        />
      </label>

      {msg && <p class="small good">{msg}</p>}
      {err && <p class="small bad">{err}</p>}

      <div style={{ display: 'flex', gap: '8px' }}>
        <button type="button" class="btn" style={{ flex: 1 }} onClick={props.onClose}>
          Close
        </button>
        <button
          type="button"
          class="btn pri"
          style={{ flex: 1 }}
          onClick={() => applyRestore(text)}
        >
          Restore from text
        </button>
      </div>
    </BottomSheet>
  );
}
