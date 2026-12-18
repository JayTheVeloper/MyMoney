import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { COLOR_PRESETS, DEFAULT_ICON, EMOJI_PRESETS, SVG_ICONS } from '../data/icons';
import { compressIconPhoto } from '../services/photoPicker';
import type { IconSpec } from '../types/finance';
import { BottomSheet } from './BottomSheet';
import { IconBadge, SvgGlyph } from './IconDisplay';

export function IconPickerSheet(props: {
  open: boolean;
  initial: IconSpec;
  defaultIcon?: IconSpec;
  title?: string;
  onSave: (icon: IconSpec) => void;
  onResetToDefault?: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'icons' | 'emoji' | 'photo'>('icons');
  const [draft, setDraft] = useState<IconSpec>(props.initial);
  const [emojiSearch, setEmojiSearch] = useState('');
  const [customHex, setCustomHex] = useState(props.initial.color);
  const [photoError, setPhotoError] = useState('');
  const [busyPhoto, setBusyPhoto] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (props.open) {
      setDraft(props.initial);
      setCustomHex(props.initial.color);
      setPhotoError('');
      setEmojiSearch('');
      setTab(props.initial.kind === 'emoji' ? 'emoji' : props.initial.kind === 'photo' ? 'photo' : 'icons');
    }
  }, [props.open, props.initial]);

  const filteredEmojis = useMemo(() => {
    const q = emojiSearch.trim().toLowerCase();
    if (!q) return EMOJI_PRESETS;
    return EMOJI_PRESETS.filter((e) => e.keywords.includes(q) || e.emoji.includes(q));
  }, [emojiSearch]);

  const handlePhotoChange = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setBusyPhoto(true);
    setPhotoError('');
    try {
      const dataUrl = await compressIconPhoto(file, 128);
      setDraft((prev) => ({ ...prev, kind: 'photo', value: dataUrl }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setBusyPhoto(false);
      input.value = '';
    }
  };

  return (
    <BottomSheet open={props.open} title={props.title || 'Choose icon & color'} onClose={props.onClose}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <IconBadge icon={draft} size={56} label="Selected icon preview" />
          <div>
            <div style={{ fontWeight: 700 }}>Preview</div>
            <div class="small mute">Used in lists, charts, and home</div>
          </div>
        </div>
        {props.onResetToDefault ? (
          <button
            type="button"
            class="btn sm"
            onClick={() => {
              props.onResetToDefault?.();
              props.onClose();
            }}
          >
            Reset to default
          </button>
        ) : (
          <button
            type="button"
            class="btn sm"
            onClick={() => {
              const reset = props.defaultIcon ?? DEFAULT_ICON;
              setDraft(reset);
              setCustomHex(reset.color);
            }}
          >
            Reset
          </button>
        )}
      </div>

      <div style={{ marginBottom: '12px' }}>
        <div class="small mute" style={{ marginBottom: '6px', fontWeight: 600 }}>Accent color</div>
        <div class="color-grid">
          {COLOR_PRESETS.map((hex) => (
            <button
              key={hex}
              type="button"
              class={`color-dot ${draft.color.toLowerCase() === hex.toLowerCase() ? 'on' : ''}`}
              aria-label={`Color ${hex}`}
              onClick={() => {
                setDraft((p) => ({ ...p, color: hex }));
                setCustomHex(hex);
              }}
            >
              <span style={{ background: hex }} />
            </button>
          ))}
          <input
            type="text"
            aria-label="Custom hex color"
            value={customHex}
            style={{ width: '104px', minHeight: '48px' }}
            placeholder="#1d5fa8"
            onInput={(e) => {
              const val = (e.currentTarget as HTMLInputElement).value;
              setCustomHex(val);
              if (/^#[0-9a-fA-F]{6}$/.test(val.trim())) {
                setDraft((p) => ({ ...p, color: val.trim() }));
              }
            }}
          />
        </div>
      </div>

      <div class="chip-row" style={{ marginBottom: '12px' }}>
        <button type="button" class={`chip ${tab === 'icons' ? 'on' : ''}`} onClick={() => setTab('icons')}>
          Icons ({SVG_ICONS.length})
        </button>
        <button type="button" class={`chip ${tab === 'emoji' ? 'on' : ''}`} onClick={() => setTab('emoji')}>
          Emoji
        </button>
        <button type="button" class={`chip ${tab === 'photo' ? 'on' : ''}`} onClick={() => setTab('photo')}>
          Photo
        </button>
      </div>

      {tab === 'icons' && (
        <div class="icon-grid" style={{ maxHeight: '250px', overflowY: 'auto', padding: '2px' }}>
          {SVG_ICONS.map((ic) => {
            const active = draft.kind === 'svg' && draft.value === ic.id;
            return (
              <button
                key={ic.id}
                type="button"
                class={`icon-choice ${active ? 'on' : ''}`}
                aria-label={ic.label}
                title={ic.label}
                style={{ color: draft.color }}
                onClick={() => setDraft((p) => ({ ...p, kind: 'svg', value: ic.id }))}
              >
                <SvgGlyph id={ic.id} size={22} />
              </button>
            );
          })}
        </div>
      )}

      {tab === 'emoji' && (
        <div>
          <input
            type="search"
            placeholder="Search emoji (e.g. bank, house, travel, crypto)"
            value={emojiSearch}
            style={{ marginBottom: '10px' }}
            onInput={(e) => setEmojiSearch((e.currentTarget as HTMLInputElement).value)}
          />
          <div class="icon-grid" style={{ maxHeight: '210px', overflowY: 'auto', padding: '2px' }}>
            {filteredEmojis.map((em, idx) => (
              <button
                key={`${em.emoji}_${idx}`}
                type="button"
                class={`icon-choice ${draft.kind === 'emoji' && draft.value === em.emoji ? 'on' : ''}`}
                aria-label={em.keywords}
                onClick={() => setDraft((p) => ({ ...p, kind: 'emoji', value: em.emoji }))}
              >
                {em.emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'photo' && (
        <div class="card" style={{ marginBottom: 0 }}>
          <p class="small mute" style={{ marginTop: 0 }}>
            Pick a photo from your device (logo, property, or goal picture). It is cropped square and compressed locally (&le;128px WebP) and never uploaded.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handlePhotoChange}
          />
          <button
            type="button"
            class="btn soft"
            disabled={busyPhoto}
            onClick={() => fileRef.current?.click()}
          >
            {busyPhoto ? 'Processing photo…' : 'Choose photo from device'}
          </button>
          {photoError && <p class="small bad" style={{ marginBottom: 0 }}>{photoError}</p>}
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
        <button type="button" class="btn" style={{ flex: 1 }} onClick={props.onClose}>
          Cancel
        </button>
        <button
          type="button"
          class="btn pri"
          style={{ flex: 1 }}
          onClick={() => {
            props.onSave(draft);
            props.onClose();
          }}
        >
          Use icon
        </button>
      </div>
    </BottomSheet>
  );
}
